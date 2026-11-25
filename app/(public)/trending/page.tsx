import type { Metadata } from "next";

import { NewsCard } from "@/components/public/news-card";
import { SectionHeading } from "@/components/public/section-heading";
import { listNewsFlags } from "@/repositories/news";
import { connection } from "next/server";

export const metadata: Metadata = { title: "জনপ্রিয় সংবাদ" };
export const instant = false;

export default async function TrendingPage() {
  await connection();
  let items: Awaited<ReturnType<typeof listNewsFlags>> = [];
  try {
    items = await listNewsFlags({ isTrending: true, limit: 30 });
  } catch (error) {
    console.error("[public] trending news failed", error);
  }
  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
      <SectionHeading title="জনপ্রিয় সংবাদ" />
      {items.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => <NewsCard key={item.slug} item={item} featured />)}
        </div>
      ) : <p className="py-20 text-center text-sm text-muted-foreground">এখনও কোনো জনপ্রিয় সংবাদ নেই।</p>}
    </main>
  );
}
