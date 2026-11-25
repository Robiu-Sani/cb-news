import { model, models, Schema, type Model } from "mongoose";

import type { ArticleStatus } from "@/validators/article";

interface ArticleFields {
  title: string;
  slug: string;
  summary: string;
  content: string;
  category: string;
  authorId: string;
  coverImageUrl?: string;
  status: ArticleStatus;
  publishedAt?: Date;
}

const articleSchema = new Schema<ArticleFields>(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, trim: true, lowercase: true },
    summary: { type: String, required: true, trim: true, maxlength: 280 },
    content: { type: String, required: true },
    category: { type: String, required: true, trim: true, lowercase: true },
    authorId: { type: String, required: true, index: true },
    coverImageUrl: { type: String },
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
      required: true,
    },
    publishedAt: { type: Date },
  },
  { timestamps: true },
);

articleSchema.index({ slug: 1 }, { unique: true });
articleSchema.index({ status: 1, publishedAt: -1 });

export const Article =
  (models.Article as Model<ArticleFields> | undefined) ??
  model<ArticleFields>("Article", articleSchema);
