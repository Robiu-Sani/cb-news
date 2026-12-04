import "server-only";

import { Schema } from "mongoose";

import { advertisementTypes } from "@/lib/advertisements/constants";
import { defineModel } from "@/models/model";

export interface AdvertisementPlacementFields {
  slotId: string;
  displayName: string;
  recommendedWidth: number;
  recommendedHeight: number;
  allowedTypes: string[];
  maxActiveAds: number;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const advertisementPlacementSchema =
  new Schema<AdvertisementPlacementFields>(
    {
      slotId: {
        type: String,
        required: true,
        trim: true,
        lowercase: true,
        match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        maxlength: 80,
      },
      displayName: { type: String, required: true, trim: true, maxlength: 120 },
      recommendedWidth: {
        type: Number,
        required: true,
        min: 1,
        max: 4096,
      },
      recommendedHeight: {
        type: Number,
        required: true,
        min: 1,
        max: 4096,
      },
      allowedTypes: {
        type: [String],
        enum: advertisementTypes,
        required: true,
        validate: {
          validator: (types: string[]) => types.length > 0,
          message: "At least one advertisement type must be allowed.",
        },
      },
      maxActiveAds: { type: Number, required: true, min: 1, max: 10 },
      isActive: { type: Boolean, default: true, required: true },
    },
    { timestamps: true },
  );

advertisementPlacementSchema.index({ slotId: 1 }, { unique: true });

export const AdvertisementPlacement =
  defineModel<AdvertisementPlacementFields>(
    "AdvertisementPlacement",
    advertisementPlacementSchema,
  );
