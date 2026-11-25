import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { NewsCard } from "@/components/public/news-card";
import { SectionHeading } from "@/components/public/section-heading";
import { listVisibleCategoryBranch } from "@/repositories/categories";
import { listPublishedNewsInCategories } from "@/repositories/news";
import { Types } from "mongoose";

export const metadata: Metadata = {
  title: "শিল্প ও বাণিজ্য",
  description: "বাংলাদেশের শিল্প, উৎপাদন, বাণিজ্য ও অবকাঠামো সংবাদ।",
};

export default async function IndustryPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  await connection();
  const { category: selectedSlug } = await searchParams;
  const { root, categories } = await listVisibleCategoryBranch("industry");
  if (!root) {
    return (
      <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
        <SectionHeading title="শিল্প ও বাণিজ্য" />
        <p className="py-16 text-center text-sm text-muted-foreground">
          শিল্প সংবাদ বিভাগটি এখনো প্রস্তুত নয়।
        </p>
      </main>
    );
  }

  const selected = categories.find((category) => category.slug === selectedSlug);
  const selectedIds = selected
    ? categories
        .filter((category) => {
          let parentId = category.parentCategory?.toString();
          while (parentId) {
            if (parentId === selected._id.toString()) return true;
            parentId = categories
              .find((candidate) => candidate._id.toString() === parentId)
              ?.parentCategory?.toString();
          }
          return category._id.equals(selected._id);
        })
        .map((category) => category._id)
    : selectedSlug
      ? []
      : categories.map((category) => category._id);

  let items: Awaited<ReturnType<typeof listPublishedNewsInCategories>> = [];
  let featured: Awaited<ReturnType<typeof listPublishedNewsInCategories>> = [];
  try {
    const categoryIds = selectedIds.map(
      (id) => new Types.ObjectId(id.toString()),
    );
    [items, featured] = await Promise.all([
      listPublishedNewsInCategories(categoryIds, { limit: 30 }),
      listPublishedNewsInCategories(categoryIds, {
        limit: 6,
        featuredOnly: true,
      }),
    ]);
  } catch (error) {
    console.error("[industry] Unable to load industry news", error);
  }

  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
      <SectionHeading title={selected?.nameBn ?? root.nameBn ?? root.name} />
      <nav className="mb-8 flex flex-wrap gap-2" aria-label="শিল্পের বিভাগ">
        <Link
          href="/industry"
          className={`rounded-full border px-4 py-2 text-sm ${!selectedSlug ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary"}`}
        >
          সব শিল্প
        </Link>
        {categories
          .filter((category) => !category._id.equals(root._id))
          .map((category) => (
            <Link
              key={category.slug}
              href={`/industry?category=${encodeURIComponent(category.slug)}`}
              className={`rounded-full border px-4 py-2 text-sm ${category.slug === selectedSlug ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary"}`}
            >
              {category.nameBn || category.name}
            </Link>
          ))}
      </nav>

      {featured.length > 0 ? (
        <section className="mb-10">
          <SectionHeading title="বিশেষ প্রতিবেদন" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((item) => (
              <NewsCard key={item.slug} item={item} featured />
            ))}
          </div>
        </section>
      ) : null}

      <SectionHeading title="সর্বশেষ শিল্প সংবাদ" />
      {items.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <NewsCard key={item.slug} item={item} featured />
          ))}
        </div>
      ) : (
        <p className="py-16 text-center text-sm text-muted-foreground">
          এই বিভাগে এখনো কোনো প্রকাশিত সংবাদ নেই।
        </p>
      )}
    </main>
  );
}
