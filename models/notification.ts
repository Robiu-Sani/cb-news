import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export type NotificationType =
  | "breaking-news"
  | "new-article"
  | "submission-update"
  | "system";

export interface NotificationFields {
  user: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  href?: string;
  metadata?: Record<string, unknown>;
  readAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const notificationSchema = new Schema<NotificationFields>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: {
      type: String,
      enum: ["breaking-news", "new-article", "submission-update", "system"],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    href: { type: String, trim: true, maxlength: 500 },
    metadata: { type: Schema.Types.Mixed },
    readAt: { type: Date },
  },
  { timestamps: true },
);

notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, readAt: 1, createdAt: -1 });

export const Notification = defineModel<NotificationFields>(
  "Notification",
  notificationSchema,
);
