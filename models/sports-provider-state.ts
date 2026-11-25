import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";

export interface SportsProviderStateFields {
  key: "thesportsdb";
  enabled: boolean;
  syncIntervalMinutes: number;
  requestsToday: number;
  quotaDay: string;
  requestsInWindow: number;
  requestWindowStartedAt?: Date;
  lastAttemptAt?: Date;
  lastFetchedAt?: Date;
  lastError?: string;
  lockToken?: string;
  lockedUntil?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const sportsProviderStateSchema =
  new Schema<SportsProviderStateFields>(
    {
      key: { type: String, enum: ["thesportsdb"], required: true },
      enabled: { type: Boolean, required: true, default: true },
      syncIntervalMinutes: {
        type: Number,
        min: 15,
        max: 240,
        required: true,
        default: 15,
      },
      requestsToday: { type: Number, min: 0, required: true, default: 0 },
      quotaDay: { type: String, required: true, default: "" },
      requestsInWindow: { type: Number, min: 0, required: true, default: 0 },
      requestWindowStartedAt: { type: Date },
      lastAttemptAt: { type: Date },
      lastFetchedAt: { type: Date },
      lastError: { type: String, maxlength: 1000 },
      lockToken: { type: String, select: false },
      lockedUntil: { type: Date },
    },
    { timestamps: true },
  );

sportsProviderStateSchema.index({ key: 1 }, { unique: true });

export const SportsProviderState = defineModel<SportsProviderStateFields>(
  "SportsProviderState",
  sportsProviderStateSchema,
);
