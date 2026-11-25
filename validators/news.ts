import { z } from "zod";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid MongoDB ID.");
const seoSchema = z
  .object({
    title: z.string().trim().max(70).optional(),
    description: z.string().trim().max(200).optional(),
    keywords: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    canonicalUrl: z.url().optional(),
    ogImage: z.url().optional(),
  })
  .default({ keywords: [] });

export const newsStatusSchema = z.enum([
  "draft",
  "pending",
  "published",
  "rejected",
  "archived",
]);

export const createNewsSchema = z
  .object({
    title: z.string().trim().min(1).max(220),
    titleBn: z.string().trim().max(240).optional(),
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use a lowercase, hyphenated slug."),
    description: z.string().trim().min(1).max(600),
    content: z.string().trim().min(1),
    featuredImage: z.url().optional(),
    gallery: z.array(z.url()).max(30).default([]),
    category: objectIdSchema,
    subCategory: objectIdSchema.optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
    sourceType: z.enum(["original", "external"]).default("original"),
    sourceName: z.string().trim().min(1).max(100).optional(),
    source: objectIdSchema.optional(),
    originalUrl: z.url().optional(),
    externalArticleId: z.string().trim().min(1).max(240).optional(),
    status: newsStatusSchema.default("draft"),
    isFeatured: z.boolean().default(false),
    isBreaking: z.boolean().default(false),
    isTrending: z.boolean().default(false),
    isVerified: z.boolean().default(false),
    language: z.enum(["bn", "en"]).default("bn"),
    publishedAt: z.coerce.date().optional(),
    expiresAt: z.coerce.date().optional(),
    seo: seoSchema,
  })
  .superRefine((news, context) => {
    if (news.sourceType === "external") {
      if (!news.sourceName) {
        context.addIssue({
          code: "custom",
          message: "sourceName is required for imported news.",
          path: ["sourceName"],
        });
      }
      if (!news.externalArticleId) {
        context.addIssue({
          code: "custom",
          message: "externalArticleId is required for imported news.",
          path: ["externalArticleId"],
        });
      }
    } else if (news.externalArticleId || news.sourceName || news.source) {
      context.addIssue({
        code: "custom",
        message: "Provider fields are only valid for imported news.",
        path: ["sourceType"],
      });
    }

    if (
      news.publishedAt &&
      news.expiresAt &&
      news.expiresAt <= news.publishedAt
    ) {
      context.addIssue({
        code: "custom",
        message: "expiresAt must be later than publishedAt.",
        path: ["expiresAt"],
      });
    }
  });

export type CreateNewsInput = z.infer<typeof createNewsSchema>;
export type { NewsStatus } from "@/models/news";
