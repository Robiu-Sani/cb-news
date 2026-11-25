import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";
import type { ExternalNewsProviderKey } from "@/models/external-news-article";

export interface ExternalNewsProviderFields {
  key: ExternalNewsProviderKey;
  enabled: boolean;
  dailyQuota: number | null;
  cacheTtlDays: number;
  nextPage: string | null;
  hasMore: boolean;
  seenCursors: string[];
  quotaDay: string;
  requestsToday: number;
  creditsUsedToday: number;
  lastFetchedAt?: Date;
  lastAttemptAt?: Date;
  lastError?: string;
  lockToken?: string;
  lockedUntil?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const externalNewsProviderSchema =
  new Schema<ExternalNewsProviderFields>(
    {
      key: {
        type: String,
        enum: ["newsdata", "google-news"],
        required: true,
      },
      enabled: { type: Boolean, required: true, default: true },
      dailyQuota: { type: Number, min: 1, max: 200, default: null },
      cacheTtlDays: { type: Number, min: 3, max: 7, required: true, default: 5 },
      nextPage: { type: String, default: null },
      hasMore: { type: Boolean, required: true, default: true },
      seenCursors: { type: [String], default: [] },
      quotaDay: { type: String, required: true, default: "" },
      requestsToday: { type: Number, min: 0, required: true, default: 0 },
      creditsUsedToday: { type: Number, min: 0, required: true, default: 0 },
      lastFetchedAt: { type: Date },
      lastAttemptAt: { type: Date },
      lastError: { type: String, maxlength: 1000 },
      lockToken: { type: String, select: false },
      lockedUntil: { type: Date },
    },
    { timestamps: true },
  );

externalNewsProviderSchema.index({ key: 1 }, { unique: true });

export const ExternalNewsProvider = defineModel<ExternalNewsProviderFields>(
  "ExternalNewsProvider",
  externalNewsProviderSchema,
);
