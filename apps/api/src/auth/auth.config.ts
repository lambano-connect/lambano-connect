import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer } from "better-auth/plugins";
import type { Database } from "../db/index.js";
import * as schema from "../db/schema.js";

export function createAuth(db: Database) {
  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: schema.users,
        session: schema.sessions,
        account: schema.accounts,
        verification: schema.verifications,
      },
    }),
    emailAndPassword: {
      enabled: true,
    },
    user: {
      additionalFields: {
        role: {
          type: "string",
          defaultValue: "client",
          input: false,
        },
        phone: {
          type: "string",
          required: false,
        },
      },
    },
    plugins: [
      /** Support des jetons Bearer (Expo SecureStore) en plus des cookies HTTP-only (Next.js) */
      bearer(),
    ],
  });
}
