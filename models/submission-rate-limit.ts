import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";

export interface SubmissionRateLimitFields {
  key: string;
  windowStartedAt: Date;
  count: number;
  expiresAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const submissionRateLimitSchema = new Schema<SubmissionRateLimitFields>(
  {
    key: { type: String, required: true, trim: true, maxlength: 128 },
    windowStartedAt: { type: Date, required: true },
    count: { type: Number, min: 0, required: true, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

submissionRateLimitSchema.index({ key: 1 }, { unique: true });
submissionRateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const SubmissionRateLimit = defineModel<SubmissionRateLimitFields>(
  "SubmissionRateLimit",
  submissionRateLimitSchema,
);
