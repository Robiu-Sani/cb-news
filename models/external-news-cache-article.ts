import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";

export interface ExternalNewsCacheArticleFields {
  id: string;
  articleId: string;
  title: string;
  slug: string | null;
  link: string;
  description: string | null;
  content: string | null;
  keywords: string[];
  creator: string[];
  language: string | null;
  country: string[];
  category: string[];
  datatype: string | null;
  pubDate: Date | null;
  pubDateTZ: string | null;
  fetchedAt: Date;
  imageUrl: string | null;
  videoUrl: string | null;
  sourceId: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  sourceIcon: string | null;
  sourcePriority: number | null;
  sentiment: string | null;
  sentimentStats: Record<string, unknown>;
  aiTag: string[];
  aiRegion: string[];
  aiOrg: string[];
  aiSummary: string | null;
  isDuplicate: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const externalNewsCacheArticleSchema =
  new Schema<ExternalNewsCacheArticleFields>(
    {
      id: { type: String, required: true },
      articleId: { type: String, required: true, trim: true },
      title: { type: String, required: true, trim: true },
      slug: { type: String, default: null },
      link: { type: String, required: true },
      description: { type: String, default: null },
      content: { type: String, default: null },
      keywords: { type: [String], default: [] },
      creator: { type: [String], default: [] },
      language: { type: String, default: null },
      country: { type: [String], default: [] },
      category: { type: [String], default: [] },
      datatype: { type: String, default: null },
      pubDate: { type: Date, default: null },
      pubDateTZ: { type: String, default: null },
      fetchedAt: { type: Date, required: true },
      imageUrl: { type: String, default: null },
      videoUrl: { type: String, default: null },
      sourceId: { type: String, default: null },
      sourceName: { type: String, default: null },
      sourceUrl: { type: String, default: null },
      sourceIcon: { type: String, default: null },
      sourcePriority: { type: Number, default: null },
      sentiment: { type: String, default: null },
      sentimentStats: { type: Schema.Types.Mixed, default: {} },
      aiTag: { type: [String], default: [] },
      aiRegion: { type: [String], default: [] },
      aiOrg: { type: [String], default: [] },
      aiSummary: { type: String, default: null },
      isDuplicate: { type: Boolean, required: true, default: false },
    },
    { timestamps: true },
  );

externalNewsCacheArticleSchema.index(
  { id: 1 },
  { unique: true, name: "idx_external_cache_id" },
);
externalNewsCacheArticleSchema.index(
  { articleId: 1 },
  { unique: true, name: "idx_external_article_id" },
);
externalNewsCacheArticleSchema.index(
  { pubDate: -1 },
  { name: "idx_external_pub_date" },
);
externalNewsCacheArticleSchema.index(
  { fetchedAt: -1 },
  { name: "idx_external_fetched_at" },
);
externalNewsCacheArticleSchema.index(
  { sourceId: 1 },
  { name: "idx_external_source_id" },
);
externalNewsCacheArticleSchema.index(
  { sourceName: 1 },
  { name: "idx_external_source_name" },
);
externalNewsCacheArticleSchema.index(
  { language: 1 },
  { name: "idx_external_language" },
);
externalNewsCacheArticleSchema.index(
  { category: 1 },
  { name: "idx_external_category" },
);
externalNewsCacheArticleSchema.index(
  { country: 1 },
  { name: "idx_external_country" },
);

export const ExternalNewsCacheArticle =
  defineModel<ExternalNewsCacheArticleFields>(
    "ExternalNewsCacheArticle",
    externalNewsCacheArticleSchema,
  );
