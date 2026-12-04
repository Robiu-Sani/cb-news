"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type {
  ExternalNewsKeyword,
  ExternalNewsListItem,
} from "@/repositories/external-news";

const pageSize = 30;

function formatPublishedAt(value: string | null): string {
  if (!value) return "";
  return new Intl.DateTimeFormat("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function ExternalNewsArchive({
  initialItems,
  initialHasMore,
  recommendedKeywords,
}: {
  initialItems: ExternalNewsListItem[];
  initialHasMore: boolean;
  recommendedKeywords: ExternalNewsKeyword[];
}) {
  const [items, setItems] = useState(initialItems);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState("");
  const [source, setSource] = useState("");
  const [date, setDate] = useState("");
  const [keyword, setKeyword] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [sources, setSources] = useState<string[]>([]);
  const loadLock = useRef(false);
  const hasMounted = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    async function loadOptions() {
      try {
        const [categoryResponse, sourceResponse] = await Promise.all([
          fetch("/api/public/external-news/categories"),
          fetch("/api/public/external-news/sources"),
        ]);
        if (!categoryResponse.ok || !sourceResponse.ok) {
          throw new Error("সংবাদ ফিল্টার লোড করা যায়নি।");
        }
        const [categoryPayload, sourcePayload] = await Promise.all([
          categoryResponse.json() as Promise<{ categories?: string[] }>,
          sourceResponse.json() as Promise<{ sources?: string[] }>,
        ]);
        setCategories(categoryPayload.categories ?? []);
        setSources(sourcePayload.sources ?? []);
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "সংবাদ ফিল্টার লোড করা যায়নি।",
        );
      }
    }

    void loadOptions();
  }, []);

  const loadPage = useCallback(async (requestedPage: number, reset: boolean) => {
    if (loadLock.current) return;
    loadLock.current = true;
    setLoading(true);
    setError("");

    const params = new URLSearchParams({
      page: String(requestedPage),
      limit: String(pageSize),
    });
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (category) params.set("category", category);
    if (source) params.set("source", source);
    if (date) params.set("date", date);
    if (keyword) params.set("keyword", keyword);

    try {
      const response = await fetch(`/api/public/external-news?${params}`, {
        cache: "no-store",
      });
      const payload: unknown = await response.json();
      if (!response.ok || !payload || typeof payload !== "object") {
        throw new Error("সংবাদ লোড করা যায়নি।");
      }
      const result = payload as {
        items?: ExternalNewsListItem[];
        hasMore?: boolean;
      };
      if (!Array.isArray(result.items) || typeof result.hasMore !== "boolean") {
        throw new Error("সংবাদ তালিকার উত্তর সঠিক নয়।");
      }

      setItems((current) => {
        if (reset) return result.items!;
        const ids = new Set(current.map((item) => item.articleId));
        return [
          ...current,
          ...result.items!.filter((item) => {
            if (ids.has(item.articleId)) return false;
            ids.add(item.articleId);
            return true;
          }),
        ];
      });
      setPage(requestedPage);
      setHasMore(result.hasMore);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "সংবাদ লোড করা যায়নি।",
      );
    } finally {
      setLoading(false);
      loadLock.current = false;
    }
  }, [category, date, debouncedSearch, keyword, source]);

  useEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      return;
    }
    void loadPage(1, true);
  }, [category, date, debouncedSearch, keyword, loadPage, source]);

  useEffect(() => {
    const element = sentinel.current;
    if (!element || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loading) {
          void loadPage(page + 1, false);
        }
      },
      { rootMargin: "300px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasMore, loading, loadPage, page]);

  return (
    <section aria-labelledby="external-news-archive-title">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <input
          className="h-11 rounded border bg-card px-3 text-sm"
          maxLength={100}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="শিরোনাম, উৎস বা কীওয়ার্ড খুঁজুন"
          value={search}
        />
        <button
          className="h-11 rounded border px-4 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 disabled:opacity-50 dark:text-blue-300 dark:hover:bg-blue-950"
          disabled={!search && !keyword && !category && !source && !date}
          onClick={() => {
            setSearch("");
            setKeyword("");
            setCategory("");
            setSource("");
            setDate("");
          }}
          type="button"
        >
          ফিল্টার মুছুন
        </button>
      </div>

      {recommendedKeywords.length ? (
        <div className="mt-4">
          <h2 className="text-sm font-bold">প্রস্তাবিত কীওয়ার্ড</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {recommendedKeywords.map(({ keyword: value, articleCount }) => (
              <button
                aria-pressed={keyword === value}
                className={`rounded border px-3 py-1.5 text-sm transition ${
                  keyword === value
                    ? "border-blue-700 bg-blue-700 text-white"
                    : "border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950"
                }`}
                key={value}
                onClick={() => setKeyword(keyword === value ? "" : value)}
                type="button"
              >
                {value} <span className="opacity-75">({articleCount})</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-5 grid gap-2 sm:grid-cols-3">
        <select
          aria-label="বিভাগ"
          className="h-10 rounded border bg-card px-3 text-sm"
          onChange={(event) => setCategory(event.target.value)}
          value={category}
        >
          <option value="">সব বিভাগ</option>
          {categories.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
        <select
          aria-label="উৎস"
          className="h-10 rounded border bg-card px-3 text-sm"
          onChange={(event) => setSource(event.target.value)}
          value={source}
        >
          <option value="">সব উৎস</option>
          {sources.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
        <select
          aria-label="প্রকাশের সময়"
          className="h-10 rounded border bg-card px-3 text-sm"
          onChange={(event) => setDate(event.target.value)}
          value={date}
        >
          <option value="">সব সময়</option>
          <option value="today">আজ</option>
          <option value="week">গত ৭ দিন</option>
          <option value="month">গত ৩০ দিন</option>
        </select>
      </div>

      {items.length ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article
              className="group flex overflow-hidden rounded border bg-card transition-colors hover:border-blue-300 dark:hover:border-blue-700"
              key={item.articleId}
            >
              {item.imageUrl ? (
                // Provider image hosts are dynamic; defer loading these thumbnails.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  alt=""
                  className="aspect-[4/3] h-full w-28 shrink-0 self-center object-cover sm:w-32"
                  loading="lazy"
                  src={item.imageUrl}
                />
              ) : (
                <div className="grid aspect-[4/3] w-28 shrink-0 self-center place-items-center bg-blue-50 text-xs font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300 sm:w-32">
                  সংবাদ
                </div>
              )}
              <div className="flex min-w-0 flex-1 flex-col justify-center p-3">
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                  {item.sourceName ?? "NewsData.io"}
                </p>
                <h2 className="mt-1 line-clamp-2 font-bold leading-6">
                  <a
                    className="transition-colors group-hover:text-blue-700 dark:group-hover:text-blue-300"
                    href={`/external-news/${encodeURIComponent(item.articleId)}`}
                  >
                    {item.title}
                  </a>
                </h2>
                {item.description ? (
                  <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground">
                    {item.description}
                  </p>
                ) : null}
                {item.pubDate ? (
                  <time className="mt-2 text-xs text-muted-foreground" dateTime={item.pubDate}>
                    {formatPublishedAt(item.pubDate)}
                  </time>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-6 rounded border bg-card p-5 text-sm text-muted-foreground">
          এই ফিল্টারে কোনো সংবাদ পাওয়া যায়নি।
        </p>
      )}

      {error ? <p className="mt-3 text-sm text-destructive" role="alert">{error}</p> : null}
      <div ref={sentinel} className="mt-5 min-h-8 text-center text-sm text-muted-foreground">
        {loading ? "লোড হচ্ছে…" : hasMore ? "আরও সংবাদ লোড হচ্ছে" : items.length ? "সব সংবাদ দেখা হয়েছে" : ""}
      </div>
    </section>
  );
}
