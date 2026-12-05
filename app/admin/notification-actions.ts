"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";

import { requireAuth } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { Notification } from "@/models/notification";

export async function markNotificationRead(id: string) {
  const { dbUser } = await requireAuth();
  if (!Types.ObjectId.isValid(id)) throw new Error("Invalid notification ID.");
  await connectToDatabase();
  const notification = await Notification.findOneAndUpdate(
    { _id: id, user: dbUser._id, readAt: null },
    { $set: { readAt: new Date() } },
    { returnDocument: "after" },
  ).exec();
  if (!notification) throw new Error("Notification not found or already read.");
  revalidatePath("/admin/notifications");
}
