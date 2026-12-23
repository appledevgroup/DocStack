import { Router, type ErrorRequestHandler } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.middleware.js";
import { activityActions, ActivityError, listActivity } from "./service.js";

const numberParam = (max: number) => z.string().regex(/^(0|[1-9]\d*)$/).transform(Number).refine(n => Number.isSafeInteger(n) && n <= max);
const params = z.object({
  limit: numberParam(100).refine(n => n >= 1).optional(),
  offset: numberParam(100_000).optional(),
  actionType: z.enum(activityActions).optional(),
  actorId: z.string().min(1).max(128).optional(),
}).strict();

export const activityRouter = Router();
activityRouter.get("/workspaces/:workspaceId/activity", requireAuth, async (req, res) => {
  const parsed = params.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "INVALID_QUERY", message: "Invalid activity query parameters" } });
    return;
  }
  const { limit, offset, actionType, actorId } = parsed.data;
  const result = await listActivity(req.params.workspaceId, req.user!.id, { limit: limit ?? 25, offset: offset ?? 0, ...(actionType ? { actionType } : {}), ...(actorId ? { actorId } : {}) });
  res.set("Cache-Control", "private, no-store");
  res.json(result);
});
export const activityErrorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof ActivityError) { res.status(error.status).json({ error: { code: error.code, message: error.message } }); return; }
  next(error);
};
