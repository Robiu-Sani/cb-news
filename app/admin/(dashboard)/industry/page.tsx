import Link from "next/link";

import { requirePermission } from "@/lib/clerk";
import { connectToDatabase } from "@/lib/mongodb";
import { Category } from "@/models/category";

export default async function AdminIndustryPage() {
  await requirePermission("category.manage");
  await connectToDatabase();
  const categories = await Category.find({
    deletedAt: null,
  })
    .select("name nameBn slug parentCategory isActive isVisible order")
    .sort({ order: 1, _id: 1 })
    .lean()
    .exec();
  const root = categories.find(
    (category) => category.slug === "industry" && !category.parentCategory,
  );
  const children: typeof categories = [];
  if (root) {
    let parents = [root._id.toString()];
    while (parents.length) {
      const current = categories.filter((category) =>
        parents.includes(category.parentCategory?.toString() ?? ""),
      );
      children.push(...current);
      parents = current.map((category) => category._id.toString());
    }
  }

  return (
    <section className="mx-auto w-full max-w-5xl">
      <header className="mb-6">
        <p className="text-xs font-semibold tracking-[0.18em] text-primary">
          INDUSTRY MANAGEMENT
        </p>
        <h1 className="mt-2 text-3xl font-semibold">Industrial news</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Industrial topics use the existing hierarchical category system.
          Create unlimited custom categories or nested topics from Category
          Management; assign news to an industry topic in the news editor.
        </p>
        <Link
          className="mt-3 inline-block rounded-md border px-4 py-2 text-sm"
          href="/admin/categories"
        >
          Manage categories
        </Link>
        <Link
          className="ml-3 inline-block rounded-md border px-4 py-2 text-sm"
          href="/industry"
        >
          View public industry page
        </Link>
      </header>
      <section className="rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold">Industry category tree</h2>
        {root ? (
          <ul className="mt-4 space-y-2">
            {[root, ...children].map((category) => (
              <li
                key={category._id.toString()}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
              >
                <span>
                  {category.parentCategory ? "↳ " : ""}
                  <strong>{category.nameBn || category.name}</strong>
                  <span className="ml-2 text-xs text-muted-foreground">
                    /{category.slug}
                  </span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {!category.isActive
                    ? "Inactive"
                    : category.isVisible
                      ? "Visible"
                      : "Hidden"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            The industry root category has not been seeded. Run{" "}
            <code>npm run db:seed:categories</code>.
          </p>
        )}
      </section>
    </section>
  );
}
