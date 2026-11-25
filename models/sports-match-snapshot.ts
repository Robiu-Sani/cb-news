import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";
import type { SportsMatchFields } from "@/models/sports-match";

export interface SportsMatchSnapshotFields
  extends Pick<
    SportsMatchFields,
    | "provider"
    | "providerEventId"
    | "sport"
    | "homeScore"
    | "awayScore"
    | "sourceStatus"
    | "isLiveFromSource"
    | "startsAt"
    | "sourceName"
  > {
  capturedAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const sportsMatchSnapshotSchema = new Schema<SportsMatchSnapshotFields>(
  {
    provider: { type: String, enum: ["thesportsdb", "manual"], required: true },
    providerEventId: { type: String, required: true, trim: true },
    sport: {
      type: String,
      enum: ["cricket", "football", "tennis", "other"],
      required: true,
    },
    homeScore: { type: String, trim: true },
    awayScore: { type: String, trim: true },
    sourceStatus: { type: String, trim: true },
    isLiveFromSource: { type: Boolean, required: true },
    startsAt: { type: Date, required: true },
    sourceName: { type: String, required: true, trim: true },
    capturedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

sportsMatchSnapshotSchema.index({
  providerEventId: 1,
  capturedAt: -1,
});

export const SportsMatchSnapshot = defineModel<SportsMatchSnapshotFields>(
  "SportsMatchSnapshot",
  sportsMatchSnapshotSchema,
);
