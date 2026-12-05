"use server";

import { Types } from "mongoose";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requirePermission } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import {
  contactReplyInputSchema,
  footerSettingsInputSchema,
  pageContentInputSchema,
  primaryMenuInputSchema,
  websiteSettingsInputSchema,
} from "@/lib/cms/validation";
import { sanitizeArticleHtml } from "@/lib/sanitize-html";
import { sendPushNotification } from "@/lib/push-notifications";
import { ContactMessage } from "@/models/contact-message";
import { FooterSettings } from "@/models/footer-settings";
import { Menu } from "@/models/menu";
import { PageContent } from "@/models/page-content";
import { WebsiteSettings } from "@/models/website-settings";

function readJson(formData: FormData, key: string): unknown {
  const raw = String(formData.get(key) ?? "").trim();
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`${key} must contain valid JSON.`);
  }
}

export async function saveWebsiteSettings(formData: FormData) {
  const { dbUser } = await requirePermission("settings.manage");
  const input = websiteSettingsInputSchema.parse({
    siteName: formData.get("siteName"),
    siteNameBn: formData.get("siteNameBn"),
    shortName: formData.get("shortName"),
    description: formData.get("description"),
    descriptionBn: formData.get("descriptionBn"),
    tagline: formData.get("tagline"),
    taglineBn: formData.get("taglineBn"),
    logoUrl: formData.get("logoUrl"),
    faviconUrl: formData.get("faviconUrl"),
    contactAddress: formData.get("contactAddress"),
    contactPhone: formData.get("contactPhone"),
    contactEmail: formData.get("contactEmail"),
    officeHours: formData.get("officeHours"),
    mapUrl: formData.get("mapUrl"),
    defaultLanguage: formData.get("defaultLanguage"),
    defaultTheme: formData.get("defaultTheme"),
    themeColor: formData.get("themeColor"),
    backgroundColor: formData.get("backgroundColor"),
    socialLinks: {
      facebook: formData.get("facebook"),
      youtube: formData.get("youtube"),
      instagram: formData.get("instagram"),
      x: formData.get("x"),
      linkedin: formData.get("linkedin"),
      tiktok: formData.get("tiktok"),
    },
    seoDefaults: {
      title: formData.get("seoTitle"),
      description: formData.get("seoDescription"),
      keywords: String(formData.get("seoKeywords") ?? "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
      ogImage: formData.get("seoOgImage"),
    },
  });

  await connectToDatabase();
  await WebsiteSettings.findOneAndUpdate(
    { key: "global" },
    {
      $set: { ...input, updatedBy: dbUser._id },
      $setOnInsert: { key: "global" },
    },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  ).exec();
  revalidateSiteSettings();
}

export async function saveFooterSettings(formData: FormData) {
  const { dbUser } = await requirePermission("settings.manage");
  const input = footerSettingsInputSchema.parse({
    logoUrl: formData.get("logoUrl"),
    description: formData.get("description"),
    descriptionBn: formData.get("descriptionBn"),
    address: formData.get("address"),
    phone: formData.get("phone"),
    email: formData.get("email"),
    socialLinks: {
      facebook: formData.get("facebook"),
      youtube: formData.get("youtube"),
      instagram: formData.get("instagram"),
      x: formData.get("x"),
      linkedin: formData.get("linkedin"),
      tiktok: formData.get("tiktok"),
      whatsapp: formData.get("whatsapp"),
      telegram: formData.get("telegram"),
      pinterest: formData.get("pinterest"),
      snapchat: formData.get("snapchat"),
      threads: formData.get("threads"),
      reddit: formData.get("reddit"),
      discord: formData.get("discord"),
      twitch: formData.get("twitch"),
      github: formData.get("github"),
      bluesky: formData.get("bluesky"),
      mastodon: formData.get("mastodon"),
      medium: formData.get("medium"),
    },
    copyrightText: formData.get("copyrightText"),
    copyrightTextBn: formData.get("copyrightTextBn"),
    developerCredit: formData.get("developerCredit"),
    developerCreditBn: formData.get("developerCreditBn"),
    importantPages: readJson(formData, "importantPages"),
    columns: readJson(formData, "columns"),
    newsletterEnabled: formData.get("newsletterEnabled") === "on",
    newsletterTitle: formData.get("newsletterTitle"),
    newsletterDescription: formData.get("newsletterDescription"),
    calloutTitle: formData.get("calloutTitle"),
    calloutTitleBn: formData.get("calloutTitleBn"),
    calloutDescription: formData.get("calloutDescription"),
    calloutDescriptionBn: formData.get("calloutDescriptionBn"),
  });
  await connectToDatabase();
  await FooterSettings.findOneAndUpdate(
    { key: "global" },
    {
      $set: { ...input, updatedBy: dbUser._id },
      $setOnInsert: { key: "global" },
    },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  ).exec();
  revalidateSiteSettings();
}

export async function savePrimaryMenu(formData: FormData) {
  const { dbUser } = await requirePermission("settings.manage");
  const input = primaryMenuInputSchema.parse({
    title: formData.get("title"),
    isActive: formData.get("isActive") === "on",
    items: readJson(formData, "items"),
  });
  await connectToDatabase();
  await Menu.findOneAndUpdate(
    { key: "primary" },
    {
      $set: { ...input, updatedBy: dbUser._id },
      $setOnInsert: { key: "primary" },
    },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  ).exec();
  revalidateSiteSettings();
}

export async function savePageContent(formData: FormData) {
  const { dbUser } = await requirePermission("page.manage");
  const input = pageContentInputSchema.parse({
    id: String(formData.get("id") ?? "") || undefined,
    slug: formData.get("slug"),
    titleBn: formData.get("titleBn"),
    titleEn: formData.get("titleEn"),
    content: sanitizeArticleHtml(String(formData.get("content") ?? "")),
    featuredImage: formData.get("featuredImage"),
    gallery: String(formData.get("gallery") ?? "")
      .split("\n")
      .map((value) => value.trim())
      .filter(Boolean),
    status: formData.get("status"),
    seo: {
      title: formData.get("seoTitle"),
      description: formData.get("seoDescription"),
      keywords: String(formData.get("seoKeywords") ?? "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
      canonicalUrl: formData.get("seoCanonicalUrl"),
      ogImage: formData.get("seoOgImage"),
    },
  });
  await connectToDatabase();

  if (input.id && !Types.ObjectId.isValid(input.id)) {
    throw new Error("Invalid page ID.");
  }
  const existing = input.id
    ? await PageContent.findOne({ _id: input.id, deletedAt: null }).exec()
    : null;
  if (input.id && !existing) throw new Error("Page not found.");
  const archived = !existing
    ? await PageContent.findOne({ slug: input.slug, deletedAt: { $ne: null } }).exec()
    : null;

  const pageFields = {
    slug: input.slug,
    title: input.titleEn || input.titleBn || "Untitled page",
    titleEn: input.titleEn,
    titleBn: input.titleBn,
    content: input.content,
    featuredImage: input.featuredImage,
    gallery: input.gallery,
    status: input.status,
    seo: input.seo,
    publishedAt:
      input.status === "published"
        ? existing?.publishedAt ?? new Date()
        : undefined,
  };
  if (existing) {
    Object.assign(existing, pageFields);
    await existing.save();
  } else if (archived) {
    Object.assign(archived, pageFields, { deletedAt: undefined, author: dbUser._id });
    await archived.save();
  } else {
    await PageContent.create({
      ...pageFields,
      author: dbUser._id,
      isSystem: false,
    });
  }
  revalidatePagePaths(input.slug);
}

export async function archivePageContent(formData: FormData) {
  await requirePermission("page.manage");
  const id = String(formData.get("id") ?? "");
  if (!Types.ObjectId.isValid(id)) throw new Error("Invalid page ID.");
  await connectToDatabase();
  const page = await PageContent.findOneAndUpdate(
    { _id: id, isSystem: false, deletedAt: null },
    { $set: { deletedAt: new Date(), status: "draft" } },
    { returnDocument: "after" },
  ).exec();
  if (!page) throw new Error("Page not found or built-in pages cannot be removed.");
  revalidatePagePaths(page.slug);
}

export async function updateContactMessageStatus(formData: FormData) {
  await requirePermission("settings.manage");
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!Types.ObjectId.isValid(id)) throw new Error("Invalid message ID.");
  if (!["unread", "read", "archived"].includes(status)) {
    throw new Error("Invalid contact message status.");
  }
  await connectToDatabase();
  const message = await ContactMessage.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: { status } },
    { returnDocument: "after" },
  ).exec();
  if (!message) throw new Error("Contact message not found.");
  revalidatePath("/admin/contact-messages");
}

