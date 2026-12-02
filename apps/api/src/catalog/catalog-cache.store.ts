import net from "node:net";
import tls from "node:tls";
import { CATALOG_CACHE_TTL_SECONDS } from "./catalog.types.js";

export interface CatalogCacheStore {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
}

export class InMemoryCatalogCacheStore implements CatalogCacheStore {
  private readonly entries = new Map<string, { json: string; expiresAtMs: number }>();

  constructor(private readonly nowMs: () => number = () => Date.now()) {}

  async get<T>(key: string): Promise<T | null> {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.expiresAtMs <= this.nowMs()) {
      this.entries.delete(key);
      return null;
    }
    return JSON.parse(entry.json) as T;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    const safeTtl = Math.max(1, Math.floor(ttlSeconds));
    const expiresAtMs = this.nowMs() + safeTtl * 1000;
    this.entries.set(key, {
      json: JSON.stringify(value),
      expiresAtMs,
    });
  }

  async delete(key: string): Promise<void> {
    this.entries.delete(key);
  }

  clear(): void {
    this.entries.clear();
  }
}

interface UpstashPipelineResult {
  result?: unknown;
  error?: string;
}

export class UpstashRestCatalogCacheStore implements CatalogCacheStore {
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

  async get<T>(key: string): Promise<T | null> {
    const results = await this.pipeline([["GET", key]]);
    const raw = results[0]?.result;
    if (typeof raw !== "string" || !raw) {
      return null;
    }
    return JSON.parse(raw) as T;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    const safeTtl = Math.max(1, Math.floor(ttlSeconds));
    await this.pipeline([["SET", key, JSON.stringify(value), "EX", safeTtl]]);
  }

  async delete(key: string): Promise<void> {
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

export class RedisTcpCatalogCacheStore implements CatalogCacheStore {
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

  async get<T>(key: string): Promise<T | null> {
    const results = await this.runCommands([["GET", key]]);
    const raw = results[0];
    if (typeof raw !== "string" || !raw) {
      return null;
    }
    return JSON.parse(raw) as T;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    const safeTtl = Math.max(1, Math.floor(ttlSeconds));
    await this.runCommands([["SET", key, JSON.stringify(value), "EX", safeTtl]]);
  }

  async delete(key: string): Promise<void> {
    await this.runCommands([["DEL", key]]);
  }
}

export function createCatalogCacheStoreFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): CatalogCacheStore {
  const upstashUrl = env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (upstashUrl && upstashToken) {
    return new UpstashRestCatalogCacheStore(upstashUrl, upstashToken);
  }

  const redisUrl = env.REDIS_URL?.trim();
  if (redisUrl) {
    return new RedisTcpCatalogCacheStore(redisUrl);
  }

  return new InMemoryCatalogCacheStore();
}

export function resolveCatalogCacheTtlSeconds(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.CATALOG_CACHE_TTL_SECONDS?.trim();
  if (!raw) {
    return CATALOG_CACHE_TTL_SECONDS;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return CATALOG_CACHE_TTL_SECONDS;
  }
  return parsed;
}
