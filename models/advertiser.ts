import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export type AdvertiserStatus = "pending" | "active" | "inactive";

export interface AdvertiserFields {
  businessName: string;
  contactName: string;
  email: string;
  phone?: string;
  website?: string;
  logoUrl?: string;
  status: AdvertiserStatus;
  notes?: string;
  createdBy?: Types.ObjectId;
  deletedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const advertiserSchema = new Schema<AdvertiserFields>(
  {
    businessName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    contactName: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true, maxlength: 40 },
    website: { type: String, trim: true },
    logoUrl: { type: String, trim: true },
    status: {
      type: String,
      enum: ["pending", "active", "inactive"],
      default: "pending",
      required: true,
    },
    notes: { type: String, trim: true, maxlength: 2000 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);

advertiserSchema.index({ status: 1, businessName: 1 });
advertiserSchema.index({ email: 1 });

export const Advertiser = defineModel<AdvertiserFields>(
  "Advertiser",
  advertiserSchema,
);
