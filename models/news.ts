import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";
import { seoSchema, type SeoFields } from "@/models/schemas/seo";

export type NewsStatus =
  | "draft"
  | "pending"
  | "published"
  | "rejected"
  | "archived";
export type NewsSourceType = "original" | "external";
export type NewsLanguage = "bn" | "en";

export interface NewsFields {
  title: string;
  titleBn?: string;
  slug: string;
  description: string;
  content: string;
  featuredImage?: string;
  gallery: string[];
  author: Types.ObjectId;
  category: Types.ObjectId;
  subCategory?: Types.ObjectId;
  tags: string[];
  sourceType: NewsSourceType;
  sourceName?: string;
  source?: Types.ObjectId;
  originalUrl?: string;
  externalArticleId?: string;
  submission?: Types.ObjectId;
  status: NewsStatus;
  isFeatured: boolean;
  isBreaking: boolean;
  isTrending: boolean;
  isVerified: boolean;
  language: NewsLanguage;
  publishedAt?: Date;
  expiresAt?: Date;
  views: number;
  seo: SeoFields;
  deletedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const newsSchema = new Schema<NewsFields>(
  {
    title: { type: String, required: true, trim: true, maxlength: 220 },
    titleBn: { type: String, trim: true, maxlength: 240 },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: String, required: true, trim: true, maxlength: 600 },
    content: { type: String, required: true, trim: true },
    featuredImage: { type: String, trim: true },
    gallery: { type: [String], default: [] },
    author: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    category: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    subCategory: { type: Schema.Types.ObjectId, ref: "Category" },
    tags: { type: [String], default: [] },
    sourceType: {
      type: String,
      enum: ["original", "external"],
      default: "original",
      required: true,
    },
    sourceName: {
      type: String,
      trim: true,
      lowercase: true,
      required: function (this: NewsFields) {
        return this.sourceType === "external";
      },
    },
    source: { type: Schema.Types.ObjectId, ref: "NewsSource" },
    originalUrl: { type: String, trim: true },
    externalArticleId: {
      type: String,
      trim: true,
      required: function (this: NewsFields) {
        return this.sourceType === "external";
      },
    },
    submission: { type: Schema.Types.ObjectId, ref: "UserSubmission" },
    status: {
      type: String,
      enum: ["draft", "pending", "published", "rejected", "archived"],
      default: "draft",
      required: true,
    },
    isFeatured: { type: Boolean, default: false, required: true },
    isBreaking: { type: Boolean, default: false, required: true },
    isTrending: { type: Boolean, default: false, required: true },
    isVerified: { type: Boolean, default: false, required: true },
    language: {
      type: String,
      enum: ["bn", "en"],
      default: "bn",
      required: true,
    },
    publishedAt: { type: Date },
    expiresAt: { type: Date },
    views: { type: Number, min: 0, default: 0, required: true },
    seo: { type: seoSchema, default: () => ({}) },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);

newsSchema.index({ slug: 1 }, { unique: true });
newsSchema.index({ status: 1, deletedAt: 1, publishedAt: -1, _id: -1 });
newsSchema.index({
  status: 1,
  category: 1,
  deletedAt: 1,
  publishedAt: -1,
  _id: -1,
});
newsSchema.index({ status: 1, isFeatured: 1, publishedAt: -1 });
newsSchema.index({ status: 1, isBreaking: 1, publishedAt: -1 });
newsSchema.index({ submission: 1 }, { unique: true, sparse: true });
newsSchema.index(
  { sourceName: 1, externalArticleId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      sourceType: "external",
      sourceName: { $type: "string" },
      externalArticleId: { $type: "string" },
    },
  },
);

export const News = defineModel<NewsFields>("News", newsSchema);
