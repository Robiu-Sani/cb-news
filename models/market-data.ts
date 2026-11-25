import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";

export interface MarketDataFields {
  provider: string;
  kind: "gold" | "exchange-rate" | "stock" | "index";
  exchange?: "DSE" | "CSE";
  symbol: string;
  name?: string;
  currency: string;
  price: number;
  change?: number;
  changePercent?: number;
  unit?: string;
  sourceName?: string;
  sourceUrl?: string;
  dataStatus?: "live" | "delayed" | "cached" | "manual";
  quotedAt: Date;
  fetchedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const marketDataSchema = new Schema<MarketDataFields>(
  {
    provider: { type: String, required: true, trim: true, lowercase: true },
    kind: {
      type: String,
      enum: ["gold", "exchange-rate", "stock", "index"],
      default: "stock",
      required: true,
    },
    exchange: { type: String, enum: ["DSE", "CSE"] },
    symbol: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, trim: true, maxlength: 160 },
    currency: { type: String, required: true, trim: true, uppercase: true },
    price: { type: Number, required: true, min: 0 },
    change: { type: Number },
    changePercent: { type: Number },
    unit: { type: String, trim: true, maxlength: 40 },
    sourceName: { type: String, trim: true, maxlength: 160 },
    sourceUrl: { type: String, trim: true },
    dataStatus: {
      type: String,
      enum: ["live", "delayed", "cached", "manual"],
      default: "manual",
    },
    quotedAt: { type: Date, required: true },
    fetchedAt: { type: Date },
  },
  { timestamps: true },
);

marketDataSchema.index({ provider: 1, symbol: 1, quotedAt: -1 });
marketDataSchema.index({ kind: 1, exchange: 1, symbol: 1, quotedAt: -1 });

export const MarketData = defineModel<MarketDataFields>(
  "MarketData",
  marketDataSchema,
);
