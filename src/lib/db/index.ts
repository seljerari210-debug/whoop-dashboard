import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

type DB = NeonHttpDatabase<typeof schema>;

// Lazy init so the module can be imported (e.g. during `next build`) before
// DATABASE_URL is configured; the connection is only created on first query.
let _db: DB | null = null;

export const db: DB = new Proxy({} as DB, {
  get(_target, prop) {
    if (!_db) {
      _db = drizzle(neon(process.env.DATABASE_URL!), { schema });
    }
    return (_db as any)[prop];
  },
});

export * from "./schema";
