"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Types } from "mongoose";

import { requirePermission } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { sanitizeArticleHtml } from "@/lib/sanitize-html";
import { createNewsSchema } from "@/validators/news";
import { News } from "@/models/news";
import { Category } from "@/models/category";
import { ActivityLog } from "@/models/activity-log";
import { sendPushNotification } from "@/lib/push-notifications";

async function notifyBreakingNews(news: {
  status: string;
  isBreaking: boolean;
  titleBn?: string;
  title: string;
  description: string;
  slug: string;
}) {
  if (news.status !== "published" || !news.isBreaking) return;
  try {
    await sendPushNotification("breaking-news", {
      title: news.titleBn || news.title,
      body: news.description,
      href: `/news/${news.slug}`,
    });
  } catch (error) {
    console.error("[news] Breaking-news push notification failed", error);
  }
}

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
  const { dbUser } = await requirePermission("news.create");
  if (input.status === "published") await requirePermission("news.publish");

  await connectToDatabase();
  const category = await Category.findOne({ _id: input.category, isActive: true, deletedAt: null })
    .select("slug")
    .lean()
    .exec();
  if (!category) throw new Error("Choose an active category before creating this story.");
  const news = await News.create({
    ...input,
    publishedAt: input.status === "published" ? (input.publishedAt ?? new Date()) : input.publishedAt,
    author: dbUser._id,
  });
  await logAction(dbUser._id, "news.create", news._id, `Created news "${news.title}".`);
  await notifyBreakingNews(news);
  revalidatePath("/admin");
  revalidatePath("/admin/news");
  revalidatePath("/");
  revalidatePath("/sports");
  revalidatePath("/latest");
  revalidatePath(`/category/${category.slug}`);
  redirect("/admin/news");
}

export async function updateNews(id: string, formData: FormData) {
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
  const { dbUser } = await requirePermission("news.edit");
  if (input.status === "published") await requirePermission("news.publish");
  await connectToDatabase();
  const category = await Category.findOne({ _id: input.category, isActive: true, deletedAt: null })
    .select("slug")
    .lean()
    .exec();
  if (!category) throw new Error("Choose an active category before saving this story.");
  const news = await News.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: { ...input, publishedAt: input.status === "published" ? (input.publishedAt ?? new Date()) : input.publishedAt } },
    { returnDocument: "after", runValidators: true },
  ).exec();
  if (!news) throw new Error("News not found.");
  await logAction(dbUser._id, "news.update", news._id, `Updated news "${news.title}".`);
  revalidatePath("/admin");
  revalidatePath("/admin/news");
  revalidatePath(`/news/${news.slug}`);
  revalidatePath("/");
  revalidatePath("/sports");
  revalidatePath("/latest");
  revalidatePath(`/category/${category.slug}`);
  redirect(`/admin/news/${news._id.toString()}`);
}

export async function setNewsStatus(id: string, status: "draft" | "pending" | "published" | "rejected" | "archived") {
  const permission = status === "published" ? "news.publish" : "news.edit";
  const { dbUser } = await requirePermission(permission);
  await connectToDatabase();
  const previous = await News.findOne({ _id: id, deletedAt: null })
    .select("status category slug")
    .lean()
    .exec();
  if (!previous) throw new Error("News not found.");
  const updates: Record<string, unknown> = { status };
  if (status === "published") updates.publishedAt = new Date();
  const news = await News.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: updates },
    { returnDocument: "after" },
  ).exec();
  if (!news) throw new Error("News not found.");
  if (previous.status !== "published") await notifyBreakingNews(news);
  await logAction(dbUser._id, "news.status", news._id, `Changed news status to ${status}.`);
  revalidatePath("/admin");
  revalidatePath("/admin/news");
  revalidatePath(`/news/${news.slug}`);
  revalidatePath("/");
  revalidatePath("/sports");
  revalidatePath("/latest");
  const category = previous.category
    ? await Category.findById(previous.category).select("slug").lean().exec()
    : null;
  if (category) revalidatePath(`/category/${category.slug}`);
}

export async function toggleNewsFlag(id: string, flag: "isFeatured" | "isBreaking" | "isTrending") {
  await requirePermission(flag === "isBreaking" ? "news.publish" : "news.edit");
  await connectToDatabase();
  const news = await News.findOne({ _id: id, deletedAt: null }).exec();
  if (!news) throw new Error("News not found.");
  news[flag] = !news[flag];
  await news.save();
  if (flag === "isBreaking" && news.isBreaking) {
    await notifyBreakingNews(news);
  }
  revalidatePath("/admin");
  revalidatePath("/admin/news");
  revalidatePath("/");
}

export async function setHomepageLead(id: string, formData: FormData) {
  void formData;
  const { dbUser } = await requirePermission("news.edit");
  await connectToDatabase();
  const selected = await News.findOne({
    _id: id,
    status: "published",
    deletedAt: null,
    publishedAt: { $lte: new Date() },
  }).exec();
  if (!selected) throw new Error("Choose a published story for the homepage lead.");

  await News.updateMany(
    { isFeatured: true, _id: { $ne: selected._id } },
    { $set: { isFeatured: false } },
  ).exec();
  selected.isFeatured = true;
  await selected.save();
  await logAction(dbUser._id, "news.homepage-lead", selected._id, `Set "${selected.title}" as the homepage lead.`);
  revalidatePath("/");
  revalidatePath("/admin/news");
}

export async function archiveNews(id: string) {
  const { dbUser } = await requirePermission("news.delete");
  await connectToDatabase();
  const news = await News.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: { deletedAt: new Date(), status: "archived" } },
    { returnDocument: "after" },
  ).exec();
  if (!news) throw new Error("News not found.");
  await logAction(dbUser._id, "news.archive", news._id, `Archived news "${news.title}".`);
  revalidatePath("/admin");
  revalidatePath("/admin/news");
  revalidatePath("/");
  revalidatePath("/sports");
  revalidatePath("/latest");
  revalidatePath(`/news/${news.slug}`);
  const category = await Category.findById(news.category).select("slug").lean().exec();
  if (category) revalidatePath(`/category/${category.slug}`);
  redirect("/admin/news");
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
