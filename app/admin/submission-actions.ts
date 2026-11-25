"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { Types } from "mongoose";
import { z } from "zod";

import { requireAuth, requirePermission } from "@/lib/clerk";
import { connectToDatabase } from "@/lib/mongodb";
import { sanitizeUserSubmittedHtml } from "@/lib/sanitize-html";
import { hasPermission, type UserRole } from "@/lib/permissions";
import { notifySubmissionRoles } from "@/lib/submissions/notifications";
import {
  createCorrectionToken,
  hashCorrectionToken,
} from "@/lib/submissions/correction-token";
import {
  consumeSubmissionRateLimit,
  getClientAddress,
} from "@/lib/submissions/rate-limit";
import {
  canPublishSubmission,
  canTransitionSubmission,
} from "@/lib/submissions/workflow";
import { ActivityLog } from "@/models/activity-log";
import { Category } from "@/models/category";
import { News } from "@/models/news";
import { SubmissionWorkflowSettings } from "@/models/submission-workflow-settings";
import { UserSubmission, type UserSubmissionStatus } from "@/models/user-submission";

const objectIdSchema = z.string().refine(Types.ObjectId.isValid);
const noteSchema = z.preprocess(
  (value) => (value === null || value === "" ? undefined : value),
  z.string().trim().max(3000).optional(),
);

async function transitionSubmission(
  id: string,
  nextStatus: UserSubmissionStatus,
  noteValue: unknown,
): Promise<string | undefined> {
  const { dbUser } = await requirePermission("news.approve");
  const submissionId = new Types.ObjectId(objectIdSchema.parse(id));
  const note = noteSchema.parse(noteValue);
  if (["rejected", "needs-correction"].includes(nextStatus) && !note) {
    throw new Error("A reason is required for rejection or correction requests.");
  }
  if (
    !["moderator", "admin", "super-admin"].includes(dbUser.role) &&
    nextStatus !== "reviewing"
  ) {
    throw new Error("Only a moderator can approve, reject, or request corrections.");
  }

  await connectToDatabase();
  const submission = await UserSubmission.findOne({
    _id: submissionId,
    deletedAt: null,
  }).exec();
  if (!submission) throw new Error("Submission not found.");

  if (!canTransitionSubmission(submission.status, nextStatus)) {
    throw new Error(`Cannot change a ${submission.status} submission to ${nextStatus}.`);
  }

  const settings = await SubmissionWorkflowSettings.findOne({
    key: "user-submissions",
  })
    .lean()
    .exec();
  if (nextStatus === "approved" && settings?.requireModeratorApproval) {
    if (!["moderator", "admin", "super-admin"].includes(dbUser.role)) {
      throw new Error("A moderator must approve this submission first.");
    }
  }

  const correctionToken =
    nextStatus === "needs-correction" ? createCorrectionToken() : undefined;
  const correctionUrl = correctionToken
    ? `/submit-news/correct?token=${correctionToken}`
    : undefined;
  const updated = await UserSubmission.findOneAndUpdate(
    { _id: submissionId, status: submission.status },
    {
      $set: {
        status: nextStatus,
        reviewer: dbUser._id,
        reviewerNotes: note,
        reviewedAt: new Date(),
        ...(correctionToken
          ? {
              correctionTokenHash: hashCorrectionToken(correctionToken),
              correctionTokenExpiresAt: new Date(
                Date.now() + 14 * 24 * 60 * 60 * 1000,
              ),
            }
          : {}),
      },
      $push: {
        moderationHistory: {
          status: nextStatus,
          actor: dbUser._id,
          note,
          createdAt: new Date(),
        },
      },
      ...(correctionToken
        ? {}
        : { $unset: { correctionTokenHash: 1, correctionTokenExpiresAt: 1 } }),
    },
    { new: true, runValidators: true },
  ).exec();
  if (!updated) throw new Error("Submission changed while it was being reviewed. Reload and retry.");

  await ActivityLog.create({
    actor: dbUser._id,
    action: `submission.${nextStatus}`,
    entityType: "UserSubmission",
    entityId: submissionId,
    summary: `Submission ${submissionId.toString()} moved to ${nextStatus}.`,
  });
  if (nextStatus === "approved") {
    await notifySubmissionRoles(
      ["editor", "admin", "super-admin"],
      submissionId,
      "Submission approved for editing",
      `"${submission.title}" is ready for editorial review.`,
    );
  }
  if (correctionToken && correctionUrl) {
    await notifySubmissionRoles(
      ["moderator", "admin", "super-admin"],
      submissionId,
      "Correction requested",
      `"${submission.title}" — send this secure correction link to ${submission.submitterEmail}: ${correctionUrl}`,
      correctionUrl,
    );
  }
  revalidateSubmissionPages();
  return correctionToken;
}

