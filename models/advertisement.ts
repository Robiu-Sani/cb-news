import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export type AdvertisementPlacement = string;
export type AdvertisementType =
  | "banner"
  | "homepage"
  | "header"
  | "sidebar"
  | "category"
  | "in-content"
  | "news-detail"
  | "footer"
  | "sponsored-content"
  | "house";
export type AdvertisementStatus =
  | "draft"
  | "scheduled"
  | "active"
  | "paused"
  | "completed";

export interface AdvertisementFields {
  advertiser?: Types.ObjectId;
  campaign?: Types.ObjectId;
  title: string;
  description?: string;
  altText?: string;
  imageUrl?: string;
  targetUrl: string;
  placement: AdvertisementPlacement;
  type: AdvertisementType;
  status: AdvertisementStatus;
  startsAt?: Date;
  endsAt?: Date;
  impressions: number;
  clicks: number;
  createdBy?: Types.ObjectId;
  deletedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const advertisementSchema = new Schema<AdvertisementFields>(
  {
    advertiser: {
      type: Schema.Types.ObjectId,
      ref: "Advertiser",
      index: true,
    },
    campaign: {
      type: Schema.Types.ObjectId,
      ref: "AdvertisementCampaign",
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 500 },
    altText: { type: String, trim: true, maxlength: 180 },
    imageUrl: { type: String, trim: true },
    targetUrl: { type: String, required: true, trim: true },
    placement: { type: String, required: true, trim: true, lowercase: true },
    type: {
      type: String,
      enum: [
        "banner",
        "homepage",
        "header",
        "sidebar",
        "category",
        "in-content",
        "news-detail",
        "footer",
        "sponsored-content",
        "house",
      ],
      default: "banner",
      required: true,
    },
    status: {
      type: String,
      enum: ["draft", "scheduled", "active", "paused", "completed"],
      default: "draft",
      required: true,
    },
    startsAt: { type: Date },
    endsAt: { type: Date },
    impressions: { type: Number, min: 0, default: 0, required: true },
    clicks: { type: Number, min: 0, default: 0, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);

advertisementSchema.index({
  placement: 1,
  status: 1,
  startsAt: 1,
  endsAt: 1,
});
advertisementSchema.index({ campaign: 1, status: 1, deletedAt: 1 });

export const Advertisement = defineModel<AdvertisementFields>(
  "Advertisement",
  advertisementSchema,
);
