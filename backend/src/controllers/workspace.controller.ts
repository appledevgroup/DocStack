import type { Request, Response, NextFunction } from "express";
import { createWorkspaceSchema } from "../validators/workspace.validator.js";
import { parsePage } from "../utils/pagination.js";
import {
  createWorkspace,
  listWorkspaces,
  getWorkspace,
  WorkspaceNotFoundError,
  NotWorkspaceMemberError,
} from "../services/workspace.service.js";

export async function createWorkspaceController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  const result = createWorkspaceSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      message: "Invalid workspace data",
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  try {
    const workspace = await createWorkspace(req.user.id, result.data);
    res.status(201).json(workspace);
  } catch (error) {
    next(error);
  }
}

export async function listWorkspacesController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  try {
    const workspaces = await listWorkspaces(req.user.id, parsePage(req.query));
    res.status(200).json(workspaces);
  } catch (error) {
    next(error);
  }
}

export async function getWorkspaceController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  const workspaceId = req.params.workspaceId;

  if (typeof workspaceId !== "string" || workspaceId.length === 0) {
    res.status(400).json({ message: "Workspace ID is required" });
    return;
  }

  try {
    const workspace = await getWorkspace(workspaceId, req.user.id);
    res.status(200).json(workspace);
  } catch (error) {
    if (error instanceof WorkspaceNotFoundError) {
      res.status(404).json({ message: "Workspace not found" });
      return;
    }

    if (error instanceof NotWorkspaceMemberError) {
      res.status(403).json({ message: "You are not a member of this workspace" });
      return;
    }

    next(error);
  }
}
