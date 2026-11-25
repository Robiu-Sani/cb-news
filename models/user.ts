import "server-only";

import { Schema } from "mongoose";

import { defineModel } from "@/models/model";

export type UserRole = "reader" | "reporter" | "editor" | "admin";

export interface UserFields {
  clerkId: string;
  email?: string;
  displayName: string;
  username?: string;
  avatarUrl?: string;
  role: UserRole;
  isActive: boolean;
  deletedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const userSchema = new Schema<UserFields>(
  {
    clerkId: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    displayName: { type: String, required: true, trim: true, maxlength: 120 },
    username: { type: String, trim: true, lowercase: true, maxlength: 40 },
    avatarUrl: { type: String, trim: true },
    role: {
      type: String,
      enum: ["reader", "reporter", "editor", "admin"],
      default: "reader",
      required: true,
    },
    isActive: { type: Boolean, default: true, required: true },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);

userSchema.index({ clerkId: 1 }, { unique: true });
userSchema.index({ email: 1 }, { unique: true, sparse: true });
userSchema.index({ username: 1 }, { unique: true, sparse: true });
userSchema.index({ role: 1, isActive: 1 });

export const User = defineModel<UserFields>("User", userSchema);