export async function recordContactReply(formData: FormData) {
  const { dbUser } = await requirePermission("settings.manage");
  const { id, body } = contactReplyInputSchema.parse({
    id: formData.get("id"),
    body: formData.get("body"),
  });
  await connectToDatabase();
  const message = await ContactMessage.findOneAndUpdate(
    { _id: id, deletedAt: null },
    {
      $push: {
        replies: {
          body,
          repliedBy: dbUser._id,
          repliedAt: new Date(),
        },
      },
      $set: { status: "replied", repliedAt: new Date() },
    },
    { returnDocument: "after", runValidators: true },
  ).exec();
  if (!message) throw new Error("Contact message not found.");
  revalidatePath("/admin/contact-messages");
}

export async function sendPublicAnnouncement(formData: FormData) {
  await requirePermission("settings.manage");
  const input = z
    .object({
      title: z.string().trim().min(1).max(120),
      body: z.string().trim().min(1).max(240),
      href: z
        .string()
        .trim()
        .refine((value) => value.startsWith("/") && !value.startsWith("//"))
        .optional(),
    })
    .parse({
      title: formData.get("title"),
      body: formData.get("body"),
      href: String(formData.get("href") ?? "") || undefined,
    });
  await sendPushNotification("announcements", input);
}

function revalidatePagePaths(slug: string) {
  revalidatePath("/");
  revalidatePath("/sitemap.xml");
  revalidatePath(`/${slug}`);
  revalidatePath("/admin/pages");
}

function revalidateSiteSettings() {
  revalidatePath("/");
  revalidatePath("/admin/settings");
  revalidatePath("/sitemap.xml");
  revalidatePath("/robots.txt");
  revalidatePath("/manifest.webmanifest");
}
