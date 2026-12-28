import type { Request, Response, NextFunction } from "express";
import { createRepositorySchema } from "../validators/repository.validator.js";
import { parsePage } from "../utils/pagination.js";
import {
  createRepository,
  listRepositories,
  getRepository,
  RepositoryNotFoundError,
  InsufficientRoleError,
} from "../services/repository.service.js";
import {
  WorkspaceNotFoundError,
  NotWorkspaceMemberError,
} from "../services/workspace.service.js";

/** Returns true if it handled the error, false if the caller should pass it on. */
function handleKnownError(error: unknown, res: Response): boolean {
  if (
    error instanceof WorkspaceNotFoundError ||
    error instanceof RepositoryNotFoundError
  ) {
    res.status(404).json({ message: error.message });
    return true;
  }

  if (error instanceof NotWorkspaceMemberError) {
    res.status(403).json({ message: "You are not a member of this workspace" });
    return true;
  }

  if (error instanceof InsufficientRoleError) {
    res.status(403).json({ message: "You do not have permission to do this" });
    return true;
  }

  return false;
}

export async function createRepositoryController(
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

  const result = createRepositorySchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      message: "Invalid repository data",
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  try {
    const repo = await createRepository(workspaceId, req.user.id, result.data);
    res.status(201).json(repo);
  } catch (error) {
    if (!handleKnownError(error, res)) next(error);
  }
}

export async function listRepositoriesController(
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
    const repos = await listRepositories(workspaceId, req.user.id, parsePage(req.query));
    res.status(200).json(repos);
  } catch (error) {
    if (!handleKnownError(error, res)) next(error);
  }
}

export async function getRepositoryController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  const repositoryId = req.params.repositoryId;

  if (typeof repositoryId !== "string" || repositoryId.length === 0) {
    res.status(400).json({ message: "Repository ID is required" });
    return;
  }

  try {
    const repo = await getRepository(repositoryId, req.user.id);
    res.status(200).json(repo);
  } catch (error) {
    if (!handleKnownError(error, res)) next(error);
  }
}
