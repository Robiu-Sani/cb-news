import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export type ContactMessageStatus = "unread" | "read" | "replied" | "archived";

interface ContactReplyFields {
  body: string;
  repliedBy: Types.ObjectId;
  repliedAt: Date;
}

export interface ContactMessageFields {
  name: string;
  email: string;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  user?: Types.ObjectId;
  replies: ContactReplyFields[];
  repliedAt?: Date;
  deletedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const contactMessageSchema = new Schema<ContactMessageFields>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    message: { type: String, required: true, trim: true, maxlength: 10000 },
    status: {
      type: String,
      enum: ["unread", "read", "replied", "archived"],
      default: "unread",
      required: true,
    },
    user: { type: Schema.Types.ObjectId, ref: "User" },
    replies: {
      type: [
        new Schema<ContactReplyFields>(
          {
            body: { type: String, required: true, trim: true, maxlength: 10000 },
            repliedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
            repliedAt: { type: Date, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    repliedAt: { type: Date },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);

contactMessageSchema.index({ status: 1, createdAt: -1 });
contactMessageSchema.index({ email: 1, createdAt: -1 });

export const ContactMessage = defineModel<ContactMessageFields>(
  "ContactMessage",
  contactMessageSchema,
);
