import "server-only";

import { Schema } from "mongoose";

export interface SeoFields {
  title?: string;
  description?: string;
  keywords: string[];
  canonicalUrl?: string;
  ogImage?: string;
}

export const seoSchema = new Schema<SeoFields>(
  {
    title: { type: String, trim: true, maxlength: 70 },
    description: { type: String, trim: true, maxlength: 200 },
    keywords: { type: [String], default: [] },
    canonicalUrl: { type: String, trim: true },
    ogImage: { type: String, trim: true },
  },
  { _id: false },
);
