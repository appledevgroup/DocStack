import type { Request, Response, NextFunction } from "express";
import { createFolderSchema } from "../validators/folder.validator.js";
import {
  createFolder,
  listFolders,
} from "../services/folder.service.js";

export async function createFolderController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {

  if (!req.user) {
    res.status(401).json({
      message: "Authentication required",
    });
    return;
  }

  const repositoryId = req.params.repositoryId;

  if (typeof repositoryId !== "string" || !repositoryId) {
    res.status(400).json({
      message: "Invalid repository ID",
    });
    return;
  }

  const result = createFolderSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      message: "Invalid folder data",
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  try {
    const folder = await createFolder(
      repositoryId,
      req.user.id,
      result.data
    );

    res.status(201).json(folder);
  } catch (error) {
    next(error);
  }
}

export async function listFoldersController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {

  if (!req.user) {
    res.status(401).json({
      message: "Authentication required",
    });
    return;
  }

  const repositoryId = req.params.repositoryId;

  if (typeof repositoryId !== "string" || !repositoryId) {
    res.status(400).json({
      message: "Invalid repository ID",
    });
    return;
  }

  try {
    const folders = await listFolders(
      repositoryId,
      req.user.id
    );

    res.status(200).json(folders);
  } catch (error) {
    next(error);
  }
}