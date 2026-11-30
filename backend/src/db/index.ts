import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { env } from "../env";
import * as schema from "./schema";

// Reuse the pool across hot reloads in dev so we don't leak connections.
const globalForDb = globalThis as unknown as { pool?: mysql.Pool };

export const pool =
  globalForDb.pool ?? mysql.createPool({ uri: env.DATABASE_URL, connectionLimit: 10, timezone: "Z" });
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

// mysql2 sends dates as UTC (timezone "Z" above), so the server session must
// read them as UTC too. Otherwise MySQL converts TIMESTAMPs from the server's
// local zone and rejects times that fall in a daylight-saving gap.
pool.pool.on("connection", (conn) => {
  conn.query("SET time_zone = '+00:00'");
});

export const db = drizzle({ client: pool, schema, mode: "default" });
export type DB = typeof db;
