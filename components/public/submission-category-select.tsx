"use client";

import { useMemo, useState } from "react";

type SubmissionCategoryOption = {
  id: string;
  name: string;
  nameBn: string;
  parentId: string | null;
};

export function SubmissionCategorySelect({
  categories,
}: {
  categories: SubmissionCategoryOption[];
}) {
  const [categoryId, setCategoryId] = useState("");
  const subcategories = useMemo(
    () => categories.filter((category) => category.parentId === categoryId),
    [categories, categoryId],
  );
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <label className="text-sm font-bold">
        বিভাগ
        <select
          className="mt-2 h-11 w-full rounded-lg border bg-card px-3"
          name="category"
          required
          value={categoryId}
          onChange={(event) => setCategoryId(event.currentTarget.value)}
        >
          <option value="">বিভাগ নির্বাচন করুন</option>
          {categories
            .filter((category) => !category.parentId)
            .map((category) => (
              <option key={category.id} value={category.id}>
                {category.nameBn || category.name}
              </option>
            ))}
        </select>
      </label>
      <label className="text-sm font-bold">
        উপবিভাগ (ঐচ্ছিক)
        <select
          className="mt-2 h-11 w-full rounded-lg border bg-card px-3"
          name="subCategory"
          disabled={!categoryId || subcategories.length === 0}
          defaultValue=""
        >
          <option value="">উপবিভাগ নির্বাচন করুন</option>
          {subcategories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.nameBn || category.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
