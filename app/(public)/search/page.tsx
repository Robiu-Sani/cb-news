import type { Metadata } from "next";

import { NewsCard } from "@/components/public/news-card";
import { SectionHeading } from "@/components/public/section-heading";
import { searchPublishedNews } from "@/repositories/news";
import { connection } from "next/server";

export const metadata: Metadata = { title: "খোঁজ করুন" };
export const instant = false;

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await connection();
  const { q = "" } = await searchParams;
  const items = q ? await searchPublishedNews(q, 30) : [];

  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
      <SectionHeading title={q ? `“${q}” এর ফলাফল` : "খোঁজ করুন"} />
      <form action="/search" className="mb-8 flex gap-2">
        <input name="q" defaultValue={q} placeholder="সংবাদ খুঁজুন" className="h-12 min-w-0 flex-1 rounded-lg border bg-card px-4" />
        <button className="h-12 rounded-lg bg-primary px-5 text-sm font-bold text-primary-foreground" type="submit">খুঁজুন</button>
      </form>
      {q ? items.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => <NewsCard key={item.slug} item={item} featured />)}
        </div>
      ) : <p className="py-20 text-center text-sm text-muted-foreground">কোনো ফলাফল পাওয়া যায়নি।</p> : null}
    </main>
  );
}
