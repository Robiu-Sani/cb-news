import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export interface ActivityLogFields {
  actor?: Types.ObjectId;
  action: string;
  entityType: string;
  entityId?: Types.ObjectId;
  summary: string;
  details?: Record<string, unknown>;
  createdAt?: Date;
  updatedAt?: Date;
}

const activityLogSchema = new Schema<ActivityLogFields>(
  {
    actor: { type: Schema.Types.ObjectId, ref: "User" },
    action: { type: String, required: true, trim: true, maxlength: 100 },
    entityType: { type: String, required: true, trim: true, maxlength: 100 },
    entityId: { type: Schema.Types.ObjectId },
    summary: { type: String, required: true, trim: true, maxlength: 500 },
    details: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);

activityLogSchema.index({ actor: 1, createdAt: -1 });
activityLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });

export const ActivityLog = defineModel<ActivityLogFields>(
  "ActivityLog",
  activityLogSchema,
);
