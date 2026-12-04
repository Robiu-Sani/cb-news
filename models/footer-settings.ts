import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

interface FooterLinkFields {
  label: string;
  labelBn?: string;
  href: string;
}

interface FooterColumnFields {
  title: string;
  titleBn?: string;
  links: FooterLinkFields[];
}

interface FooterSocialLinksFields {
  facebook?: string;
  youtube?: string;
  instagram?: string;
  x?: string;
  linkedin?: string;
  tiktok?: string;
  whatsapp?: string;
  telegram?: string;
  pinterest?: string;
  snapchat?: string;
  threads?: string;
  reddit?: string;
  discord?: string;
  twitch?: string;
  github?: string;
  bluesky?: string;
  mastodon?: string;
  medium?: string;
}

export interface FooterSettingsFields {
  key: string;
  logoUrl?: string;
  description?: string;
  descriptionBn?: string;
  address?: string;
  phone?: string;
  email?: string;
  socialLinks: FooterSocialLinksFields;
  copyrightText?: string;
  copyrightTextBn?: string;
  developerCredit?: string;
  developerCreditBn?: string;
  importantPages: FooterLinkFields[];
  columns: FooterColumnFields[];
  newsletterEnabled: boolean;
  newsletterTitle?: string;
  newsletterDescription?: string;
  calloutTitle?: string;
  calloutTitleBn?: string;
  calloutDescription?: string;
  calloutDescriptionBn?: string;
  updatedBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const footerLinkSchema = new Schema<FooterLinkFields>(
  {
    label: { type: String, required: true, trim: true, maxlength: 100 },
    labelBn: { type: String, trim: true, maxlength: 120 },
    href: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { _id: false },
);

const footerColumnSchema = new Schema<FooterColumnFields>(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    titleBn: { type: String, trim: true, maxlength: 120 },
    links: { type: [footerLinkSchema], default: [] },
  },
  { _id: false },
);

const footerSocialLinksSchema = new Schema<FooterSocialLinksFields>(
  {
    facebook: { type: String, trim: true },
    youtube: { type: String, trim: true },
    instagram: { type: String, trim: true },
    x: { type: String, trim: true },
    linkedin: { type: String, trim: true },
    tiktok: { type: String, trim: true },
    whatsapp: { type: String, trim: true },
    telegram: { type: String, trim: true },
    pinterest: { type: String, trim: true },
    snapchat: { type: String, trim: true },
    threads: { type: String, trim: true },
    reddit: { type: String, trim: true },
    discord: { type: String, trim: true },
    twitch: { type: String, trim: true },
    github: { type: String, trim: true },
    bluesky: { type: String, trim: true },
    mastodon: { type: String, trim: true },
    medium: { type: String, trim: true },
  },
  { _id: false },
);

const footerSettingsSchema = new Schema<FooterSettingsFields>(
  {
    key: { type: String, default: "global", required: true, unique: true },
    logoUrl: { type: String, trim: true },
    description: { type: String, trim: true, maxlength: 500 },
    descriptionBn: { type: String, trim: true, maxlength: 600 },
    address: { type: String, trim: true, maxlength: 500 },
    phone: { type: String, trim: true, maxlength: 80 },
    email: { type: String, trim: true, lowercase: true },
    socialLinks: { type: footerSocialLinksSchema, default: () => ({}) },
    copyrightText: { type: String, trim: true, maxlength: 300 },
    copyrightTextBn: { type: String, trim: true, maxlength: 360 },
    developerCredit: { type: String, trim: true, maxlength: 200 },
    developerCreditBn: { type: String, trim: true, maxlength: 240 },
    importantPages: { type: [footerLinkSchema], default: [] },
    columns: { type: [footerColumnSchema], default: [] },
    newsletterEnabled: { type: Boolean, default: false, required: true },
    newsletterTitle: { type: String, trim: true, maxlength: 160 },
    newsletterDescription: { type: String, trim: true, maxlength: 500 },
    calloutTitle: { type: String, trim: true, maxlength: 180 },
    calloutTitleBn: { type: String, trim: true, maxlength: 200 },
    calloutDescription: { type: String, trim: true, maxlength: 500 },
    calloutDescriptionBn: { type: String, trim: true, maxlength: 600 },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export const FooterSettings = defineModel<FooterSettingsFields>(
  "FooterSettings",
  footerSettingsSchema,
);
