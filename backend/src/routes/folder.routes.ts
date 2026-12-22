import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
  createFolderController,
  listFoldersController,
} from "../controllers/folder.controller.js";

const router = Router();

router.post(
  "/repositories/:repositoryId/folders",
  requireAuth,
  createFolderController
);

router.get(
  "/repositories/:repositoryId/folders",
  requireAuth,
  listFoldersController
);

export default router;