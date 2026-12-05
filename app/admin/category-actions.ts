"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";

import { requirePermission } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { createCategorySchema } from "@/validators/category";
import { Category } from "@/models/category";
import { ActivityLog } from "@/models/activity-log";

function categoryInput(formData: FormData) {
  return createCategorySchema.parse({
    name: formData.get("name"),
    nameBn: formData.get("nameBn"),
    slug: formData.get("slug"),
    description: formData.get("description") || undefined,
    icon: formData.get("icon") || undefined,
    image: formData.get("image") || undefined,
    parentCategory: formData.get("parentCategory") || null,
    order: Number(formData.get("order") || 0),
    isActive: formData.get("isActive") === "on",
    isVisible: formData.get("isVisible") === "on",
    seo: {
      title: formData.get("seoTitle") || undefined,
      description: formData.get("seoDescription") || undefined,
      keywords: String(formData.get("seoKeywords") ?? "")
        .split(",").map((value) => value.trim()).filter(Boolean),
    },
  });
}

export async function createCategory(formData: FormData) {
  const { dbUser } = await requirePermission("category.manage");
  await connectToDatabase();
  const category = await Category.create(categoryInput(formData));
  await ActivityLog.create({
    actor: dbUser._id,
    action: "category.create",
    entityType: "Category",
    entityId: category._id,
    summary: `Created category "${category.nameBn}".`,
  });
  revalidatePath("/admin/categories");
  revalidatePath("/admin/news");
  revalidatePath("/");
}

export async function updateCategory(id: string, formData: FormData) {
  const { dbUser } = await requirePermission("category.manage");
  await connectToDatabase();
  const category = await Category.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: categoryInput(formData) },
    { returnDocument: "after", runValidators: true },
  ).exec();
  if (!category) throw new Error("Category not found.");
  await ActivityLog.create({
    actor: dbUser._id,
    action: "category.update",
    entityType: "Category",
    entityId: category._id,
    summary: `Updated category "${category.nameBn}".`,
  });
  revalidatePath("/admin/categories");
  revalidatePath("/admin/news");
  revalidatePath("/");
}

export async function deleteCategory(id: string) {
  const { dbUser } = await requirePermission("category.manage");
  await connectToDatabase();
  const category = await Category.findById(id).exec();
  if (!category) throw new Error("Category not found.");
  const childCount = await Category.countDocuments({ parentCategory: id, deletedAt: null });
  if (childCount) throw new Error("Move or delete child categories first.");
  await Category.updateOne(
    { _id: id },
    { $set: { isActive: false, isVisible: false, deletedAt: new Date() } },
  ).exec();
  await ActivityLog.create({
    actor: dbUser._id,
    action: "category.archive",
    entityType: "Category",
    entityId: new Types.ObjectId(id),
    summary: `Archived category "${category.nameBn}".`,
  });
  revalidatePath("/admin/categories");
  revalidatePath("/");
}
