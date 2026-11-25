import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export type NewsProvider =
  | "newsdata"
  | "rss"
  | "manual"
  | "youtube"
  | "market";

export interface NewsSourceFields {
  key: string;
  name: string;
  provider: NewsProvider;
  baseUrl?: string;
  isEnabled: boolean;
  requestLimitPerMinute?: number;
  lastFetchedAt?: Date;
  consecutiveFailures: number;
  createdBy?: Types.ObjectId;
  deletedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const newsSourceSchema = new Schema<NewsSourceFields>(
  {
    key: { type: String, required: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    provider: {
      type: String,
      enum: ["newsdata", "rss", "manual", "youtube", "market"],
      required: true,
    },
    baseUrl: { type: String, trim: true },
    isEnabled: { type: Boolean, default: true, required: true },
    requestLimitPerMinute: { type: Number, min: 1 },
    lastFetchedAt: { type: Date },
    consecutiveFailures: { type: Number, min: 0, default: 0, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);

newsSourceSchema.index({ key: 1 }, { unique: true });
newsSourceSchema.index({ provider: 1, isEnabled: 1 });

export const NewsSource = defineModel<NewsSourceFields>(
  "NewsSource",
  newsSourceSchema,
);
