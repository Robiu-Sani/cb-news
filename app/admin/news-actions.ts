"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Types } from "mongoose";

import { requirePermission } from "@/lib/clerk";
import { connectToDatabase } from "@/lib/mongodb";
import { sanitizeArticleHtml } from "@/lib/sanitize-html";
import { createNewsSchema } from "@/validators/news";
import { News } from "@/models/news";
import { ActivityLog } from "@/models/activity-log";

async function logAction(
  dbUserId: Types.ObjectId,
  action: string,
  entityId: Types.ObjectId,
  summary: string,
) {
  await ActivityLog.create({
    actor: dbUserId,
    action,
    entityType: "News",
    entityId,
    summary,
  });
}

export async function createNews(formData: FormData) {
  const { dbUser } = await requirePermission("news.create");
  const input = createNewsSchema.parse({
    title: formData.get("title"),
    titleBn: formData.get("titleBn") || undefined,
    slug: formData.get("slug"),
    description: formData.get("description"),
    content: sanitizeArticleHtml(String(formData.get("content") ?? "")),
    featuredImage: formData.get("featuredImage") || undefined,
    gallery: String(formData.get("gallery") ?? "")
      .split("\n").map((value) => value.trim()).filter(Boolean),
    category: formData.get("category"),
    subCategory: formData.get("subCategory") || undefined,
    tags: String(formData.get("tags") ?? "")
      .split(",").map((value) => value.trim()).filter(Boolean),
    status: formData.get("status") || "draft",
    isFeatured: formData.get("isFeatured") === "on",
    isBreaking: formData.get("isBreaking") === "on",
    isTrending: formData.get("isTrending") === "on",
    isVerified: formData.get("isVerified") === "on",
    language: formData.get("language") || "bn",
    publishedAt: formData.get("publishedAt") || undefined,
    expiresAt: formData.get("expiresAt") || undefined,
    seo: {
      title: formData.get("seoTitle") || undefined,
      description: formData.get("seoDescription") || undefined,
      keywords: String(formData.get("seoKeywords") ?? "")
        .split(",").map((value) => value.trim()).filter(Boolean),
      canonicalUrl: formData.get("seoCanonical") || undefined,
      ogImage: formData.get("seoOgImage") || undefined,
    },
  });

  await connectToDatabase();
  const news = await News.create({
    ...input,
    author: dbUser._id,
  });
  await logAction(dbUser._id, "news.create", news._id, `Created news "${news.title}".`);
  revalidatePath("/admin");
  revalidatePath("/admin/news");
  revalidatePath("/");
}

export async function updateNews(id: string, formData: FormData) {
  await requirePermission("news.edit");
  const input = createNewsSchema.parse({
    title: formData.get("title"),
    titleBn: formData.get("titleBn") || undefined,
    slug: formData.get("slug"),
    description: formData.get("description"),
    content: sanitizeArticleHtml(String(formData.get("content") ?? "")),
    featuredImage: formData.get("featuredImage") || undefined,
    gallery: String(formData.get("gallery") ?? "")
      .split("\n").map((value) => value.trim()).filter(Boolean),
    category: formData.get("category"),
    subCategory: formData.get("subCategory") || undefined,
    tags: String(formData.get("tags") ?? "")
      .split(",").map((value) => value.trim()).filter(Boolean),
    status: formData.get("status") || "draft",
    isFeatured: formData.get("isFeatured") === "on",
    isBreaking: formData.get("isBreaking") === "on",
    isTrending: formData.get("isTrending") === "on",
    isVerified: formData.get("isVerified") === "on",
    language: formData.get("language") || "bn",
    publishedAt: formData.get("publishedAt") || undefined,
    expiresAt: formData.get("expiresAt") || undefined,
    seo: {
      title: formData.get("seoTitle") || undefined,
      description: formData.get("seoDescription") || undefined,
      keywords: String(formData.get("seoKeywords") ?? "")
        .split(",").map((value) => value.trim()).filter(Boolean),
      canonicalUrl: formData.get("seoCanonical") || undefined,
      ogImage: formData.get("seoOgImage") || undefined,
    },
  });
  await connectToDatabase();
  const news = await News.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: input },
    { new: true, runValidators: true },
  ).exec();
  if (!news) throw new Error("News not found.");
  const { dbUser } = await requirePermission("news.edit");
  await logAction(dbUser._id, "news.update", news._id, `Updated news "${news.title}".`);
  revalidatePath("/admin");
  revalidatePath("/admin/news");
  revalidatePath(`/news/${news.slug}`);
}

export async function setNewsStatus(id: string, status: "draft" | "pending" | "published" | "rejected" | "archived") {
  const permission = status === "published" ? "news.publish" : "news.edit";
  const { dbUser } = await requirePermission(permission);
  await connectToDatabase();
  const updates: Record<string, unknown> = { status };
  if (status === "published") updates.publishedAt = new Date();
  const news = await News.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: updates },
    { new: true },
  ).exec();
  if (!news) throw new Error("News not found.");
  await logAction(dbUser._id, "news.status", news._id, `Changed news status to ${status}.`);
  revalidatePath("/admin");
  revalidatePath("/admin/news");
  revalidatePath(`/news/${news.slug}`);
}

export async function toggleNewsFlag(id: string, flag: "isFeatured" | "isBreaking" | "isTrending") {
  await requirePermission(flag === "isBreaking" ? "news.publish" : "news.edit");
  await connectToDatabase();
  const news = await News.findOne({ _id: id, deletedAt: null }).exec();
  if (!news) throw new Error("News not found.");
  news[flag] = !news[flag];
  await news.save();
  revalidatePath("/admin");
  revalidatePath("/admin/news");
  revalidatePath("/");
}

export async function archiveNews(id: string) {
  const { dbUser } = await requirePermission("news.delete");
  await connectToDatabase();
  const news = await News.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: { deletedAt: new Date(), status: "archived" } },
    { new: true },
  ).exec();
  if (!news) throw new Error("News not found.");
  await logAction(dbUser._id, "news.archive", news._id, `Archived news "${news.title}".`);
  revalidatePath("/admin");
  revalidatePath("/admin/news");
}

export async function bulkNewsAction(ids: string[], action: "publish" | "draft" | "archive") {
  if (!ids.length) throw new Error("Select at least one news item.");
  const permission = action === "publish" ? "news.publish" : action === "archive" ? "news.delete" : "news.edit";
  const { dbUser } = await requirePermission(permission);
  await connectToDatabase();
  const objectIds = z.array(z.string()).parse(ids).map((id) => new Types.ObjectId(id));
  if (action === "archive") {
    await News.updateMany({ _id: { $in: objectIds }, deletedAt: null }, { $set: { deletedAt: new Date(), status: "archived" } });
  } else {
    const update: Record<string, unknown> = { status: action === "publish" ? "published" : "draft" };
    if (action === "publish") update.publishedAt = new Date();
    await News.updateMany({ _id: { $in: objectIds }, deletedAt: null }, { $set: update });
  }
  await ActivityLog.create({
    actor: dbUser._id,
    action: `news.bulk.${action}`,
    entityType: "News",
    summary: `Bulk ${action} applied to ${ids.length} news items.`,
  });
  revalidatePath("/admin");
  revalidatePath("/admin/news");
}
