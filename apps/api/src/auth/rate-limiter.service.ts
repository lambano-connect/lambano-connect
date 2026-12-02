import net from "node:net";
import tls from "node:tls";
import { Inject, Injectable, Logger, Optional } from "@nestjs/common";
import { extractPhoneFromSyntheticEmail, normalizePhoneNumber } from "./phone-auth.plugin.js";

export const MAX_CONSECUTIVE_LOGIN_FAILURES = 10;
export const LOGIN_BLOCK_DURATION_SECONDS = 900;
export const RATE_LIMIT_STORE_TOKEN = Symbol("LAMBANO_RATE_LIMIT_STORE");

export interface RateLimitCounterState {
  count: number;
  ttlSeconds: number;
}

export interface RateLimitStore {
  incrementFailure(key: string, windowSeconds: number): Promise<RateLimitCounterState>;
  getFailureStatus(key: string): Promise<RateLimitCounterState>;
  reset(key: string): Promise<void>;
}

export interface LoginRateLimitStatus {
  allowed: boolean;
  failures: number;
  remainingAttempts: number;
  retryAfterSeconds: number;
}

export class InMemoryRateLimitStore implements RateLimitStore {
  private readonly entries = new Map<string, { count: number; expiresAtMs: number }>();

  constructor(private readonly nowMs: () => number = () => Date.now()) {}

  async incrementFailure(key: string, windowSeconds: number): Promise<RateLimitCounterState> {
    const now = this.nowMs();
    const existing = this.entries.get(key);
    if (!existing || existing.expiresAtMs <= now) {
      const expiresAtMs = now + windowSeconds * 1000;
      this.entries.set(key, { count: 1, expiresAtMs });
      return { count: 1, ttlSeconds: windowSeconds };
    }
    const nextCount = existing.count + 1;
    const expiresAtMs = now + windowSeconds * 1000;
    this.entries.set(key, { count: nextCount, expiresAtMs });
    return {
      count: nextCount,
      ttlSeconds: Math.max(1, Math.ceil((expiresAtMs - now) / 1000)),
    };
  }

  async getFailureStatus(key: string): Promise<RateLimitCounterState> {
    const now = this.nowMs();
    const existing = this.entries.get(key);
    if (!existing || existing.expiresAtMs <= now) {
      this.entries.delete(key);
      return { count: 0, ttlSeconds: 0 };
    }
    return {
      count: existing.count,
      ttlSeconds: Math.max(1, Math.ceil((existing.expiresAtMs - now) / 1000)),
    };
  }

  async reset(key: string): Promise<void> {
    this.entries.delete(key);
  }
}

interface UpstashPipelineResult {
  result?: unknown;
  error?: string;
}

export class UpstashRestRateLimitStore implements RateLimitStore {
  private readonly baseUrl: string;

