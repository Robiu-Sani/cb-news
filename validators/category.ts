import { z } from "zod";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid MongoDB ID.");

export const createCategorySchema = z.object({
  name: z.string().trim().min(1).max(100),
  nameBn: z.string().trim().min(1).max(120),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use a lowercase, hyphenated slug."),
  description: z.string().trim().max(500).optional(),
  icon: z.string().trim().max(80).optional(),
  image: z.url().optional(),
  parentCategory: objectIdSchema.nullable().optional(),
  order: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  isVisible: z.boolean().default(true),
  seo: z
    .object({
      title: z.string().trim().max(70).optional(),
      description: z.string().trim().max(200).optional(),
      keywords: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
      canonicalUrl: z.url().optional(),
      ogImage: z.url().optional(),
    })
    .default({ keywords: [] }),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
