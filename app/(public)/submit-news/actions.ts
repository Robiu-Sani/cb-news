"use server";

import { redirect } from "next/navigation";
import { Types } from "mongoose";
import { z } from "zod";

import { connectToDatabase } from "@/lib/mongodb";
import { getServerEnv } from "@/lib/env";
import { sanitizeUserSubmittedHtml } from "@/lib/sanitize-html";
import {
  consumeSubmissionRateLimit,
  getClientAddress,
} from "@/lib/submissions/rate-limit";
import { notifySubmissionRoles } from "@/lib/submissions/notifications";
import { headers } from "next/headers";
import { ActivityLog } from "@/models/activity-log";
import { Category } from "@/models/category";
import { UserSubmission } from "@/models/user-submission";

const optionalText = (maximumLength: number) =>
  z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    z.string().trim().max(maximumLength).optional(),
  );

const optionalHttpUrl = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z
    .url()
    .refine((value) => ["http:", "https:"].includes(new URL(value).protocol))
    .optional(),
);

const submissionSchema = z.object({
  title: z.string().trim().min(5).max(220),
  description: z.string().trim().min(20).max(600),
  content: z.string().trim().min(50).max(50000),
  submitterName: z.string().trim().min(2).max(120),
  submitterEmail: z.email().max(254).trim().toLowerCase(),
  submitterPhone: optionalText(40),
  category: z.string().refine(Types.ObjectId.isValid),
  subCategory: z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    z.string().refine(Types.ObjectId.isValid).optional(),
  ),
  location: optionalText(160),
  featuredImage: optionalHttpUrl,
  supportingImages: z.array(optionalHttpUrl).max(4).optional(),
  originalUrl: optionalHttpUrl,
  additionalInfo: optionalText(10000),
  honeypot: z.string().max(0),
});

export async function submitUserNews(formData: FormData) {
  const parsed = submissionSchema.parse({
    title: formData.get("title"),
    description: formData.get("description"),
    content: formData.get("content"),
    submitterName: formData.get("submitterName"),
    submitterEmail: formData.get("submitterEmail"),
    submitterPhone: formData.get("submitterPhone"),
    category: formData.get("category"),
    subCategory: formData.get("subCategory"),
    location: formData.get("location"),
    featuredImage: formData.get("featuredImage"),
    supportingImages: formData.getAll("supportingImages"),
    originalUrl: formData.get("originalUrl"),
    additionalInfo: formData.get("additionalInfo"),
    honeypot: formData.get("_website") ?? "",
  });
  const { honeypot, ...input } = parsed;
  if (honeypot) throw new Error("Invalid submission.");
  const uploadedImages = [
    input.featuredImage,
    ...(input.supportingImages ?? []),
  ].filter((url): url is string => Boolean(url));
  if (uploadedImages.length) {
    const cloudName = getServerEnv().CLOUDINARY_CLOUD_NAME;
    if (!cloudName) throw new Error("Image uploads are not configured.");
    for (const imageUrl of uploadedImages) {
      const url = new URL(imageUrl);
      if (
        url.protocol !== "https:" ||
        url.hostname !== "res.cloudinary.com" ||
        !url.pathname.startsWith(`/${cloudName}/image/upload/`)
      ) {
        throw new Error("Submission images must be uploaded through this site's Cloudinary account.");
      }
    }
  }
  await connectToDatabase();

  const category = await Category.findOne({
    _id: input.category,
    isActive: true,
    isVisible: true,
    deletedAt: null,
  }).exec();
  if (!category) throw new Error("Please choose an active news category.");
  if (input.subCategory) {
    const subCategory = await Category.findOne({
      _id: input.subCategory,
      parentCategory: category._id,
      isActive: true,
      isVisible: true,
      deletedAt: null,
    }).exec();
    if (!subCategory) throw new Error("The selected subcategory is invalid.");
  }

  const requestHeaders = await headers();
  const address = getClientAddress(requestHeaders);
  await consumeSubmissionRateLimit({
    scope: "submission-ip",
    value: address,
    maximum: 5,
    windowMs: 60 * 60 * 1000,
  });
  await consumeSubmissionRateLimit({
    scope: "submission-email",
    value: input.submitterEmail,
    maximum: 3,
    windowMs: 24 * 60 * 60 * 1000,
  });

  const submission = await UserSubmission.create({
    ...input,
    content: sanitizeUserSubmittedHtml(input.content),
    supportingImages: input.supportingImages?.filter(
      (url): url is string => Boolean(url),
    ),
    status: "pending",
    moderationHistory: [
      {
        status: "pending",
        note: "Submitted by reporter.",
        createdAt: new Date(),
      },
    ],
  });
  await ActivityLog.create({
    action: "submission.create",
    entityType: "UserSubmission",
    entityId: submission._id,
    summary: `Received public news submission "${submission.title}".`,
  });
  await notifySubmissionRoles(
    ["moderator", "admin", "super-admin"],
    submission._id,
    "New user-submitted news",
    `"${submission.title}" is waiting for moderation.`,
  );
  redirect("/submit-news?submitted=1");
}
