import { z } from "zod";

export const createRepositorySchema = z.object({
  name: z.string()
    .trim()
    .min(1, "Repository name is required")
    .max(100, "Repository name is too long"),
  description: z.string()
    .trim()
    .max(500, "Description is too long")
    .optional(),
}).strict();

export type CreateRepositoryInput = z.infer<typeof createRepositorySchema>;