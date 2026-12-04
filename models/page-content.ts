import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";
import { seoSchema, type SeoFields } from "@/models/schemas/seo";

export type PageContentStatus = "draft" | "published";

export interface PageContentFields {
  slug: string;
  title: string;
  titleBn?: string;
  titleEn?: string;
  content: string;
  featuredImage?: string;
  gallery: string[];
  status: PageContentStatus;
  seo: SeoFields;
  isSystem: boolean;
  author?: Types.ObjectId;
  publishedAt?: Date;
  deletedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const pageContentSchema = new Schema<PageContentFields>(
  {
    slug: { type: String, required: true, trim: true, lowercase: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    titleBn: { type: String, trim: true, maxlength: 180 },
    titleEn: { type: String, trim: true, maxlength: 160 },
    content: { type: String, required: true, trim: true },
    featuredImage: { type: String, trim: true, maxlength: 1000 },
    gallery: { type: [String], default: [] },
    status: {
      type: String,
      enum: ["draft", "published"],
      default: "draft",
      required: true,
    },
    seo: { type: seoSchema, default: () => ({}) },
    isSystem: { type: Boolean, default: false, required: true },
    author: { type: Schema.Types.ObjectId, ref: "User" },
    publishedAt: { type: Date },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);

pageContentSchema.index({ slug: 1 }, { unique: true });
pageContentSchema.index({ status: 1, publishedAt: -1 });

export const PageContent = defineModel<PageContentFields>(
  "PageContent",
  pageContentSchema,
);
