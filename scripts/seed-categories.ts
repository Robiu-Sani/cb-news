import mongoose from "mongoose";

import { initialCategories } from "@/constants/initial-categories";
import { connectToDatabase } from "@/lib/mongodb";
import { Category } from "@/models/category";

async function seedCategories(): Promise<void> {
  try {
    await connectToDatabase();
    await Category.init();

    const rootCategories = initialCategories.filter(
      (category) => !category.parentSeedKey,
    );
    const childCategories = initialCategories.filter(
      (category) => category.parentSeedKey,
    );

    const rootResult = await Category.bulkWrite(
      rootCategories.map(({ seedKey, ...fields }) => ({
        updateOne: {
          filter: { seedKey },
          update: { $setOnInsert: { ...fields, seedKey, parentCategory: null } },
          upsert: true,
        },
      })),
      { ordered: true },
    );

    const rootSeedKeys = rootCategories.map(({ seedKey }) => seedKey);
    const persistedRoots = await Category.find({
      seedKey: { $in: rootSeedKeys },
    })
      .select("_id seedKey")
      .lean()
      .exec();
    const rootIds = new Map(
      persistedRoots.flatMap((category) =>
        category.seedKey ? [[category.seedKey, category._id] as const] : [],
      ),
    );

    const childOperations = childCategories.map(({ parentSeedKey, ...fields }) => {
      const parentCategory = parentSeedKey
        ? rootIds.get(parentSeedKey)
        : undefined;
      if (!parentCategory) {
        throw new Error(`Missing seeded parent category: ${parentSeedKey}`);
      }

      return {
        updateOne: {
          filter: { seedKey: fields.seedKey },
          update: {
            $setOnInsert: {
              ...fields,
              parentCategory,
            },
          },
          upsert: true,
        },
      };
    });

    const childResult = await Category.bulkWrite(childOperations, {
      ordered: true,
    });

    console.info(
      `Category seed complete: ${rootResult.upsertedCount} roots and ${childResult.upsertedCount} subcategories inserted.`,
    );
  } finally {
    await mongoose.disconnect();
  }
}

seedCategories().catch((error: unknown) => {
  console.error("Category seed failed.", error);
  process.exitCode = 1;
});
