"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { hashPassword, requireRole } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { ActivityLog } from "@/models/activity-log";
import { User } from "@/models/user";

const roleSchema = z.enum(["admin", "user"]);

export async function assignUserRole(formData: FormData) {
  await requireRole("admin");
  const role = roleSchema.parse(formData.get("role"));
  const userId = z.string().regex(/^[a-f\d]{24}$/i).parse(formData.get("userId"));

  await connectToDatabase();
  const target = await User.findOne({
    _id: userId,
    passwordHash: { $exists: true },
  }).exec();
  if (!target) throw new Error("User not found.");

  if (target.role === "admin" && role !== "admin") {
    const activeAdmins = await User.countDocuments({
      role: "admin",
      isActive: true,
    });
    if (activeAdmins <= 1) {
      throw new Error("At least one active administrator is required.");
    }
  }

  target.role = role;
  await target.save();
  revalidatePath("/admin");
}

const userInputSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  username: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().min(3).max(40).regex(/^[a-z0-9_.-]+$/i).optional()),
  role: roleSchema,
});

export async function createAdminUser(formData: FormData) {
  const { dbUser: actor } = await requireRole("admin");
  const input = userInputSchema.extend({
    password: z.string().min(10).max(128),
  }).parse({
    displayName: formData.get("displayName"),
    email: formData.get("email"),
    username: formData.get("username") || undefined,
    role: formData.get("role"),
    password: formData.get("password"),
  });
  await connectToDatabase();
  if (await User.exists({ email: input.email })) throw new Error("An account already uses this email.");
  if (input.username && await User.exists({ username: input.username })) throw new Error("That username is already taken.");
  const user = await User.create({
    displayName: input.displayName,
    email: input.email,
    username: input.username,
    passwordHash: hashPassword(input.password),
    role: input.role,
    isActive: true,
  });
  await ActivityLog.create({ actor: actor._id, action: "user.create", entityType: "User", entityId: user._id, summary: `Created ${input.role} account for ${input.email}.` });
  revalidatePath("/admin/users");
  redirect("/admin/users");
}

export async function updateAdminUser(id: string, formData: FormData) {
  const { dbUser: actor } = await requireRole("admin");
  const userId = z.string().regex(/^[a-f\d]{24}$/i).parse(id);
  const input = userInputSchema.parse({
    displayName: formData.get("displayName"),
    email: formData.get("email"),
    username: formData.get("username") || undefined,
    role: formData.get("role"),
  });
  await connectToDatabase();
  const target = await User.findOne({ _id: userId, deletedAt: null }).exec();
  if (!target) throw new Error("User not found.");
  if (target.role === "admin" && target.isActive && input.role !== "admin") {
    const activeAdmins = await User.countDocuments({ role: "admin", isActive: true, deletedAt: null });
    if (activeAdmins <= 1) throw new Error("You cannot remove the last active administrator.");
  }
  const duplicate = await User.findOne({ _id: { $ne: target._id }, $or: [{ email: input.email }, ...(input.username ? [{ username: input.username }] : [])] }).select("email username").lean().exec();
  if (duplicate?.email === input.email) throw new Error("An account already uses this email.");
  if (input.username && duplicate?.username === input.username) throw new Error("That username is already taken.");
  Object.assign(target, input);
  await target.save();
  await ActivityLog.create({ actor: actor._id, action: "user.update", entityType: "User", entityId: target._id, summary: `Updated account for ${target.email}.` });
  revalidatePath("/admin/users");
}

export async function setAdminUserBlocked(id: string, blocked: boolean) {
  const { dbUser: actor } = await requireRole("admin");
  const userId = z.string().regex(/^[a-f\d]{24}$/i).parse(id);
  await connectToDatabase();
  const target = await User.findOne({ _id: userId, deletedAt: null }).exec();
  if (!target) throw new Error("User not found.");
  if (blocked && target._id.toString() === actor._id.toString()) throw new Error("You cannot block your own account.");
  if (blocked && target.role === "admin" && target.isActive) {
    const activeAdmins = await User.countDocuments({ role: "admin", isActive: true, deletedAt: null });
    if (activeAdmins <= 1) throw new Error("At least one active administrator must remain.");
  }
  target.isActive = !blocked;
  await target.save();
  await ActivityLog.create({ actor: actor._id, action: blocked ? "user.block" : "user.unblock", entityType: "User", entityId: target._id, summary: `${blocked ? "Blocked" : "Unblocked"} account ${target.email}.` });
  revalidatePath("/admin/users");
}

export async function deleteAdminUser(id: string) {
  const { dbUser: actor } = await requireRole("admin");
  const userId = z.string().regex(/^[a-f\d]{24}$/i).parse(id);
  await connectToDatabase();
  const target = await User.findOne({ _id: userId, deletedAt: null }).exec();
  if (!target) throw new Error("User not found.");
  if (target._id.toString() === actor._id.toString()) throw new Error("You cannot delete your own account.");
  if (target.role === "admin" && target.isActive) {
    const activeAdmins = await User.countDocuments({ role: "admin", isActive: true, deletedAt: null });
    if (activeAdmins <= 1) throw new Error("At least one active administrator must remain.");
  }
  target.isActive = false;
  target.deletedAt = new Date();
  await target.save();
  await ActivityLog.create({ actor: actor._id, action: "user.delete", entityType: "User", entityId: target._id, summary: `Deleted account ${target.email}.` });
  revalidatePath("/admin/users");
  redirect("/admin/users");
}
