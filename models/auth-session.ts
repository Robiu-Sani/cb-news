import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export interface AuthSessionFields {
  user: Types.ObjectId;
  tokenHash: string;
  expiresAt: Date;
  createdAt?: Date;
}

const authSessionSchema = new Schema<AuthSessionFields>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
authSessionSchema.index({ user: 1, expiresAt: 1 });

export const AuthSession = defineModel<AuthSessionFields>(
  "AuthSession",
  authSessionSchema,
);
