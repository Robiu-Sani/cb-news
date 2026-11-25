import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export type UserSubmissionStatus =
  | "pending"
  | "reviewing"
  | "accepted"
  | "rejected";

export interface UserSubmissionFields {
  title: string;
  titleBn?: string;
  description: string;
  content: string;
  submitterName: string;
  submitterEmail: string;
  submitter?: Types.ObjectId;
  status: UserSubmissionStatus;
  reviewer?: Types.ObjectId;
  reviewerNotes?: string;
  createdNews?: Types.ObjectId;
  reviewedAt?: Date;
  deletedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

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
    },
    submitter: { type: Schema.Types.ObjectId, ref: "User" },
    status: {
      type: String,
      enum: ["pending", "reviewing", "accepted", "rejected"],
      default: "pending",
      required: true,
    },
    reviewer: { type: Schema.Types.ObjectId, ref: "User" },
    reviewerNotes: { type: String, trim: true, maxlength: 3000 },
    createdNews: { type: Schema.Types.ObjectId, ref: "News" },
    reviewedAt: { type: Date },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);

userSubmissionSchema.index({ status: 1, createdAt: -1 });
userSubmissionSchema.index({ submitterEmail: 1, createdAt: -1 });

export const UserSubmission = defineModel<UserSubmissionFields>(
  "UserSubmission",
  userSubmissionSchema,
);