export async function startSubmissionReview(id: string, formData: FormData) {
  const { dbUser } = await requirePermission("news.approve");
  if (!["moderator", "admin", "super-admin"].includes(dbUser.role)) {
    throw new Error("Only moderators may begin a review.");
  }
  await transitionSubmission(id, "reviewing", formData.get("note"));
}

export async function approveSubmission(id: string, formData: FormData) {
  await transitionSubmission(id, "approved", formData.get("note"));
}

export async function rejectSubmission(id: string, formData: FormData) {
  await transitionSubmission(id, "rejected", formData.get("note"));
}

export async function requestSubmissionCorrection(id: string, formData: FormData) {
  await transitionSubmission(id, "needs-correction", formData.get("note"));
}

export async function updateApprovedSubmission(id: string, formData: FormData) {
  const { dbUser } = await requirePermission("news.edit");
  if (!["editor", "admin", "super-admin"].includes(dbUser.role)) {
    throw new Error("Only an editor may edit an approved submission.");
  }
  const submissionId = new Types.ObjectId(objectIdSchema.parse(id));
  const input = z
    .object({
      title: z.string().trim().min(5).max(220),
      description: z.string().trim().min(20).max(600),
      content: z.string().trim().min(50).max(50000),
      category: z.string().refine(Types.ObjectId.isValid),
    })
    .parse({
      title: formData.get("title"),
      description: formData.get("description"),
      content: formData.get("content"),
      category: formData.get("category"),
    });
  await connectToDatabase();
  const category = await Category.findOne({
    _id: input.category,
    isActive: true,
    isVisible: true,
    deletedAt: null,
  }).exec();
  if (!category) throw new Error("Choose a currently active category.");
  const updated = await UserSubmission.findOneAndUpdate(
    { _id: submissionId, status: { $in: ["approved", "accepted"] }, deletedAt: null },
    {
      $set: {
        ...input,
        category: category._id,
        content: sanitizeUserSubmittedHtml(input.content),
        reviewer: dbUser._id,
      },
      $push: {
        moderationHistory: {
          status: "approved",
          actor: dbUser._id,
          note: "Edited by editor.",
          createdAt: new Date(),
        },
      },
    },
    { new: true, runValidators: true },
  ).exec();
  if (!updated) throw new Error("Only an approved, unpublished submission can be edited.");
  await ActivityLog.create({
    actor: dbUser._id,
    action: "submission.edit",
    entityType: "UserSubmission",
    entityId: submissionId,
    summary: `Edited approved submission "${updated.title}".`,
  });
  revalidateSubmissionPages();
}

export async function publishSubmission(id: string, formData: FormData) {
  const { dbUser } = await requireAuth();
  const submissionId = new Types.ObjectId(objectIdSchema.parse(id));
  const note = noteSchema.parse(formData.get("note"));
  await connectToDatabase();
  const settings = await SubmissionWorkflowSettings.findOne({
    key: "user-submissions",
  })
    .lean()
    .exec();
  const publicationPermission =
    settings?.requireEditorApproval === false ? "news.approve" : "news.publish";
  if (!hasPermission(dbUser.role as UserRole, publicationPermission)) {
    throw new Error("You do not have permission to publish this submission.");
  }

  const submission = await UserSubmission.findOne({
    _id: submissionId,
    deletedAt: null,
  })
    .lean()
    .exec();
  if (!submission) throw new Error("Submission not found.");
  if (
    !canPublishSubmission(
      submission.status,
      settings?.requireModeratorApproval ?? true,
    )
  ) {
    throw new Error("This submission has not completed the required review stages.");
  }
  if (submission.createdNews) throw new Error("This submission has already been published.");
  if (!submission.category) {
    throw new Error("Assign this legacy submission to a category before publishing.");
  }

  const slug = `reader-submission-${submission._id.toString()}`;
  const news = await News.create({
    title: submission.title,
    titleBn: submission.titleBn,
    slug,
    description: submission.description,
    content: sanitizeUserSubmittedHtml(submission.content),
    featuredImage: submission.featuredImage,
    gallery: submission.supportingImages,
    author: dbUser._id,
    category: submission.category,
    subCategory: submission.subCategory,
    tags: [],
    sourceType: "original",
    originalUrl: submission.originalUrl,
    submission: submission._id,
    status: "published",
    isFeatured: false,
    isBreaking: false,
    isTrending: false,
    isVerified: false,
    language: "bn",
    publishedAt: new Date(),
    views: 0,
  });

  const updated = await UserSubmission.findOneAndUpdate(
    {
      _id: submissionId,
      status: submission.status,
      createdNews: { $exists: false },
    },
    {
      $set: { status: "published", reviewer: dbUser._id, createdNews: news._id },
      $push: {
        moderationHistory: {
          status: "published",
          actor: dbUser._id,
          note,
          createdAt: new Date(),
        },
      },
    },
    { new: true, runValidators: true },
  ).exec();
  if (!updated) {
    await News.updateOne(
      { _id: news._id },
      { $set: { status: "archived", deletedAt: new Date() } },
    ).exec();
    throw new Error("Submission changed while publishing. Reload and retry.");
  }

  await ActivityLog.create({
    actor: dbUser._id,
    action: "submission.published",
    entityType: "UserSubmission",
    entityId: submissionId,
    summary: `Published submission "${submission.title}".`,
  });
  revalidatePath(`/news/${news.slug}`);
  revalidateSubmissionPages();
}

