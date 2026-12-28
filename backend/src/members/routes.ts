import { Router } from "express";
import { z } from "zod";
import { membershipService, MembershipError } from "./service.js";
import { parsePage } from "../utils/pagination.js";

const roleBody = z.object({ role: z.enum(["EDITOR", "VIEWER"]) }).strict();
const workspaceId = (req: import("express").Request): string => {
  const id = (req.params as Record<string, string | undefined>).workspaceId;
  if (!id) throw new MembershipError(400, "INVALID_INPUT", "Workspace ID is required");
  return id;
};
export const membershipRouter = Router({ mergeParams: true });
membershipRouter.use((req, res, next) => {
  if (!req.user?.id) {
    res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Authentication required" } });
    return;
  }
  res.locals.userId = req.user.id;
  next();
});

membershipRouter.get("/", async (req, res) => {
  const members = await membershipService.list(workspaceId(req), res.locals.userId as string, parsePage(req.query));
  res.json(members);
});

membershipRouter.patch("/:userId", async (req, res) => {
  const result = roleBody.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({ error: { code: "INVALID_INPUT", message: "role must be EDITOR or VIEWER" } });
    return;
  }
  const member = await membershipService.changeRole(workspaceId(req), res.locals.userId as string, req.params.userId, result.data.role);
  res.json(member);
});

membershipRouter.delete("/:userId", async (req, res) => {
  await membershipService.remove(workspaceId(req), res.locals.userId as string, req.params.userId);
  res.status(204).end();
});

export const membershipErrorHandler: import("express").ErrorRequestHandler = (err: unknown, _req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof MembershipError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  next(err);
};
