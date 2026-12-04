import "server-only";

import { Types } from "mongoose";
import { z } from "zod";

import { connectToDatabase } from "@/lib/mongodb";
import { News } from "@/models/news";
import { Category } from "@/models/category";
import "@/models/user";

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
    .populate({ path: "category", select: "name nameBn slug" })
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

export async function listNewsFlags(input: {
  isBreaking?: boolean;
  isFeatured?: boolean;
  isTrending?: boolean;
  limit?: number;
}) {
  await connectToDatabase();
  let query = News.find({
    status: "published",
    deletedAt: null,
    publishedAt: { $lte: new Date() },
  });
  if (input.isBreaking) query = query.where("isBreaking").equals(true);
  if (input.isFeatured) query = query.where("isFeatured").equals(true);
  if (input.isTrending) query = query.where("isTrending").equals(true);

  return query
    .select("title titleBn slug description featuredImage author category tags publishedAt isBreaking isFeatured isTrending views")
    .populate({ path: "author", select: "displayName username avatarUrl" })
    .populate({ path: "category", select: "name nameBn slug" })
    .sort({ publishedAt: -1, _id: -1 })
    .limit(Math.min(input.limit ?? 12, 50))
    .lean()
    .exec();
}

export async function listNewsByCategorySlug(slug: string, limit = 24) {
  await connectToDatabase();
  const category = await Category.findOne({
    slug,
    isActive: true,
    deletedAt: null,
  }).select("_id name nameBn slug description image seo").lean().exec();
  if (!category) return { category: null, items: [] };

  const items = await News.find({
    status: "published",
    deletedAt: null,
    publishedAt: { $lte: new Date() },
    $or: [{ category: category._id }, { subCategory: category._id }],
  })
    .select("title titleBn slug description featuredImage author category subCategory tags publishedAt views")
    .populate({ path: "author", select: "displayName username avatarUrl" })
    .populate({ path: "category", select: "name nameBn slug" })
    .sort({ publishedAt: -1, _id: -1 })
    .limit(Math.min(limit, 50))
    .lean()
    .exec();

  return { category, items };
}

export async function listPublishedNewsInCategories(
  categoryIds: Types.ObjectId[],
  options: {
    limit?: number;
    featuredOnly?: boolean;
    breakingOnly?: boolean;
  } = {},
) {
  if (!categoryIds.length) return [];
  await connectToDatabase();
  const query = News.find({
    status: "published",
    deletedAt: null,
    publishedAt: { $lte: new Date() },
    $or: [
      { category: { $in: categoryIds } },
      { subCategory: { $in: categoryIds } },
    ],
    ...(options.featuredOnly ? { isFeatured: true } : {}),
    ...(options.breakingOnly ? { isBreaking: true } : {}),
  });

  return query
    .select("title titleBn slug description featuredImage author category subCategory tags publishedAt isBreaking isFeatured isTrending views")
    .populate({ path: "author", select: "displayName username avatarUrl" })
    .populate({ path: "category", select: "name nameBn slug" })
    .sort({ publishedAt: -1, _id: -1 })
    .limit(Math.min(options.limit ?? 24, 50))
    .lean()
    .exec();
}

export async function searchPublishedNews(queryText: string, limit = 24) {
  await connectToDatabase();
  const normalized = z.string().trim().max(120).parse(queryText);
  if (!normalized) return [];
  const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const term = new RegExp(escaped, "i");
  return News.find({
    status: "published",
    deletedAt: null,
    publishedAt: { $lte: new Date() },
    $or: [
      { title: term },
      { titleBn: term },
      { description: term },
      { tags: term },
    ],
  })
    .select("title titleBn slug description featuredImage author category tags publishedAt views")
    .populate({ path: "author", select: "displayName username avatarUrl" })
    .populate({ path: "category", select: "name nameBn slug" })
    .sort({ publishedAt: -1, _id: -1 })
    .limit(Math.min(limit, 50))
    .lean()
    .exec();
}

export async function incrementAndGetAdjacentNews(slug: string) {
  await connectToDatabase();
  const article = await News.findOneAndUpdate(
    {
      slug,
      status: "published",
      deletedAt: null,
      publishedAt: { $lte: new Date() },
    },
    { $inc: { views: 1 } },
    { returnDocument: "after" },
  )
    .select("title titleBn slug description content featuredImage gallery author category subCategory tags sourceType sourceName originalUrl language publishedAt updatedAt seo views")
    .populate({ path: "author", select: "displayName username avatarUrl" })
    .populate({ path: "category", select: "name nameBn slug description" })
    .populate({ path: "subCategory", select: "name nameBn slug" })
    .lean()
    .exec();
  if (!article) return null;

  const [previous, next, related] = await Promise.all([
    News.findOne({
      status: "published",
      deletedAt: null,
      publishedAt: { $lt: article.publishedAt ?? new Date() },
    }).select("title titleBn slug featuredImage publishedAt").sort({ publishedAt: -1 }).lean().exec(),
    News.findOne({
      status: "published",
      deletedAt: null,
      publishedAt: { $gt: article.publishedAt ?? new Date() },
    }).select("title titleBn slug featuredImage publishedAt").sort({ publishedAt: 1 }).lean().exec(),
    News.find({
      status: "published",
      deletedAt: null,
      publishedAt: { $lte: new Date() },
      _id: { $ne: article._id },
      $or: [{ category: article.category }, { tags: { $in: article.tags } }],
    })
      .select("title titleBn slug description featuredImage category publishedAt")
      .populate({ path: "category", select: "name nameBn slug" })
      .sort({ publishedAt: -1 })
      .limit(6)
      .lean()
      .exec(),
  ]);

  return { article, previous, next, related };
}
