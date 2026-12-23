import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
  createRepositoryController,
  listRepositoriesController,
  getRepositoryController,
} from "../controllers/repository.controller.js";

const router = Router();

router.post(
  "/workspaces/:workspaceId/repositories",
  requireAuth,
  createRepositoryController
);

router.get(
  "/workspaces/:workspaceId/repositories",
  requireAuth,
  listRepositoriesController
);

router.get("/repositories/:repositoryId", requireAuth, getRepositoryController);

export default router;