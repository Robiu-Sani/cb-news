"use client";

import Link from "next/link";
import { useState } from "react";

import type {
  ExternalNewsKeyword,
  ExternalNewsListItem,
} from "@/repositories/external-news";

function formatPublishedAt(value: string | null): string {
  if (!value) return "";
  return new Intl.DateTimeFormat("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function NewsChoice({
  item,
  selected,
  onSelect,
}: {
  item: ExternalNewsListItem;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      aria-pressed={selected}
      className={`flex w-full items-center gap-3 rounded border p-2 text-left transition-colors ${
        selected
          ? "border-blue-700 bg-blue-50 dark:bg-blue-950"
          : "border-border bg-card hover:border-blue-300 dark:hover:border-blue-700"
      }`}
      onClick={onSelect}
      type="button"
    >
      {item.imageUrl ? (
        // Provider image hosts are dynamic; defer loading these thumbnails.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          className="aspect-[4/3] w-16 shrink-0 rounded object-cover"
          loading="lazy"
          src={item.imageUrl}
        />
      ) : (
        <span className="grid aspect-[4/3] w-16 shrink-0 place-items-center rounded bg-blue-50 text-xs font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
          সংবাদ
        </span>
      )}
      <span className="min-w-0">
        <span className="block line-clamp-2 text-sm font-bold leading-5">{item.title}</span>
        <span className="mt-1 block truncate text-xs text-muted-foreground">
          {item.sourceName ?? "NewsData.io"}
        </span>
      </span>
    </button>
  );
}

