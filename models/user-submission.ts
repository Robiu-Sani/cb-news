import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export type UserSubmissionStatus =
  | "pending"
  | "reviewing"
  | "needs-correction"
  | "approved"
  | "accepted"
  | "rejected"
  | "published";

export interface SubmissionModerationEntry {
  status: UserSubmissionStatus;
  actor?: Types.ObjectId;
  note?: string;
  createdAt: Date;
}

export interface UserSubmissionFields {
  title: string;
  titleBn?: string;
  description: string;
  content: string;
  submitterName: string;
  submitterEmail: string;
  submitterPhone?: string;
  submitter?: Types.ObjectId;
  category: Types.ObjectId;
  subCategory?: Types.ObjectId;
  location?: string;
  featuredImage?: string;
  supportingImages: string[];
  originalUrl?: string;
  additionalInfo?: string;
  status: UserSubmissionStatus;
  reviewer?: Types.ObjectId;
  reviewerNotes?: string;
  correctionTokenHash?: string;
  correctionTokenExpiresAt?: Date;
  moderationHistory: SubmissionModerationEntry[];
  createdNews?: Types.ObjectId;
  reviewedAt?: Date;
  deletedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const moderationEntrySchema = new Schema<SubmissionModerationEntry>(
  {
    status: {
      type: String,
      enum: [
        "pending",
        "reviewing",
        "needs-correction",
        "approved",
        "accepted",
        "rejected",
        "published",
      ],
      required: true,
    },
    actor: { type: Schema.Types.ObjectId, ref: "User" },
    note: { type: String, trim: true, maxlength: 3000 },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const userSubmissionSchema = new Schema<UserSubmissionFields>(
  {
    title: { type: String, required: true, trim: true, maxlength: 220 },
    titleBn: { type: String, trim: true, maxlength: 240 },
    description: { type: String, required: true, trim: true, maxlength: 600 },
    content: { type: String, required: true, trim: true, maxlength: 50000 },
    submitterName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    submitterEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    submitter: { type: Schema.Types.ObjectId, ref: "User" },
    submitterPhone: { type: String, trim: true, maxlength: 40 },
    category: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    subCategory: { type: Schema.Types.ObjectId, ref: "Category" },
    location: { type: String, trim: true, maxlength: 160 },
    featuredImage: { type: String, trim: true },
    supportingImages: { type: [String], default: [] },
    originalUrl: { type: String, trim: true, maxlength: 2048 },
    additionalInfo: { type: String, trim: true, maxlength: 10000 },
    status: {
      type: String,
      enum: [
        "pending",
        "reviewing",
        "needs-correction",
        "approved",
        "accepted",
        "rejected",
        "published",
      ],
      default: "pending",
      required: true,
    },
    reviewer: { type: Schema.Types.ObjectId, ref: "User" },
    reviewerNotes: { type: String, trim: true, maxlength: 3000 },
    correctionTokenHash: { type: String, select: false },
    correctionTokenExpiresAt: { type: Date },
    moderationHistory: { type: [moderationEntrySchema], default: [] },
    createdNews: { type: Schema.Types.ObjectId, ref: "News" },
    reviewedAt: { type: Date },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);

userSubmissionSchema.index({ status: 1, createdAt: -1 });
userSubmissionSchema.index({ submitterEmail: 1, createdAt: -1 });
userSubmissionSchema.index({ category: 1, status: 1, createdAt: -1 });
userSubmissionSchema.index({ createdNews: 1 }, { sparse: true });
userSubmissionSchema.index({ correctionTokenHash: 1 }, { sparse: true });

export const UserSubmission = defineModel<UserSubmissionFields>(
  "UserSubmission",
  userSubmissionSchema,
);
