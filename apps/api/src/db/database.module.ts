import { Global, Inject, Module, type OnModuleDestroy } from "@nestjs/common";
import { createDbConnection, type Database, type SqlClient } from "./index.js";

export const DB_CONNECTION_TOKEN = Symbol("LAMBANO_DB_CONNECTION");
export const DB_TOKEN = Symbol("LAMBANO_DB");

export interface DbConnectionHandle {
  db: Database;
  client: SqlClient;
}

@Global()
@Module({
  providers: [
    {
      provide: DB_CONNECTION_TOKEN,
      useFactory: (): DbConnectionHandle | null => {
        const databaseUrl = process.env.DATABASE_URL;
        if (!databaseUrl) {
          if (process.env.NODE_ENV === "production") {
            throw new Error("DATABASE_URL est requis en production");
          }
          return null;
        }
        return createDbConnection(databaseUrl);
      },
    },
    {
      provide: DB_TOKEN,
      inject: [DB_CONNECTION_TOKEN],
      useFactory: (connection: DbConnectionHandle | null): Database | null => {
        return connection?.db ?? null;
      },
    },
  ],
  exports: [DB_CONNECTION_TOKEN, DB_TOKEN],
})
export class DatabaseModule implements OnModuleDestroy {
  constructor(
    @Inject(DB_CONNECTION_TOKEN)
    private readonly connection: DbConnectionHandle | null,
  ) {}

  async onModuleDestroy(): Promise<void> {
    if (this.connection?.client) {
      await this.connection.client.end({ timeout: 5 });
    }
  }
}