function MoreNewsCard({ item }: { item: ExternalNewsListItem }) {
  return (
    <article className="flex overflow-hidden rounded border bg-card">
      {item.imageUrl ? (
        // Provider image hosts are dynamic; defer loading these thumbnails.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          className="aspect-[4/3] w-28 shrink-0 self-center object-cover sm:w-36"
          loading="lazy"
          src={item.imageUrl}
        />
      ) : (
        <span className="grid aspect-[4/3] w-28 shrink-0 self-center place-items-center bg-blue-50 text-xs font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300 sm:w-36">
          সংবাদ
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col justify-center p-3">
        <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">
          {item.sourceName ?? "NewsData.io"}
        </p>
        <h3 className="mt-1 line-clamp-2 font-bold leading-5">
          <Link
            className="hover:text-blue-700 dark:hover:text-blue-300"
            href={`/external-news/${encodeURIComponent(item.articleId)}`}
          >
            {item.title}
          </Link>
        </h3>
        {item.pubDate ? (
          <time className="mt-2 text-xs text-muted-foreground" dateTime={item.pubDate}>
            {formatPublishedAt(item.pubDate)}
          </time>
        ) : null}
      </div>
    </article>
  );
}

export function ExternalNewsSection({
  initialItems,
  recommendedKeywords,
}: {
  initialItems: ExternalNewsListItem[];
  recommendedKeywords: ExternalNewsKeyword[];
}) {
  const [selectedId, setSelectedId] = useState(
    initialItems.find((item) => item.imageUrl)?.articleId ?? initialItems[0]?.articleId ?? "",
  );
  const [selectedKeyword, setSelectedKeyword] = useState(
    recommendedKeywords[0]?.keyword ?? "",
  );

  const defaultFeatured =
    initialItems.find((item) => item.imageUrl) ??
    initialItems[0];
  const featured =
    initialItems.find((item) => item.articleId === selectedId) ??
    defaultFeatured;
  const sideItems = defaultFeatured
    ? initialItems.filter((item) => item.articleId !== defaultFeatured.articleId)
    : [];
  const leftItems = sideItems.slice(0, 5);
  const rightItems = sideItems.slice(5, 10);
  const cardItems = sideItems.slice(10, 14);
  const marqueeItems = sideItems.slice(14, 22);
  const moreItems = sideItems.slice(22);
  const relatedItems = initialItems.filter((item) =>
    selectedKeyword &&
    item.articleId !== featured?.articleId &&
    item.keywords.some((value) => value.toLocaleLowerCase() === selectedKeyword.toLocaleLowerCase()),
  );
  const moreRelatedItems = moreItems.filter((item) =>
    selectedKeyword &&
    item.keywords.some((value) => value.toLocaleLowerCase() === selectedKeyword.toLocaleLowerCase()),
  );

  return (
    <section className="mt-12" aria-labelledby="external-news-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-blue-700 dark:text-blue-300">
            আন্তর্জাতিক সংবাদ
          </p>
          <h2 id="external-news-title" className="mt-2 text-2xl font-black">
            বিশ্ব সংবাদ
          </h2>
        </div>
        <Link
          className="inline-flex h-10 items-center rounded bg-blue-700 px-4 text-sm font-bold text-white transition-colors hover:bg-blue-800"
          href="/external-news"
        >
          সব সংবাদ দেখুন
        </Link>
      </div>

      {featured ? (
        <>
          <div className="mt-5 grid gap-4 lg:grid-cols-4">
            <div className="space-y-2">
              <h3 className="px-1 text-sm font-bold">পছন্দ করে পড়ুন</h3>
              {leftItems.map((item) => (
                <NewsChoice
                  item={item}
                  key={item.articleId}
                  onSelect={() => setSelectedId(item.articleId)}
                  selected={item.articleId === featured.articleId}
                />
              ))}
            </div>

            <article className="overflow-hidden rounded border bg-card lg:col-span-2">
              <Link
                className="block"
                href={`/external-news/${encodeURIComponent(featured.articleId)}`}
              >
                {featured.imageUrl ? (
                  // Provider image hosts are dynamic; defer loading these thumbnails.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt=""
                    className="aspect-[16/9] w-full object-cover"
                    loading="lazy"
                    src={featured.imageUrl}
                  />
                ) : (
                  <div className="grid aspect-[16/9] place-items-center bg-blue-50 font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    বিশ্ব সংবাদ
                  </div>
                )}
                <div className="p-4 sm:p-5">
                  <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                    {featured.sourceName ?? "NewsData.io"}
                  </p>
                  <h3 className="mt-2 text-xl font-black leading-8 transition-colors hover:text-blue-700 dark:hover:text-blue-300 sm:text-2xl">
                    {featured.title}
                  </h3>
                  {featured.description ? (
                    <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">
                      {featured.description}
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>{formatPublishedAt(featured.pubDate)}</span>
                    <span className="font-bold text-blue-700 dark:text-blue-300">
                      বিস্তারিত ও মূল সংবাদ পড়ুন
                    </span>
                  </div>
                </div>
              </Link>
            </article>

            <div className="space-y-2">
              <h3 className="px-1 text-sm font-bold">আরও সংবাদ বেছে নিন</h3>
              {rightItems.map((item) => (
                <NewsChoice
                  item={item}
                  key={item.articleId}
                  onSelect={() => setSelectedId(item.articleId)}
                  selected={item.articleId === featured.articleId}
                />
              ))}
            </div>
          </div>

          {cardItems.length ? (
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {cardItems.map((item) => <MoreNewsCard item={item} key={item.articleId} />)}
            </div>
          ) : null}

          {marqueeItems.length > 1 ? (
            <div className="external-news-marquee mt-6 overflow-hidden rounded border bg-card py-3">
              <div aria-label="আরও বিশ্ব সংবাদ" className="external-news-marquee-track flex w-max gap-3">
                <div className="flex shrink-0 gap-3">
                  {marqueeItems.map((item) => (
                    <div className="w-72" key={item.articleId}>
                      <MoreNewsCard item={item} />
                    </div>
                  ))}
                </div>
                <div aria-hidden="true" className="flex shrink-0 gap-3">
                  {marqueeItems.map((item) => (
                    <div className="w-72" key={`${item.articleId}-duplicate`}>
                      <MoreNewsCard item={item} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          <section className="mt-10 grid gap-6 border-t pt-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
            <div>
              <h3 className="text-xl font-black">আরও বিশ্ব সংবাদ</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                কীওয়ার্ড বেছে নিলে সেই বিষয়ে নতুন সংবাদ দেখুন।
              </p>
              {recommendedKeywords.length ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {recommendedKeywords.slice(0, 12).map(({ keyword, articleCount }) => (
                    <button
                      aria-pressed={selectedKeyword === keyword}
                      className={`rounded border px-3 py-1.5 text-sm transition ${
                        selectedKeyword === keyword
                          ? "border-blue-700 bg-blue-700 text-white"
                          : "border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950"
                      }`}
                      key={keyword}
                      onClick={() => setSelectedKeyword(keyword)}
                      type="button"
                    >
                      {keyword} <span className="opacity-75">({articleCount})</span>
                    </button>
                  ))}
                </div>
              ) : null}
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {moreRelatedItems.map((item) => (
                  <MoreNewsCard item={item} key={item.articleId} />
                ))}
                {!moreRelatedItems.length ? (
                  <p className="rounded border bg-card p-4 text-sm text-muted-foreground sm:col-span-2">
                    এই কীওয়ার্ডে আরও সংবাদ নেই। অন্য একটি কীওয়ার্ড বেছে নিন।
                  </p>
                ) : null}
              </div>
            </div>
            <aside aria-live="polite">
              <h3 className="text-xl font-black">
                {selectedKeyword ? `“${selectedKeyword}” সম্পর্কিত সংবাদ` : "সম্পর্কিত সংবাদ"}
              </h3>
              <div className="mt-4 space-y-3">
                {relatedItems.slice(0, 5).map((item) => (
                  <MoreNewsCard item={item} key={item.articleId} />
                ))}
                {!relatedItems.length ? (
                  <p className="rounded border bg-card p-4 text-sm text-muted-foreground">
                    এই কীওয়ার্ডে সম্পর্কিত সংবাদ পাওয়া যায়নি।
                  </p>
                ) : null}
              </div>
            </aside>
          </section>
        </>
      ) : (
        <p className="mt-5 rounded border bg-card p-5 text-sm text-muted-foreground">
          এখনো কোনো বিশ্ব সংবাদ সংরক্ষিত নেই।
        </p>
      )}
    </section>
  );
}
