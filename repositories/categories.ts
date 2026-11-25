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

export async function listVisibleCategoryBranch(rootSlug: string) {
  await connectToDatabase();
  const visibleCategoryQuery = {
    isActive: true,
    isVisible: true,
    deletedAt: null,
  };
  const root = await Category.findOne({
    ...visibleCategoryQuery,
    slug: rootSlug,
    parentCategory: null,
  })
    .select("name nameBn slug description icon image parentCategory order")
    .lean()
    .exec();
  if (!root) return { root: null, categories: [] };

  const categories = [root];
  let parentIds = [root._id];
  while (parentIds.length) {
    const children = await Category.find({
      ...visibleCategoryQuery,
      parentCategory: { $in: parentIds },
    })
      .select("name nameBn slug description icon image parentCategory order")
      .sort({ order: 1, _id: 1 })
      .lean()
      .exec();
    categories.push(...children);
    parentIds = children.map((category) => category._id);
  }

  return { root, categories };
}
