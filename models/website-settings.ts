import "server-only";

import { Schema, Types } from "mongoose";

import {
  APP_LOGO,
  APP_NAME,
  APP_SHORT_NAME,
  ENV_APP_NAME,
} from "@/lib/branding";
import { defineModel } from "@/models/model";

interface SocialLinksFields {
  facebook?: string;
  youtube?: string;
  instagram?: string;
  x?: string;
  linkedin?: string;
  tiktok?: string;
}

interface SeoDefaultsFields {
  title?: string;
  description?: string;
  keywords: string[];
  ogImage?: string;
}

export interface WebsiteSettingsFields {
  key: string;
  siteName: string;
  siteNameBn: string;
  shortName: string;
  description?: string;
  descriptionBn?: string;
  tagline?: string;
  taglineBn?: string;
  logoUrl?: string;
  faviconUrl?: string;
  contactAddress?: string;
  contactPhone?: string;
  contactEmail?: string;
  officeHours?: string;
  mapUrl?: string;
  defaultLanguage: "bn" | "en";
  defaultTheme: "light" | "dark" | "system";
  themeColor: string;
  backgroundColor: string;
  timezone: string;
  maintenanceMode: boolean;
  advertisementsEnabled: boolean;
  socialLinks: SocialLinksFields;
  seoDefaults: SeoDefaultsFields;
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
    linkedin: { type: String, trim: true },
    tiktok: { type: String, trim: true },
  },
  { _id: false },
);

const seoDefaultsSchema = new Schema<SeoDefaultsFields>(
  {
    title: { type: String, trim: true, maxlength: 70 },
    description: { type: String, trim: true, maxlength: 200 },
    keywords: { type: [String], default: [] },
    ogImage: { type: String, trim: true },
  },
  { _id: false },
);

const websiteSettingsSchema = new Schema<WebsiteSettingsFields>(
  {
    key: { type: String, default: "global", required: true, unique: true },
    siteName: { type: String, default: APP_NAME, required: true },
    siteNameBn: { type: String, default: ENV_APP_NAME || "কোড বিরুনি", required: true },
    shortName: { type: String, default: APP_SHORT_NAME, required: true, maxlength: 30 },
    description: { type: String, trim: true, maxlength: 500 },
    descriptionBn: { type: String, trim: true, maxlength: 600 },
    tagline: { type: String, trim: true, maxlength: 200 },
    taglineBn: { type: String, trim: true, maxlength: 240 },
    logoUrl: { type: String, trim: true, default: APP_LOGO || undefined },
    faviconUrl: { type: String, trim: true },
    contactAddress: { type: String, trim: true, maxlength: 500 },
    contactPhone: { type: String, trim: true, maxlength: 80 },
    contactEmail: { type: String, trim: true, lowercase: true },
    officeHours: { type: String, trim: true, maxlength: 240 },
    mapUrl: { type: String, trim: true, maxlength: 1000 },
    defaultLanguage: {
      type: String,
      enum: ["bn", "en"],
      default: "bn",
      required: true,
    },
    defaultTheme: {
      type: String,
      enum: ["light", "dark", "system"],
      default: "system",
      required: true,
    },
    themeColor: { type: String, default: "#2563eb", required: true },
    backgroundColor: { type: String, default: "#f7f7f5", required: true },
    timezone: { type: String, default: "Asia/Dhaka", required: true },
    maintenanceMode: { type: Boolean, default: false, required: true },
    advertisementsEnabled: { type: Boolean, default: true, required: true },
    socialLinks: { type: socialLinksSchema, default: () => ({}) },
    seoDefaults: { type: seoDefaultsSchema, default: () => ({}) },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export const WebsiteSettings = defineModel<WebsiteSettingsFields>(
  "WebsiteSettings",
  websiteSettingsSchema,
);
