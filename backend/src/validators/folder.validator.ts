import { z } from "zod";

export const createFolderSchema = z.object({
  name: z.string()
    .trim()
    .min(1, "Folder name is required")
    .max(100, "Folder name is too long"),

  parentFolderId: z.string()
    .uuid("Invalid parent folder ID")
    .nullish(),

}).strict();

export type CreateFolderInput = z.infer<typeof createFolderSchema>;

export const renameFolderSchema = createFolderSchema.pick({ name: true }).strict();