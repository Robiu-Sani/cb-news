import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";

export interface MarketDataFields {
  provider: string;
  symbol: string;
  name?: string;
  currency: string;
  price: number;
  change?: number;
  changePercent?: number;
  quotedAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const marketDataSchema = new Schema<MarketDataFields>(
  {
    provider: { type: String, required: true, trim: true, lowercase: true },
    symbol: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, trim: true, maxlength: 160 },
    currency: { type: String, required: true, trim: true, uppercase: true },
    price: { type: Number, required: true, min: 0 },
    change: { type: Number },
    changePercent: { type: Number },
    quotedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

marketDataSchema.index({ provider: 1, symbol: 1, quotedAt: -1 });

export const MarketData = defineModel<MarketDataFields>(
  "MarketData",
  marketDataSchema,
);
