import "server-only";

import { connectToDatabase } from "@/lib/mongodb";
import { Category } from "@/models/category";

export async function listVisibleCategories() {
  await connectToDatabase();

  return Category.find({
    isActive: true,
    isVisible: true,
    deletedAt: null,
  })
    .select(
      "name nameBn slug description icon image parentCategory order seo",
    )
    .sort({ parentCategory: 1, order: 1, _id: 1 })
    .lean()
    .exec();
}
