import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export type AdvertisementPlacement =
  | "homeHero"
  | "homepageSidebar"
  | "articleInline"
  | "sidebar"
  | "footer";
export type AdvertisementStatus =
  | "draft"
  | "scheduled"
  | "active"
  | "paused"
  | "completed";

export interface AdvertisementFields {
  advertiser: Types.ObjectId;
  title: string;
  imageUrl: string;
  targetUrl: string;
  placement: AdvertisementPlacement;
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
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    imageUrl: { type: String, required: true, trim: true },
    targetUrl: { type: String, required: true, trim: true },
    placement: {
      type: String,
      enum: ["homeHero", "homepageSidebar", "articleInline", "sidebar", "footer"],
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

export const Advertisement = defineModel<AdvertisementFields>(
  "Advertisement",
  advertisementSchema,
);
