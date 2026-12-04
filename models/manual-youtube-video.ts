import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";

export interface ManualYouTubeVideoFields {
  youtubeVideoId: string;
  title: string;
  titleBn?: string;
  description?: string;
  thumbnailUrl: string;
  watchUrl: string;
  publishedAt: Date;
  isActive: boolean;
  deletedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const manualYouTubeVideoSchema = new Schema<ManualYouTubeVideoFields>(
  {
    youtubeVideoId: { type: String, required: true, trim: true, unique: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    titleBn: { type: String, trim: true, maxlength: 220 },
    description: { type: String, trim: true, maxlength: 5000 },
    thumbnailUrl: { type: String, required: true, trim: true },
    watchUrl: { type: String, required: true, trim: true },
    publishedAt: { type: Date, required: true, default: Date.now },
    isActive: { type: Boolean, default: true, required: true },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);

manualYouTubeVideoSchema.index({ isActive: 1, publishedAt: -1 });

export const ManualYouTubeVideo = defineModel<ManualYouTubeVideoFields>(
  "ManualYouTubeVideo",
  manualYouTubeVideoSchema,
);
