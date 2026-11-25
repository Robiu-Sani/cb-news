import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export interface SubmissionWorkflowSettingsFields {
  key: "user-submissions";
  requireModeratorApproval: boolean;
  requireEditorApproval: boolean;
  updatedBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const submissionWorkflowSettingsSchema =
  new Schema<SubmissionWorkflowSettingsFields>(
    {
      key: {
        type: String,
        enum: ["user-submissions"],
        required: true,
      },
      requireModeratorApproval: {
        type: Boolean,
        required: true,
        default: true,
      },
      requireEditorApproval: {
        type: Boolean,
        required: true,
        default: true,
      },
      updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    },
    { timestamps: true },
  );

submissionWorkflowSettingsSchema.index({ key: 1 }, { unique: true });

export const SubmissionWorkflowSettings =
  defineModel<SubmissionWorkflowSettingsFields>(
    "SubmissionWorkflowSettings",
    submissionWorkflowSettingsSchema,
  );
