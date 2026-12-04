import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";

export interface YouTubeSyncStateFields {
  key: "youtube";
  enabled: boolean;
  syncIntervalMinutes: number;
  featuredChannelId?: string;
  apiKey?: string;
  apiRequestsToday: number;
  quotaDay: string;
  lastAttemptAt?: Date;
  lastSyncedAt?: Date;
  lastError?: string;
  lockToken?: string;
  lockedUntil?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const youtubeSyncStateSchema = new Schema<YouTubeSyncStateFields>(
  {
    key: { type: String, enum: ["youtube"], required: true },
    enabled: { type: Boolean, default: true, required: true },
    syncIntervalMinutes: {
      type: Number,
      min: 15,
      max: 1440,
      default: 60,
      required: true,
    },
    featuredChannelId: { type: String, trim: true, maxlength: 32 },
    apiKey: { type: String, trim: true, maxlength: 256, select: false },
    apiRequestsToday: { type: Number, min: 0, default: 0, required: true },
    quotaDay: { type: String, default: "", required: true },
    lastAttemptAt: { type: Date },
    lastSyncedAt: { type: Date },
    lastError: { type: String, trim: true, maxlength: 1000 },
    lockToken: { type: String, select: false },
    lockedUntil: { type: Date },
  },
  { timestamps: true },
);

youtubeSyncStateSchema.index({ key: 1 }, { unique: true });

export const YouTubeSyncState = defineModel<YouTubeSyncStateFields>(
  "YouTubeSyncState",
  youtubeSyncStateSchema,
);
