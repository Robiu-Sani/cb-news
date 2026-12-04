"use client";

import Link from "next/link";
import { useState } from "react";
import Image from "next/image";
import type { ReactNode } from "react";

import { NewsCard } from "@/components/public/news-card";

type HomeNewsItem = {
  title: string;
  titleBn?: string;
  slug: string;
  description?: string;
  featuredImage?: string;
  publishedAt?: Date | string;
  category?: unknown;
};

type Cursor = { publishedAt: string; id: string } | null;

export function HomeNewsFeed({
  initialItems,
  initialCursor,
  advertisementSlot,
}: {
  initialItems: HomeNewsItem[];
  initialCursor: Cursor;
  advertisementSlot: ReactNode;
}) {
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const lead = items[0];
  const sidebarItems = items.slice(1, 5);
  const remainingItems = items.slice(5);

  async function loadMore() {
    if (!cursor || loading) return;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        limit: "20",
        afterPublishedAt: cursor.publishedAt,
        afterId: cursor.id,
      });
      const response = await fetch(`/api/news?${params}`, { cache: "no-store" });
      if (!response.ok) throw new Error("Could not load more news. Try again.");
      const result = (await response.json()) as {
        items: HomeNewsItem[];
        nextCursor: { publishedAt: string; id: string } | null;
      };
      setItems((current) => {
        const knownSlugs = new Set(current.map((item) => item.slug));
        return [...current, ...result.items.filter((item) => !knownSlugs.has(item.slug))];
      });
      setCursor(result.nextCursor);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load more news. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (!lead) {
    return (
      <section className="grid min-h-[360px] place-items-center text-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">সুস্পষ্ট সংবাদ</p>
          <h1 className="mt-3 text-3xl font-black">প্রচ্ছদ প্রস্তুত</h1>
          <p className="mt-3 text-sm text-muted-foreground">প্রকাশিত সংবাদ এখানে দেখা যাবে।</p>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="সর্বশেষ সংবাদ" className="mt-6">
      <div className="mb-5 flex items-end justify-between border-b pb-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">নিউজরুম থেকে</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">সর্বশেষ সংবাদ</h1>
        </div>
        <Link className="hidden text-sm font-semibold text-primary hover:underline sm:inline" href="/latest">
          সর্বশেষ সংবাদ দেখুন <span aria-hidden="true">→</span>
        </Link>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(300px,0.9fr)_minmax(0,1.35fr)]">
        <div className="order-1 min-w-0 overflow-hidden rounded xl border bg-card p-3 sm:p-5 lg:order-2">
          <NewsCard item={lead} featured />
        </div>
        <aside aria-label="আরও সর্বশেষ সংবাদ" className="order-2 min-w-0 rounded xl border bg-card p-4 sm:p-5 lg:order-1">
          <div className="mb-4 flex items-center justify-between border-b pb-3">
            <h2 className="font-bold">আরও শিরোনাম</h2>
            <span className="text-xs text-muted-foreground">{sidebarItems.length}টি সংবাদ</span>
          </div>
          <div className="space-y-4">
            {sidebarItems.map((item) => <NewsCard key={item.slug} item={item} />)}
          </div>
          {!sidebarItems.length ? <p className="text-sm text-muted-foreground">আরও সংবাদ এখানে দেখা যাবে।</p> : null}
          <Link className="mt-4 block text-sm font-semibold text-primary hover:underline" href="/latest">
            সব শিরোনাম দেখুন <span aria-hidden="true">→</span>
          </Link>
        </aside>
      </div>

      {remainingItems.length ? (
        <section aria-label="আরও সংবাদ" className="mt-8 overflow-hidden rounded xl border bg-card p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between border-b pb-3">
            <h2 className="font-bold">আরও সংবাদ</h2>
            <span className="text-xs text-muted-foreground">{remainingItems.length}টি সংবাদ</span>
          </div>
          <div className="home-more-news-marquee">
            <div className="home-more-news-marquee-track">
              {[0, 1].map((copy) => (
                <div
                  aria-hidden={copy === 1 ? true : undefined}
                  className="flex shrink-0 gap-3 pr-3"
                  inert={copy === 1}
                  key={copy}
                >
                  {remainingItems.map((item) => {
                    const category = item.category && typeof item.category === "object"
                      ? item.category as { name?: string; nameBn?: string }
                      : null;
                    const title = item.titleBn || item.title;
                    return (
                      <Link
                        aria-label={title}
                        className="group flex h-[112px] w-[min(300px,78vw)] shrink-0 overflow-hidden rounded lg border bg-background transition hover:border-primary/50 hover:bg-muted/40"
                        href={`/news/${item.slug}`}
                        key={`${copy}-${item.slug}`}
                      >
                        <div className="relative h-full w-[92px] shrink-0 bg-muted">
                          {item.featuredImage ? (
                            <Image alt="" className="object-cover" fill sizes="92px" src={item.featuredImage} />
                          ) : null}
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col justify-center p-3">
                          {category ? <span className="mb-1 truncate text-[10px] font-bold text-primary">{category.nameBn || category.name}</span> : null}
                          <h3 className="line-clamp-3 text-sm font-bold leading-snug group-hover:text-primary">{title}</h3>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {advertisementSlot}

      <div className="mt-8 flex flex-col items-center gap-3 border-t pt-6">
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        {cursor ? (
          <button
            className="inline-flex min-h-11 items-center justify-center rounded md bg-primary px-6 py-2 text-sm font-bold text-primary-foreground transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
            disabled={loading}
            onClick={loadMore}
            type="button"
          >
            {loading ? "লোড হচ্ছে…" : "আরও সংবাদ পড়ুন"}
          </button>
        ) : (
          <Link className="inline-flex min-h-11 items-center justify-center rounded md border px-6 py-2 text-sm font-bold transition hover:bg-muted" href="/latest">
            আরও সংবাদ পড়ুন
          </Link>
        )}
      </div>
    </section>
  );
}