  constructor(
    baseUrl: string,
    private readonly token: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  private async pipeline(
    commands: Array<Array<string | number>>,
  ): Promise<UpstashPipelineResult[]> {
    const response = await this.fetchImpl(`${this.baseUrl}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(3000),
    });

    if (!response.ok) {
      throw new Error(`Upstash REST error: HTTP ${response.status}`);
    }

    const payload = (await response.json()) as UpstashPipelineResult[];
    for (const item of payload) {
      if (item.error) {
        throw new Error(`Upstash command error: ${item.error}`);
      }
    }
    return payload;
  }

  async incrementFailure(key: string, windowSeconds: number): Promise<RateLimitCounterState> {
    const results = await this.pipeline([
      ["INCR", key],
      ["EXPIRE", key, windowSeconds],
      ["TTL", key],
    ]);
    const count = Number(results[0]?.result ?? 1);
    const rawTtl = Number(results[2]?.result ?? windowSeconds);
    return {
      count,
      ttlSeconds: rawTtl > 0 ? rawTtl : windowSeconds,
    };
  }

  async getFailureStatus(key: string): Promise<RateLimitCounterState> {
    const results = await this.pipeline([
      ["GET", key],
      ["TTL", key],
    ]);
    const rawValue = results[0]?.result;
    const count = rawValue == null ? 0 : Number(rawValue);
    const rawTtl = Number(results[1]?.result ?? 0);
    return {
      count: Number.isFinite(count) ? count : 0,
      ttlSeconds: count > 0 && rawTtl > 0 ? rawTtl : 0,
    };
  }

  async reset(key: string): Promise<void> {
    await this.pipeline([["DEL", key]]);
  }
}

type RespValue = string | number | null | RespValue[];

function encodeRespCommand(args: Array<string | number>): Buffer {
  const chunks: string[] = [`*${args.length}\r\n`];
  for (const arg of args) {
    const str = String(arg);
    chunks.push(`$${Buffer.byteLength(str)}\r\n${str}\r\n`);
  }
  return Buffer.from(chunks.join(""), "utf8");
}

function tryParseResp(buffer: Buffer, offset = 0): { value: RespValue; nextOffset: number } | null {
  if (offset >= buffer.length) return null;
  const lineEnd = buffer.indexOf("\r\n", offset);
  if (lineEnd === -1) return null;

  const prefix = String.fromCharCode(buffer[offset] ?? 0);
  const line = buffer.subarray(offset + 1, lineEnd).toString("utf8");

  if (prefix === "+" || prefix === ":") {
    return {
      value: prefix === ":" ? Number(line) : line,
      nextOffset: lineEnd + 2,
    };
  }

  if (prefix === "-") {
    throw new Error(`Redis error: ${line}`);
  }

  if (prefix === "$") {
    const len = Number(line);
    if (len === -1) {
      return { value: null, nextOffset: lineEnd + 2 };
    }
    const dataStart = lineEnd + 2;
    const dataEnd = dataStart + len;
    if (buffer.length < dataEnd + 2) return null;
    return {
      value: buffer.subarray(dataStart, dataEnd).toString("utf8"),
      nextOffset: dataEnd + 2,
    };
  }

  if (prefix === "*") {
    const count = Number(line);
    if (count === -1) return { value: null, nextOffset: lineEnd + 2 };
    const items: RespValue[] = [];
    let cursor = lineEnd + 2;
    for (let i = 0; i < count; i += 1) {
      const parsed = tryParseResp(buffer, cursor);
      if (!parsed) return null;
      items.push(parsed.value);
      cursor = parsed.nextOffset;
    }
    return { value: items, nextOffset: cursor };
  }

  throw new Error(`Unexpected RESP prefix: ${prefix}`);
}

export class RedisTcpRateLimitStore implements RateLimitStore {
  private readonly parsedUrl: URL;

  constructor(redisUrl: string) {
    this.parsedUrl = new URL(redisUrl);
  }

  private async runCommands(commands: Array<Array<string | number>>): Promise<RespValue[]> {
    const host = this.parsedUrl.hostname || "127.0.0.1";
    const port = Number(this.parsedUrl.port || 6379);
    const useTls = this.parsedUrl.protocol === "rediss:";
    const password = this.parsedUrl.password
      ? decodeURIComponent(this.parsedUrl.password)
      : undefined;
    const username = this.parsedUrl.username
      ? decodeURIComponent(this.parsedUrl.username)
      : undefined;
    const dbIndexRaw = this.parsedUrl.pathname.replace(/^\//, "");
    const dbIndex = dbIndexRaw ? Number(dbIndexRaw) : 0;

    const prelude: Array<Array<string | number>> = [];
    if (password) {
      prelude.push(username ? ["AUTH", username, password] : ["AUTH", password]);
    }
    if (Number.isInteger(dbIndex) && dbIndex > 0) {
      prelude.push(["SELECT", dbIndex]);
    }

    const allCommands = [...prelude, ...commands];

    return new Promise<RespValue[]>((resolve, reject) => {
      const socket = useTls
        ? tls.connect({ host, port, servername: host })
        : net.createConnection({ host, port });

      let settled = false;
      let buffer = Buffer.alloc(0);
      const responses: RespValue[] = [];

      const finish = (err?: unknown) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        if (err) {
          reject(err instanceof Error ? err : new Error(String(err)));
        } else {
          resolve(responses.slice(prelude.length));
        }
      };

      socket.setTimeout(2500, () => {
        finish(new Error("Redis TCP timeout"));
      });

      socket.on("error", (err) => finish(err));

      socket.on("connect", () => {
        const payload = Buffer.concat(allCommands.map((cmd) => encodeRespCommand(cmd)));
        socket.write(payload);
      });

      socket.on("data", (chunk: Buffer) => {
        buffer = Buffer.concat([buffer, chunk]);
        try {
          let offset = 0;
          while (responses.length < allCommands.length) {
            const parsed = tryParseResp(buffer, offset);
            if (!parsed) break;
            responses.push(parsed.value);
            offset = parsed.nextOffset;
          }
          if (offset > 0) {
            buffer = buffer.subarray(offset);
          }
          if (responses.length >= allCommands.length) {
            finish();
          }
        } catch (err) {
          finish(err);
        }
      });
    });
  }

  async incrementFailure(key: string, windowSeconds: number): Promise<RateLimitCounterState> {
    const results = await this.runCommands([
      ["INCR", key],
      ["EXPIRE", key, windowSeconds],
      ["TTL", key],
    ]);
    const count = Number(results[0] ?? 1);
    const rawTtl = Number(results[2] ?? windowSeconds);
    return {
      count,
      ttlSeconds: rawTtl > 0 ? rawTtl : windowSeconds,
    };
  }

  async getFailureStatus(key: string): Promise<RateLimitCounterState> {
    const results = await this.runCommands([
      ["GET", key],
      ["TTL", key],
    ]);
    const rawValue = results[0];
    const count = rawValue == null ? 0 : Number(rawValue);
    const rawTtl = Number(results[1] ?? 0);
    return {
      count: Number.isFinite(count) ? count : 0,
      ttlSeconds: count > 0 && rawTtl > 0 ? rawTtl : 0,
    };
  }

  async reset(key: string): Promise<void> {
    await this.runCommands([["DEL", key]]);
  }
}

export function normalizeRateLimitIdentifier(identifier: string, ip?: string): string {
  const trimmed = identifier.trim().toLowerCase();
  if (!trimmed) {
    return `ip:${ip?.trim() || "unknown"}`;
  }
  if (trimmed.includes("@")) {
    const syntheticPhone = extractPhoneFromSyntheticEmail(trimmed);
    if (syntheticPhone) {
      return `phone:${syntheticPhone}`;
    }
    return `email:${trimmed}`;
  }
  const normalizedPhone = normalizePhoneNumber(trimmed);
  if (normalizedPhone) {
    return `phone:${normalizedPhone}`;
  }
  const compact = trimmed.replace(/[\s().-]/g, "");
  return `id:${compact}`;
}

export interface LoginRateLimitContext {
  userId?: string | null;
  linkedIdentifiers?: readonly string[];
}

function mergeCounterStates(states: readonly RateLimitCounterState[]): RateLimitCounterState {
  if (states.length === 0) {
    return { count: 0, ttlSeconds: 0 };
  }
  let maxCount = 0;
  let maxTtlSeconds = 0;
  for (const state of states) {
    if (state.count > maxCount) {
      maxCount = state.count;
      maxTtlSeconds = state.ttlSeconds;
    } else if (state.count === maxCount && state.ttlSeconds > maxTtlSeconds) {
      maxTtlSeconds = state.ttlSeconds;
    }
  }
  return { count: maxCount, ttlSeconds: maxTtlSeconds };
}

@Injectable()
export class LoginRateLimiterService {
  private readonly logger = new Logger(LoginRateLimiterService.name);
  private readonly primaryStore: RateLimitStore;
  private readonly fallbackStore = new InMemoryRateLimitStore();

  constructor(
    @Optional()
    @Inject(RATE_LIMIT_STORE_TOKEN)
    injectedStore?: RateLimitStore,
  ) {
    if (injectedStore) {
      this.primaryStore = injectedStore;
      return;
    }

    const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
    const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (upstashUrl && upstashToken) {
      this.primaryStore = new UpstashRestRateLimitStore(upstashUrl, upstashToken);
      return;
    }

    const redisUrl = process.env.REDIS_URL;
    if (redisUrl) {
      this.primaryStore = new RedisTcpRateLimitStore(redisUrl);
      return;
    }

    this.primaryStore = this.fallbackStore;
  }

  private buildKey(identifier: string, ip?: string): string {
    return `lambano:auth:login-fail:${normalizeRateLimitIdentifier(identifier, ip)}`;
  }

  private buildKeys(identifier: string, ip?: string, context?: LoginRateLimitContext): string[] {
    const keys = new Set<string>();
    keys.add(this.buildKey(identifier, ip));
    const userId = context?.userId?.trim();
    if (userId) {
      keys.add(`lambano:auth:login-fail:user:${userId}`);
    }
    for (const linked of context?.linkedIdentifiers ?? []) {
      if (linked.trim()) {
        keys.add(this.buildKey(linked, ip));
      }
    }
    return Array.from(keys);
  }

  private formatStatus(state: RateLimitCounterState): LoginRateLimitStatus {
    const failures = state.count;
    const allowed = failures < MAX_CONSECUTIVE_LOGIN_FAILURES;
    const remainingAttempts = Math.max(0, MAX_CONSECUTIVE_LOGIN_FAILURES - failures);
    const retryAfterSeconds = allowed
      ? 0
      : Math.max(1, state.ttlSeconds || LOGIN_BLOCK_DURATION_SECONDS);
    return {
      allowed,
      failures,
      remainingAttempts,
      retryAfterSeconds,
    };
  }

  async checkAllowed(
    identifier: string,
    ip?: string,
    context?: LoginRateLimitContext,
  ): Promise<LoginRateLimitStatus> {
    const keys = this.buildKeys(identifier, ip, context);
    try {
      const states = await Promise.all(keys.map((key) => this.primaryStore.getFailureStatus(key)));
      return this.formatStatus(mergeCounterStates(states));
    } catch (error) {
      this.logger.warn(
        `Fallback mémoire pour checkAllowed (${error instanceof Error ? error.message : String(error)})`,
      );
      const states = await Promise.all(keys.map((key) => this.fallbackStore.getFailureStatus(key)));
      return this.formatStatus(mergeCounterStates(states));
    }
  }

  async recordFailure(
    identifier: string,
    ip?: string,
    context?: LoginRateLimitContext,
  ): Promise<LoginRateLimitStatus> {
    const keys = this.buildKeys(identifier, ip, context);
    try {
      const states = await Promise.all(
        keys.map((key) => this.primaryStore.incrementFailure(key, LOGIN_BLOCK_DURATION_SECONDS)),
      );
      return this.formatStatus(mergeCounterStates(states));
    } catch (error) {
      this.logger.warn(
        `Fallback mémoire pour recordFailure (${error instanceof Error ? error.message : String(error)})`,
      );
      const states = await Promise.all(
        keys.map((key) => this.fallbackStore.incrementFailure(key, LOGIN_BLOCK_DURATION_SECONDS)),
      );
      return this.formatStatus(mergeCounterStates(states));
    }
  }

  async reset(identifier: string, ip?: string, context?: LoginRateLimitContext): Promise<void> {
    const keys = this.buildKeys(identifier, ip, context);
    try {
      await Promise.all(keys.map((key) => this.primaryStore.reset(key)));
    } catch (error) {
      this.logger.warn(
        `Fallback mémoire pour reset (${error instanceof Error ? error.message : String(error)})`,
      );
      await Promise.all(keys.map((key) => this.fallbackStore.reset(key)));
    }
  }
}
