import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";

export type ExternalNewsProviderKey = "newsdata" | "google-news";

export interface ExternalNewsArticleFields {
  provider: ExternalNewsProviderKey;
  providerArticleId: string;
  normalizedUrlHash: string;
  originalUrl: string;
  title: string;
  summary?: string;
  sourceName: string;
  language: string;
  categories: string[];
  publishedAt: Date;
  fetchedAt: Date;
  expiresAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const externalNewsArticleSchema = new Schema<ExternalNewsArticleFields>(
  {
    provider: {
      type: String,
      enum: ["newsdata", "google-news"],
      required: true,
    },
    providerArticleId: { type: String, required: true, trim: true },
    normalizedUrlHash: { type: String, required: true, trim: true },
    originalUrl: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 220 },
    summary: { type: String, trim: true, maxlength: 400 },
    sourceName: { type: String, required: true, trim: true, maxlength: 160 },
    language: { type: String, required: true, default: "bn", maxlength: 12 },
    categories: { type: [String], default: [] },
    publishedAt: { type: Date, required: true },
    fetchedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

externalNewsArticleSchema.index(
  { provider: 1, providerArticleId: 1 },
  { unique: true },
);
externalNewsArticleSchema.index({ normalizedUrlHash: 1 }, { unique: true });
externalNewsArticleSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 },
);
externalNewsArticleSchema.index({ publishedAt: -1, _id: -1 });
externalNewsArticleSchema.index({ provider: 1, expiresAt: 1 });

export const ExternalNewsArticle = defineModel<ExternalNewsArticleFields>(
  "ExternalNewsArticle",
  externalNewsArticleSchema,
);
