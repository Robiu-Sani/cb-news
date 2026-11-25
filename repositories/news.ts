import "server-only";

import { Types } from "mongoose";
import { z } from "zod";

import { connectToDatabase } from "@/lib/mongodb";
import { News } from "@/models/news";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
const pageInputSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  categoryId: objectIdSchema.optional(),
  after: z
    .object({
      publishedAt: z.coerce.date(),
      id: objectIdSchema,
    })
    .optional(),
});

export interface PublishedNewsCursor {
  publishedAt: Date;
  id: string;
}

export async function listPublishedNewsPage(input: unknown = {}) {
  const { limit, categoryId, after } = pageInputSchema.parse(input);
  await connectToDatabase();

  let query = News.find()
    .where("status")
    .equals("published")
    .where("deletedAt")
    .equals(null)
    .where("publishedAt")
    .lte(Date.now());

  if (categoryId) {
    query = query.where("category").equals(new Types.ObjectId(categoryId));
  }

  if (after) {
    const cursorDate = after.publishedAt;
    const cursorId = new Types.ObjectId(after.id);
    query = query.or([
      { publishedAt: { $lt: cursorDate } },
      { publishedAt: cursorDate, _id: { $lt: cursorId } },
    ]);
  }

  const rows = await query
    .select(
      "title titleBn slug description featuredImage category tags publishedAt",
    )
    .sort({ publishedAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean()
    .exec();
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit);
  const lastItem = items.at(-1);

  return {
    items,
    nextCursor:
      hasMore && lastItem?.publishedAt
        ? {
            publishedAt: lastItem.publishedAt,
            id: lastItem._id.toString(),
          }
        : null,
  };
}

export async function getPublishedNewsBySlug(slug: string) {
  const normalizedSlug = z
    .string()
    .trim()
    .min(1)
    .max(220)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .parse(slug);
  await connectToDatabase();

  return News.findOne({
    slug: normalizedSlug,
    status: "published",
    deletedAt: null,
    publishedAt: { $lte: new Date() },
  })
    .select(
      "title titleBn slug description content featuredImage gallery author category subCategory tags sourceType sourceName originalUrl language publishedAt seo",
    )
    .populate({ path: "author", select: "displayName username avatarUrl" })
    .populate({ path: "category", select: "name nameBn slug" })
    .populate({ path: "subCategory", select: "name nameBn slug" })
    .lean()
    .exec();
}
