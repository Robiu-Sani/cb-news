import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

interface PushKeysFields {
  p256dh: string;
  auth: string;
}

export interface PushSubscriptionFields {
  user?: Types.ObjectId;
  endpoint: string;
  keys: PushKeysFields;
  topics: ("breaking-news" | "sports-alerts" | "new-videos" | "announcements")[];
  expirationTime?: Date;
  userAgent?: string;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const pushKeysSchema = new Schema<PushKeysFields>(
  {
    p256dh: { type: String, required: true, select: false },
    auth: { type: String, required: true, select: false },
  },
  { _id: false },
);

const pushSubscriptionSchema = new Schema<PushSubscriptionFields>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    endpoint: { type: String, required: true, trim: true },
    keys: { type: pushKeysSchema, required: true },
    topics: {
      type: [String],
      enum: ["breaking-news", "sports-alerts", "new-videos", "announcements"],
      default: ["breaking-news"],
    },
    expirationTime: { type: Date },
    userAgent: { type: String, trim: true, maxlength: 500 },
    isActive: { type: Boolean, default: true, required: true },
  },
  { timestamps: true },
);

pushSubscriptionSchema.index({ endpoint: 1 }, { unique: true });
pushSubscriptionSchema.index({ user: 1, isActive: 1 });

export const PushSubscription = defineModel<PushSubscriptionFields>(
  "PushSubscription",
  pushSubscriptionSchema,
);
