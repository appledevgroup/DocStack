import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
  createFolderController,
  listFoldersController,
  renameFolderController,
  deleteFolderController,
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

router.patch("/folders/:folderId", requireAuth, renameFolderController);
router.delete("/folders/:folderId", requireAuth, deleteFolderController);

export default router;