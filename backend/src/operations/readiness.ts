import type { RequestHandler } from "express";
import { db } from "../config/database.js";

export function readinessHandler(check: () => Promise<unknown>): RequestHandler {
  return async (_req, res) => {
    res.set("Cache-Control", "no-store");
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([check(), new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Readiness check timed out")), 2000); })]);
      res.json({ status: "ok", database: "connected" });
    } catch {
      res.status(503).json({ status: "unavailable", database: "unavailable" });
    } finally { if (timer) clearTimeout(timer); }
  };
}
export const databaseReadiness = readinessHandler(async () => {
  await db.query(db.raw.sql`SELECT 1 AS ok`.returnsRow({ ok: "pg/int4@1" }).build());
});
