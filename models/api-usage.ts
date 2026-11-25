import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";

export interface ApiUsageFields {
  provider: string;
  endpoint: string;
  periodStart: Date;
  requests: number;
  credits: number;
  successes: number;
  failures: number;
  lastRequestedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const apiUsageSchema = new Schema<ApiUsageFields>(
  {
    provider: { type: String, required: true, trim: true, lowercase: true },
    endpoint: { type: String, required: true, trim: true, maxlength: 300 },
    periodStart: { type: Date, required: true },
    requests: { type: Number, min: 0, default: 0, required: true },
    credits: { type: Number, min: 0, default: 0, required: true },
    successes: { type: Number, min: 0, default: 0, required: true },
    failures: { type: Number, min: 0, default: 0, required: true },
    lastRequestedAt: { type: Date },
  },
  { timestamps: true },
);

apiUsageSchema.index(
  { provider: 1, endpoint: 1, periodStart: 1 },
  { unique: true },
);

export const ApiUsage = defineModel<ApiUsageFields>("ApiUsage", apiUsageSchema);
