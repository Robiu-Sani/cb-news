import "server-only";

import { Schema, Types } from "mongoose";

import { defineModel } from "@/models/model";

export interface MenuItemFields {
  label: string;
  labelBn?: string;
  href: string;
  order: number;
  isVisible: boolean;
  isExternal: boolean;
  children?: MenuItemFields[];
}

export interface MenuFields {
  key: string;
  title: string;
  items: MenuItemFields[];
  isActive: boolean;
  updatedBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const menuItemSchema = new Schema<MenuItemFields>(
  {
    label: { type: String, required: true, trim: true, maxlength: 100 },
    labelBn: { type: String, trim: true, maxlength: 120 },
    href: { type: String, required: true, trim: true, maxlength: 500 },
    order: { type: Number, min: 0, default: 0, required: true },
    isVisible: { type: Boolean, default: true, required: true },
    isExternal: { type: Boolean, default: false, required: true },
  },
  { _id: false },
);
menuItemSchema.add({
  children: { type: [menuItemSchema], default: [] },
});

const menuSchema = new Schema<MenuFields>(
  {
    key: { type: String, required: true, trim: true, lowercase: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    items: { type: [menuItemSchema], default: [] },
    isActive: { type: Boolean, default: true, required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

menuSchema.index({ key: 1 }, { unique: true });

export const Menu = defineModel<MenuFields>("Menu", menuSchema);
