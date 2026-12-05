import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";

export interface ExternalNewsCacheMetadataFields {
  key: string;
  value: string;
  lockToken?: string;
  lockedUntil?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const externalNewsCacheMetadataSchema =
  new Schema<ExternalNewsCacheMetadataFields>(
    {
      key: { type: String, required: true },
      value: { type: String, required: true, default: "" },
      lockToken: { type: String, select: false },
      lockedUntil: { type: Date },
    },
    { timestamps: true },
  );

externalNewsCacheMetadataSchema.index(
  { key: 1 },
  { unique: true, name: "idx_external_news_meta_key" },
);

export const ExternalNewsCacheMetadata =
  defineModel<ExternalNewsCacheMetadataFields>(
    "ExternalNewsCacheMetadata",
    externalNewsCacheMetadataSchema,
  );
