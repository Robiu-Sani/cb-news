import type { Metadata } from "next";

import { NewsCard } from "@/components/public/news-card";
import { SectionHeading } from "@/components/public/section-heading";
import { listPublishedNewsPage } from "@/repositories/news";
import { connection } from "next/server";

export const metadata: Metadata = { title: "সর্বশেষ সংবাদ" };
export const instant = false;

export default async function LatestPage() {
  await connection();
  let result: Awaited<ReturnType<typeof listPublishedNewsPage>> | null = null;
  try {
    result = await listPublishedNewsPage({ limit: 30 });
  } catch (error) {
    console.error("[public] latest news failed", error);
  }
  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
      <SectionHeading title="সর্বশেষ সংবাদ" />
      {result?.items.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {result.items.map((item) => <NewsCard key={item.slug} item={item} featured />)}
        </div>
      ) : <p className="py-20 text-center text-sm text-muted-foreground">এখনও কোনো সংবাদ প্রকাশিত হয়নি।</p>}
    </main>
  );
}
