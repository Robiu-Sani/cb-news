import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export type AdvertisementEventType = "impression" | "click";

export interface AdvertisementEventFields {
  eventKey: string;
  campaign: Types.ObjectId;
  advertisement: Types.ObjectId;
  placement: string;
  type: AdvertisementEventType;
  occurredAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const advertisementEventSchema = new Schema<AdvertisementEventFields>(
  {
    eventKey: { type: String, required: true, select: false },
    campaign: {
      type: Schema.Types.ObjectId,
      ref: "AdvertisementCampaign",
      required: true,
      index: true,
    },
    advertisement: {
      type: Schema.Types.ObjectId,
      ref: "Advertisement",
      required: true,
      index: true,
    },
    placement: { type: String, required: true, index: true },
    type: {
      type: String,
      enum: ["impression", "click"],
      required: true,
    },
    occurredAt: { type: Date, required: true, index: true },
  },
  { timestamps: true },
);

advertisementEventSchema.index({ eventKey: 1 }, { unique: true });
advertisementEventSchema.index({ campaign: 1, occurredAt: -1 });
advertisementEventSchema.index({ advertisement: 1, occurredAt: -1 });

export const AdvertisementEvent = defineModel<AdvertisementEventFields>(
  "AdvertisementEvent",
  advertisementEventSchema,
);
