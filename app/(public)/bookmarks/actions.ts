"use server";

import { z } from "zod";

import { requireAuth } from "@/lib/clerk";
import { connectToDatabase } from "@/lib/mongodb";
import { Bookmark } from "@/models/bookmark";
import { News } from "@/models/news";

export async function toggleBookmark(slug: string) {
  const normalizedSlug = z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .parse(slug);
  const { dbUser } = await requireAuth();
  await connectToDatabase();

  const news = await News.findOne({
    slug: normalizedSlug,
    status: "published",
    deletedAt: null,
  }).select("_id").lean().exec();
  if (!news) throw new Error("News not found.");

  const existing = await Bookmark.findOne({
    user: dbUser._id,
    news: news._id,
  }).lean().exec();

  if (existing) {
    await Bookmark.deleteOne({ _id: existing._id }).exec();
    return;
  }

  await Bookmark.updateOne(
    { user: dbUser._id, news: news._id },
    { $setOnInsert: { user: dbUser._id, news: news._id } },
    { upsert: true },
  ).exec();
  return;
}
