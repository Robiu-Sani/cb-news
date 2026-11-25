import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";

export interface NewsCacheFields {
  provider: string;
  cacheKey: string;
  payload: unknown;
  fetchedAt: Date;
  expiresAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const newsCacheSchema = new Schema<NewsCacheFields>(
  {
    provider: { type: String, required: true, trim: true, lowercase: true },
    cacheKey: { type: String, required: true, trim: true },
    payload: { type: Schema.Types.Mixed, required: true },
    fetchedAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

newsCacheSchema.index({ provider: 1, cacheKey: 1 }, { unique: true });
newsCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const NewsCache = defineModel<NewsCacheFields>("NewsCache", newsCacheSchema);
