import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";

export type SportCategory = "cricket" | "football" | "tennis" | "other";

export interface SportsMatchFields {
  provider: "thesportsdb" | "manual";
  providerEventId: string;
  sport: SportCategory;
  eventName: string;
  league: string;
  season?: string;
  round?: string;
  homeTeam: string;
  awayTeam: string;
  homeScore?: string;
  awayScore?: string;
  sourceStatus?: string;
  isLiveFromSource: boolean;
  startsAt: Date;
  venue?: string;
  country?: string;
  sourceName: string;
  sourceUrl?: string;
  fetchedAt: Date;
  expiresAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const sportsMatchSchema = new Schema<SportsMatchFields>(
  {
    provider: {
      type: String,
      enum: ["thesportsdb", "manual"],
      required: true,
    },
    providerEventId: { type: String, required: true, trim: true, maxlength: 120 },
    sport: {
      type: String,
      enum: ["cricket", "football", "tennis", "other"],
      required: true,
    },
    eventName: { type: String, required: true, trim: true, maxlength: 220 },
    league: { type: String, required: true, trim: true, maxlength: 160 },
    season: { type: String, trim: true, maxlength: 80 },
    round: { type: String, trim: true, maxlength: 80 },
    homeTeam: { type: String, required: true, trim: true, maxlength: 160 },
    awayTeam: { type: String, required: true, trim: true, maxlength: 160 },
    homeScore: { type: String, trim: true, maxlength: 80 },
    awayScore: { type: String, trim: true, maxlength: 80 },
    sourceStatus: { type: String, trim: true, maxlength: 80 },
    isLiveFromSource: { type: Boolean, required: true, default: false },
    startsAt: { type: Date, required: true },
    venue: { type: String, trim: true, maxlength: 160 },
    country: { type: String, trim: true, maxlength: 120 },
    sourceName: { type: String, required: true, trim: true, maxlength: 160 },
    sourceUrl: { type: String, trim: true },
    fetchedAt: { type: Date, required: true },
    expiresAt: { type: Date },
  },
  { timestamps: true },
);

sportsMatchSchema.index(
  { provider: 1, providerEventId: 1 },
  { unique: true },
);
sportsMatchSchema.index({ sport: 1, startsAt: 1 });
sportsMatchSchema.index({ isLiveFromSource: 1, fetchedAt: -1 });
sportsMatchSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, partialFilterExpression: { provider: "thesportsdb" } },
);

export const SportsMatch = defineModel<SportsMatchFields>(
  "SportsMatch",
  sportsMatchSchema,
);
