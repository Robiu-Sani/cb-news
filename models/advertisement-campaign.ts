import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export type AdvertisementCampaignStatus = "draft" | "active" | "paused";
export type AdvertisementTargetPage =
  | "all"
  | "home"
  | "category"
  | "news-detail"
  | "custom";

export interface AdvertisementCampaignFields {
  advertiser?: Types.ObjectId;
  name: string;
  description?: string;
  isHouse: boolean;
  status: AdvertisementCampaignStatus;
  startsAt?: Date;
  endsAt?: Date;
  priority: number;
  targetPage: AdvertisementTargetPage;
  targetPath?: string;
  targetCategory?: Types.ObjectId;
  createdBy?: Types.ObjectId;
  deletedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const advertisementCampaignSchema =
  new Schema<AdvertisementCampaignFields>(
    {
      advertiser: {
        type: Schema.Types.ObjectId,
        ref: "Advertiser",
        required: function (this: AdvertisementCampaignFields) {
          return !this.isHouse;
        },
        index: true,
      },
      name: { type: String, required: true, trim: true, maxlength: 160 },
      description: { type: String, trim: true, maxlength: 1000 },
      isHouse: { type: Boolean, default: false, required: true },
      status: {
        type: String,
        enum: ["draft", "active", "paused"],
        default: "draft",
        required: true,
      },
      startsAt: { type: Date },
      endsAt: { type: Date },
      priority: { type: Number, min: 0, max: 1000, default: 0, required: true },
      targetPage: {
        type: String,
        enum: ["all", "home", "category", "news-detail", "custom"],
        default: "all",
        required: true,
      },
      targetPath: { type: String, trim: true, maxlength: 300 },
      targetCategory: { type: Schema.Types.ObjectId, ref: "Category" },
      createdBy: { type: Schema.Types.ObjectId, ref: "User" },
      deletedAt: { type: Date },
    },
    { timestamps: true },
  );

advertisementCampaignSchema.index({
  status: 1,
  isHouse: 1,
  startsAt: 1,
  endsAt: 1,
  priority: -1,
});
advertisementCampaignSchema.index({ advertiser: 1, deletedAt: 1, createdAt: -1 });
advertisementCampaignSchema.index({ targetCategory: 1, status: 1 });

export const AdvertisementCampaign =
  defineModel<AdvertisementCampaignFields>(
    "AdvertisementCampaign",
    advertisementCampaignSchema,
  );
