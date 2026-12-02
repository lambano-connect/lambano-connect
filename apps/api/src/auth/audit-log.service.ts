import crypto from "node:crypto";
import { Inject, Injectable, Optional } from "@nestjs/common";
import { DB_TOKEN } from "../db/database.module.js";
import type { Database } from "../db/index.js";
import { auditLogs } from "../db/schema.js";

export const AUDIT_LOG_WRITER_TOKEN = Symbol("LAMBANO_AUDIT_LOG_WRITER");

export interface AuditLogEntryInput {
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}

export interface AuditLogRecord extends AuditLogEntryInput {
  id: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  createdAt: Date;
}

export interface AuditLogWriter {
  write(record: AuditLogRecord): Promise<void>;
  listAll?(): AuditLogRecord[];
}

export class InMemoryAuditLogWriter implements AuditLogWriter {
  private readonly records: AuditLogRecord[] = [];

  async write(record: AuditLogRecord): Promise<void> {
    this.records.push(record);
  }

  listAll(): AuditLogRecord[] {
    return [...this.records];
  }

  clear(): void {
    this.records.length = 0;
  }
}

export class DrizzleAuditLogWriter implements AuditLogWriter {
  constructor(private readonly db: Database) {}

  async write(record: AuditLogRecord): Promise<void> {
    await this.db.insert(auditLogs).values({
      id: record.id,
      actorUserId: record.actorUserId,
      action: record.action,
      entityType: record.entityType,
      entityId: record.entityId,
      before: record.before,
      after: record.after,
      createdAt: record.createdAt,
    });
  }
}

export type AuditLogTx = Pick<Database, "insert">;

@Injectable()
export class AuditLogService {
  private readonly writer: AuditLogWriter;

  constructor(
    @Optional()
    @Inject(DB_TOKEN)
    db: Database | null,
    @Optional()
    @Inject(AUDIT_LOG_WRITER_TOKEN)
    injectedWriter?: AuditLogWriter,
  ) {
    if (injectedWriter) {
      this.writer = injectedWriter;
    } else if (db) {
      this.writer = new DrizzleAuditLogWriter(db);
    } else {
      this.writer = new InMemoryAuditLogWriter();
    }
  }

  private buildEntry(input: AuditLogEntryInput): AuditLogRecord {
    return {
      id: crypto.randomUUID(),
      actorUserId: input.actorUserId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      before: input.before ?? null,
      after: input.after ?? null,
      createdAt: new Date(),
    };
  }

  async record(input: AuditLogEntryInput): Promise<AuditLogRecord> {
    const entry = this.buildEntry(input);
    await this.writer.write(entry);
    return entry;
  }

  async recordInTransaction(tx: AuditLogTx, input: AuditLogEntryInput): Promise<AuditLogRecord> {
    const entry = this.buildEntry(input);
    if (this.writer instanceof DrizzleAuditLogWriter) {
      await tx.insert(auditLogs).values({
        id: entry.id,
        actorUserId: entry.actorUserId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        before: entry.before,
        after: entry.after,
        createdAt: entry.createdAt,
      });
      return entry;
    }

    await this.writer.write(entry);
    return entry;
  }

  listInMemory(): AuditLogRecord[] {
    return this.writer.listAll ? this.writer.listAll() : [];
  }
}
