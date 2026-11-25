import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

interface SocialLinksFields {
  facebook?: string;
  youtube?: string;
  instagram?: string;
  x?: string;
}

export interface WebsiteSettingsFields {
  key: string;
  siteName: string;
  siteNameBn: string;
  tagline?: string;
  taglineBn?: string;
  logoUrl?: string;
  faviconUrl?: string;
  contactEmail?: string;
  defaultLanguage: "bn" | "en";
  timezone: string;
  maintenanceMode: boolean;
  advertisementsEnabled: boolean;
  socialLinks: SocialLinksFields;
  updatedBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const socialLinksSchema = new Schema<SocialLinksFields>(
  {
    facebook: { type: String, trim: true },
    youtube: { type: String, trim: true },
    instagram: { type: String, trim: true },
    x: { type: String, trim: true },
  },
  { _id: false },
);

const websiteSettingsSchema = new Schema<WebsiteSettingsFields>(
  {
    key: { type: String, default: "global", required: true, unique: true },
    siteName: { type: String, default: "Code Biruni", required: true },
    siteNameBn: { type: String, default: "কোড বিরুনি", required: true },
    tagline: { type: String, trim: true, maxlength: 200 },
    taglineBn: { type: String, trim: true, maxlength: 240 },
    logoUrl: { type: String, trim: true },
    faviconUrl: { type: String, trim: true },
    contactEmail: { type: String, trim: true, lowercase: true },
    defaultLanguage: {
      type: String,
      enum: ["bn", "en"],
      default: "bn",
      required: true,
    },
    timezone: { type: String, default: "Asia/Dhaka", required: true },
    maintenanceMode: { type: Boolean, default: false, required: true },
    advertisementsEnabled: { type: Boolean, default: true, required: true },
    socialLinks: { type: socialLinksSchema, default: () => ({}) },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export const WebsiteSettings = defineModel<WebsiteSettingsFields>(
  "WebsiteSettings",
  websiteSettingsSchema,
);
