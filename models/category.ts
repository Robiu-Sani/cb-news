import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";
import { seoSchema, type SeoFields } from "@/models/schemas/seo";

export interface CategoryFields {
  name: string;
  nameBn: string;
  slug: string;
  description?: string;
  icon?: string;
  image?: string;
  parentCategory?: Types.ObjectId | null;
  order: number;
  isActive: boolean;
  isVisible: boolean;
  seedKey?: string;
  seo: SeoFields;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  deletedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const categorySchema = new Schema<CategoryFields>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    nameBn: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: String, trim: true, maxlength: 500 },
    icon: { type: String, trim: true, maxlength: 80 },
    image: { type: String, trim: true },
    parentCategory: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },
    order: { type: Number, default: 0, min: 0, required: true },
    isActive: { type: Boolean, default: true, required: true },
    isVisible: { type: Boolean, default: true, required: true },
    seedKey: { type: String, trim: true },
    seo: { type: seoSchema, default: () => ({}) },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);

categorySchema.index({ slug: 1 }, { unique: true });
categorySchema.index({ seedKey: 1 }, { unique: true, sparse: true });
categorySchema.index({ parentCategory: 1, isActive: 1, order: 1 });

export const Category = defineModel<CategoryFields>("Category", categorySchema);
