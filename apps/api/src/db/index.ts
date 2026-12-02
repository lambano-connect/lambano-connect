import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.js";

export type SqlClient = ReturnType<typeof postgres>;

export function createDbConnection(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) {
    throw new Error("DATABASE_URL est requis pour initialiser la connexion PostgreSQL");
  }
  const client = postgres(connectionString, { prepare: false });
  const db = drizzle(client, { schema });
  return { db, client };
}

export function createDb(connectionString = process.env.DATABASE_URL) {
  return createDbConnection(connectionString).db;
}

export type Database = ReturnType<typeof createDb>;
export * from "./schema.js";
