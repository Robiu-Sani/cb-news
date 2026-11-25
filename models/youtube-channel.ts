import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export interface YouTubeChannelFields {
  youtubeChannelId: string;
  title: string;
  titleBn?: string;
  description?: string;
  customUrl?: string;
  thumbnailUrl?: string;
  isActive: boolean;
  priority: number;
  subscriberCount: number;
  lastSyncedAt?: Date;
  lastError?: string;
  createdBy?: Types.ObjectId;
  deletedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const youtubeChannelSchema = new Schema<YouTubeChannelFields>(
  {
    youtubeChannelId: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    titleBn: { type: String, trim: true, maxlength: 220 },
    description: { type: String, trim: true, maxlength: 5000 },
    customUrl: { type: String, trim: true },
    thumbnailUrl: { type: String, trim: true },
    isActive: { type: Boolean, default: true, required: true },
    priority: { type: Number, min: 0, max: 10000, default: 0, required: true },
    subscriberCount: { type: Number, min: 0, default: 0, required: true },
    lastSyncedAt: { type: Date },
    lastError: { type: String, trim: true, maxlength: 1000 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);

youtubeChannelSchema.index({ youtubeChannelId: 1 }, { unique: true });
youtubeChannelSchema.index({ isActive: 1, priority: -1, title: 1 });

export const YouTubeChannel = defineModel<YouTubeChannelFields>(
  "YouTubeChannel",
  youtubeChannelSchema,
);
