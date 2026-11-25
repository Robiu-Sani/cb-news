"use server";

import { clerkClient } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireRole } from "@/lib/clerk";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/user";

const roleSchema = z.enum([
  "super-admin",
  "admin",
  "editor",
  "reporter",
  "moderator",
  "advertiser",
  "contributor",
]);

export async function assignUserRole(formData: FormData) {
  await requireRole("super-admin");
  const roleResult = roleSchema.safeParse(formData.get("role"));
  const clerkIdResult = z.string().min(1).safeParse(formData.get("clerkId"));

  if (!roleResult.success || !clerkIdResult.success) {
    throw new Error("Invalid role assignment.");
  }

  await connectToDatabase();
  const target = await User.findOne({ clerkId: clerkIdResult.data }).exec();
  if (!target) throw new Error("User not found.");

  if (target.role === "super-admin" && roleResult.data !== "super-admin") {
    const superAdminCount = await User.countDocuments({
      role: "super-admin",
      isActive: true,
    });
    if (superAdminCount <= 1) {
      throw new Error("At least one active super-admin is required.");
    }
  }

  target.role = roleResult.data;
  await target.save();

  const client = await clerkClient();
  const clerkUser = await client.users.getUser(clerkIdResult.data);
  await client.users.updateUser(clerkIdResult.data, {
    publicMetadata: {
      ...clerkUser.publicMetadata,
      role: roleResult.data,
    },
  });

  revalidatePath("/admin");
}
