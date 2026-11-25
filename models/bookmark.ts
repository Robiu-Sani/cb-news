import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export interface BookmarkFields {
  user: Types.ObjectId;
  news: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const bookmarkSchema = new Schema<BookmarkFields>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    news: {
      type: Schema.Types.ObjectId,
      ref: "News",
      required: true,
    },
  },
  { timestamps: true },
);

bookmarkSchema.index({ user: 1, news: 1 }, { unique: true });
bookmarkSchema.index({ user: 1, createdAt: -1 });

export const Bookmark = defineModel<BookmarkFields>("Bookmark", bookmarkSchema);
