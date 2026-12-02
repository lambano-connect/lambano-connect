import type { IncomingHttpHeaders } from "node:http";
import { type UserRole, UserRoleSchema } from "@lambano/shared";
import { Inject, Injectable, Optional } from "@nestjs/common";
import { type MemoryDB, memoryAdapter } from "better-auth/adapters/memory";
import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import { eq } from "drizzle-orm";
import { DB_TOKEN } from "../db/database.module.js";
import type { Database } from "../db/index.js";
import * as schema from "../db/schema.js";
import { AuditLogService } from "./audit-log.service.js";
import {
  type CreateAuthDependencies,
  createAuth,
  type LambanoAuthInstance,
} from "./auth.config.js";
import type { AuthenticatedSession } from "./decorators.js";

export const AUTH_OPTIONS_TOKEN = Symbol("LAMBANO_AUTH_OPTIONS");

export interface StoredUserSummary {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone: string | null;
}

@Injectable()
export class AuthService {
  readonly auth: LambanoAuthInstance;
  readonly handler: ReturnType<typeof toNodeHandler>;

  constructor(
    @Optional()
    @Inject(DB_TOKEN)
    private readonly db: Database | null,
    @Inject(AuditLogService)
    auditLog: AuditLogService,
    @Optional()
    @Inject(AUTH_OPTIONS_TOKEN)
    authOverrides?: Partial<CreateAuthDependencies>,
  ) {
    if (authOverrides?.databaseAdapter) {
      this.auth = createAuth({
        auditLog,
        ...authOverrides,
      });
    } else if (this.db) {
      this.auth = createAuth({
        db: this.db,
        auditLog,
        ...authOverrides,
      });
    } else {
      if (process.env.NODE_ENV === "production") {
        throw new Error("AuthService nécessite une connexion PostgreSQL en production.");
      }
      const fallbackMemoryDb: MemoryDB = {
        user: [],
        session: [],
        account: [],
        verification: [],
      };
      this.auth = createAuth({
        databaseAdapter: memoryAdapter(fallbackMemoryDb),
        auditLog,
        ...authOverrides,
      });
    }

    this.handler = toNodeHandler(this.auth);
  }

  async getSessionFromHeaders(headers: IncomingHttpHeaders): Promise<AuthenticatedSession | null> {
    const raw = await this.auth.api.getSession({
      headers: fromNodeHeaders(headers),
    });
    if (!raw?.user || !raw?.session) {
      return null;
    }

    const rawUser = raw.user as Record<string, unknown>;
    const parsedRole = UserRoleSchema.safeParse(rawUser.role);
    const role: UserRole = parsedRole.success ? parsedRole.data : "client";

    return {
      session: {
        id: raw.session.id,
        token: raw.session.token,
        userId: raw.session.userId,
        expiresAt: raw.session.expiresAt,
      },
      user: {
        id: raw.user.id,
        email: raw.user.email,
        name: raw.user.name,
        role,
        phone: typeof rawUser.phone === "string" ? rawUser.phone : null,
        cgvAcceptedAt: (rawUser.cgvAcceptedAt as Date | string | null | undefined) ?? null,
      },
    };
  }

  async findUserSummaryById(userId: string): Promise<StoredUserSummary | null> {
    if (this.db) {
      const rows = await this.db
        .select({
          id: schema.users.id,
          email: schema.users.email,
          name: schema.users.name,
          role: schema.users.role,
          phone: schema.users.phone,
        })
        .from(schema.users)
        .where(eq(schema.users.id, userId))
        .limit(1);
      const row = rows[0];
      if (!row) return null;
      const parsedRole = UserRoleSchema.safeParse(row.role);
      return {
        ...row,
        role: parsedRole.success ? parsedRole.data : "client",
      };
    }

    const authContext = await this.auth.$context;
    const found = (await authContext.internalAdapter.findUserById(userId)) as
      | (Record<string, unknown> & { id: string; email: string; name: string })
      | null;
    if (!found) return null;
    const parsedRole = UserRoleSchema.safeParse(found.role);
    return {
      id: found.id,
      email: found.email,
      name: found.name,
      role: parsedRole.success ? parsedRole.data : "client",
      phone: typeof found.phone === "string" ? found.phone : null,
    };
  }

  async updateUserRole(userId: string, role: UserRole): Promise<StoredUserSummary | null> {
    if (this.db) {
      const updated = await this.db
        .update(schema.users)
        .set({ role, updatedAt: new Date() })
        .where(eq(schema.users.id, userId))
        .returning({
          id: schema.users.id,
          email: schema.users.email,
          name: schema.users.name,
          role: schema.users.role,
          phone: schema.users.phone,
        });
      const row = updated[0];
      if (!row) return null;
      return {
        ...row,
        role,
      };
    }

    const authContext = await this.auth.$context;
    const updated = (await authContext.internalAdapter.updateUser(userId, { role })) as
      | (Record<string, unknown> & { id: string; email: string; name: string })
      | null;
    if (!updated) return null;
    return {
      id: updated.id,
      email: updated.email,
      name: updated.name,
      role,
      phone: typeof updated.phone === "string" ? updated.phone : null,
    };
  }
}
