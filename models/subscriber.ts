import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";

export type SubscriberStatus = "pending" | "subscribed" | "unsubscribed";

export interface SubscriberFields {
  email: string;
  status: SubscriberStatus;
  confirmationTokenHash?: string;
  confirmedAt?: Date;
  unsubscribedAt?: Date;
  source?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const subscriberSchema = new Schema<SubscriberFields>(
  {
    email: { type: String, required: true, trim: true, lowercase: true },
    status: {
      type: String,
      enum: ["pending", "subscribed", "unsubscribed"],
      default: "pending",
      required: true,
    },
    confirmationTokenHash: { type: String, select: false },
    confirmedAt: { type: Date },
    unsubscribedAt: { type: Date },
    source: { type: String, trim: true, maxlength: 80 },
  },
  { timestamps: true },
);

subscriberSchema.index({ email: 1 }, { unique: true });
subscriberSchema.index({ status: 1, createdAt: -1 });

export const Subscriber = defineModel<SubscriberFields>(
  "Subscriber",
  subscriberSchema,
);
