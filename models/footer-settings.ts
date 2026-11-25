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

export interface FooterSettingsFields {
  key: string;
  copyrightText?: string;
  copyrightTextBn?: string;
  columns: FooterColumnFields[];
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

const footerSettingsSchema = new Schema<FooterSettingsFields>(
  {
    key: { type: String, default: "global", required: true, unique: true },
    copyrightText: { type: String, trim: true, maxlength: 300 },
    copyrightTextBn: { type: String, trim: true, maxlength: 360 },
    columns: { type: [footerColumnSchema], default: [] },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export const FooterSettings = defineModel<FooterSettingsFields>(
  "FooterSettings",
  footerSettingsSchema,
);
