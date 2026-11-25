import { z } from "zod";

export const articleStatusSchema = z.enum(["draft", "published", "archived"]);

export const createArticleSchema = z.object({
  title: z.string().trim().min(1).max(160),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use a lowercase, hyphenated slug."),
  summary: z.string().trim().max(280),
  content: z.string().trim().min(1),
  category: z.string().trim().min(1).max(64),
  authorId: z.string().trim().min(1),
  coverImageUrl: z.url().optional(),
  status: articleStatusSchema.default("draft"),
  publishedAt: z.coerce.date().optional(),
});

export type CreateArticleInput = z.infer<typeof createArticleSchema>;
export type ArticleStatus = z.infer<typeof articleStatusSchema>;
