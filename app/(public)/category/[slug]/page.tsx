import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { NewsCard } from "@/components/public/news-card";
import { SectionHeading } from "@/components/public/section-heading";
import { listNewsByCategorySlug } from "@/repositories/news";
import { connection } from "next/server";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { category } = await listNewsByCategorySlug(slug, 1);
  return { title: category?.nameBn ?? category?.name ?? "বিভাগ" };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  const { category, items } = await listNewsByCategorySlug(slug, 30);
  if (!category) notFound();

  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
      <SectionHeading title={category.nameBn ?? category.name} />
      {items.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => <NewsCard key={item.slug} item={item} featured />)}
        </div>
      ) : <p className="py-20 text-center text-sm text-muted-foreground">এই বিভাগে এখনও সংবাদ নেই।</p>}
    </main>
  );
}