export async function updateSubmissionWorkflowSettings(formData: FormData) {
  const { dbUser } = await requirePermission("settings.manage");
  if (dbUser.role !== "super-admin") {
    throw new Error("Only a super-admin can change submission workflow requirements.");
  }
  const input = z
    .object({
      requireModeratorApproval: z.boolean(),
      requireEditorApproval: z.boolean(),
    })
    .parse({
      requireModeratorApproval: formData.get("requireModeratorApproval") === "on",
      requireEditorApproval: formData.get("requireEditorApproval") === "on",
    });
  await connectToDatabase();
  await SubmissionWorkflowSettings.findOneAndUpdate(
    { key: "user-submissions" },
    { $set: { ...input, updatedBy: dbUser._id }, $setOnInsert: { key: "user-submissions" } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  ).exec();
  revalidateSubmissionPages();
}

export async function resubmitCorrectedNews(formData: FormData) {
  const token = z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .parse(formData.get("token"));
  const input = z
    .object({
      title: z.string().trim().min(5).max(220),
      description: z.string().trim().min(20).max(600),
      content: z.string().trim().min(50).max(50000),
    })
    .parse({
      title: formData.get("title"),
      description: formData.get("description"),
      content: formData.get("content"),
    });
  await connectToDatabase();
  const requestHeaders = await headers();
  const address = getClientAddress(requestHeaders);
  await consumeSubmissionRateLimit({
    scope: "submission-correction-ip",
    value: address,
    maximum: 5,
    windowMs: 60 * 60 * 1000,
  });
  const tokenHash = hashCorrectionToken(token);
  await consumeSubmissionRateLimit({
    scope: "submission-correction-token",
    value: tokenHash,
    maximum: 5,
    windowMs: 60 * 60 * 1000,
  });

  const now = new Date();
  const submission = await UserSubmission.findOneAndUpdate(
    {
      status: "needs-correction",
      correctionTokenHash: tokenHash,
      correctionTokenExpiresAt: { $gt: now },
      deletedAt: null,
    },
    {
      $set: {
        ...input,
        content: sanitizeUserSubmittedHtml(input.content),
        status: "pending",
        reviewerNotes: "",
      },
      $unset: {
        correctionTokenHash: 1,
        correctionTokenExpiresAt: 1,
      },
      $push: {
        moderationHistory: {
          status: "pending",
          note: "Reporter submitted requested corrections.",
          createdAt: now,
        },
      },
    },
    { new: true, runValidators: true },
  ).exec();
  if (!submission) {
    throw new Error("This correction link is invalid, expired, or already used.");
  }
  await ActivityLog.create({
    action: "submission.correction",
    entityType: "UserSubmission",
    entityId: submission._id,
    summary: `Reporter resubmitted corrected news "${submission.title}".`,
  });
  await notifySubmissionRoles(
    ["moderator", "admin", "super-admin"],
    submission._id,
    "Corrected submission received",
    `"${submission.title}" has been updated and is ready for another review.`,
  );
  revalidateSubmissionPages();
  redirect("/submit-news?corrected=1");
}

function revalidateSubmissionPages() {
  revalidatePath("/admin/submissions");
  revalidatePath("/admin");
  revalidatePath("/");
}
