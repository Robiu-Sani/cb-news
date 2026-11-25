import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";

export interface MarketOverviewFields {
  exchange: "DSE" | "CSE";
  summary: string;
  marketStatus: "open" | "closed" | "unknown";
  sourceName: string;
  sourceUrl?: string;
  dataStatus: "manual" | "delayed";
  observedAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const marketOverviewSchema = new Schema<MarketOverviewFields>(
  {
    exchange: { type: String, enum: ["DSE", "CSE"], required: true },
    summary: { type: String, trim: true, maxlength: 1200, required: true },
    marketStatus: {
      type: String,
      enum: ["open", "closed", "unknown"],
      required: true,
    },
    sourceName: { type: String, trim: true, maxlength: 160, required: true },
    sourceUrl: { type: String, trim: true },
    dataStatus: {
      type: String,
      enum: ["manual", "delayed"],
      required: true,
      default: "manual",
    },
    observedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

marketOverviewSchema.index({ exchange: 1, observedAt: -1, _id: -1 });

export const MarketOverview = defineModel<MarketOverviewFields>(
  "MarketOverview",
  marketOverviewSchema,
);
