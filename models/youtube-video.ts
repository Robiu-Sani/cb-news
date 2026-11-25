import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export interface YouTubeVideoFields {
  youtubeVideoId: string;
  channel: Types.ObjectId;
  title: string;
  titleBn?: string;
  description?: string;
  thumbnailUrl?: string;
  watchUrl: string;
  publishedAt?: Date;
  durationSeconds?: number;
  viewCount: number;
  isActive: boolean;
  isFeatured: boolean;
  isAvailable: boolean;
  unavailableAt?: Date;
  metadataCheckedAt?: Date;
  metadataRefreshedAt?: Date;
  metadataClearedAt?: Date;
  metadataSource?: "api" | "rss";
  deletedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const youtubeVideoSchema = new Schema<YouTubeVideoFields>(
  {
    youtubeVideoId: { type: String, required: true, trim: true },
    channel: {
      type: Schema.Types.ObjectId,
      ref: "YouTubeChannel",
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    titleBn: { type: String, trim: true, maxlength: 220 },
    description: { type: String, trim: true, maxlength: 5000 },
    thumbnailUrl: { type: String, trim: true },
    watchUrl: { type: String, required: true, trim: true },
    publishedAt: { type: Date },
    durationSeconds: { type: Number, min: 0 },
    viewCount: { type: Number, min: 0, default: 0, required: true },
    isActive: { type: Boolean, default: true, required: true },
    isFeatured: { type: Boolean, default: false, required: true },
    isAvailable: { type: Boolean, default: true, required: true },
    unavailableAt: { type: Date },
    metadataCheckedAt: { type: Date },
    metadataRefreshedAt: { type: Date },
    metadataClearedAt: { type: Date },
    metadataSource: { type: String, enum: ["api", "rss"] },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);

youtubeVideoSchema.index({ youtubeVideoId: 1 }, { unique: true });
youtubeVideoSchema.index({ channel: 1, isActive: 1, publishedAt: -1 });
youtubeVideoSchema.index({ channel: 1, isFeatured: 1, isActive: 1, publishedAt: -1 });
youtubeVideoSchema.index({ metadataCheckedAt: 1, isAvailable: 1 });

export const YouTubeVideo = defineModel<YouTubeVideoFields>(
  "YouTubeVideo",
  youtubeVideoSchema,
);
