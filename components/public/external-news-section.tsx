"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { externalNewsProviderCatalog } from "@/lib/external-news/catalog";
import type { ExternalNewsListItem } from "@/repositories/external-news";

const pageSize = 8;

function formatPublishedAt(value: Date | string): string {
  return new Intl.DateTimeFormat("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function ExternalNewsSection({
  initialItems,
  initialCursor,
}: {
  initialItems: ExternalNewsListItem[];
  initialCursor: string | null;
}) {
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [provider, setProvider] = useState("");
  const [queryInput, setQueryInput] = useState("");
  const [activeFilters, setActiveFilters] = useState({
    provider: "",
    query: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadPage({
    nextCursor,
    nextProvider,
    nextQuery,
    append,
    demand,
  }: {
    nextCursor?: string;
    nextProvider: string;
    nextQuery: string;
    append: boolean;
    demand?: boolean;
  }) {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ limit: String(pageSize) });
    if (nextProvider) params.set("provider", nextProvider);
    if (nextQuery) params.set("q", nextQuery);
    if (nextCursor) params.set("cursor", nextCursor);
    if (demand) params.set("demand", "more");

    try {
      const response = await fetch(`/api/public/external-news?${params}`, {
        cache: "no-store",
      });
      const payload: unknown = await response.json();
      if (!response.ok || typeof payload !== "object" || payload === null) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "External news could not be loaded.";
        throw new Error(message);
      }

      const result = payload as {
        items: ExternalNewsListItem[];
        nextCursor: string | null;
        warnings?: string[];
      };
      setItems((current) => {
        if (!append) return result.items;
        const knownIds = new Set(current.map((item) => item._id));
        return [
          ...current,
          ...result.items.filter((item) => {
            if (knownIds.has(item._id)) return false;
            knownIds.add(item._id);
            return true;
          }),
        ];
      });
      setCursor(result.nextCursor);
      setActiveFilters({ provider: nextProvider, query: nextQuery });
      if (Array.isArray(result.warnings) && result.warnings.length) {
        setError(result.warnings.join(" "));
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "External news could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }

  function applyFilters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void loadPage({
      nextProvider: provider,
      nextQuery: queryInput.trim(),
      append: false,
    });
  }

  return (
    <section className="mt-12" aria-labelledby="external-news-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-primary">
            আন্তর্জাতিক সংবাদ
          </p>
          <h2 id="external-news-title" className="mt-2 text-2xl font-black">
            বহিরাগত সংবাদ
          </h2>
        </div>
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={applyFilters}
        >
          <label className="sr-only" htmlFor="external-news-provider">
            Provider
          </label>
          <select
            className="h-10 rounded-lg border bg-card px-3 text-sm"
            id="external-news-provider"
            onChange={(event) => setProvider(event.target.value)}
            value={provider}
          >
            <option value="">সব উৎস</option>
            {externalNewsProviderCatalog.map((provider) => (
              <option key={provider.key} value={provider.key}>
                {provider.name}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="external-news-query">
            Search external news
          </label>
          <input
            className="h-10 w-40 rounded-lg border bg-card px-3 text-sm sm:w-52"
            id="external-news-query"
            maxLength={100}
            onChange={(event) => setQueryInput(event.target.value)}
            placeholder="সংবাদ খুঁজুন"
            value={queryInput}
          />
          <Button disabled={loading} size="sm" type="submit">
            খুঁজুন
          </Button>
        </form>
      </div>

      {items.length ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => (
            <article
              className="flex min-h-44 flex-col rounded-xl border bg-card p-4"
              key={item._id}
            >
              <p className="text-xs font-semibold text-primary">
                {item.sourceName}
                <span className="text-muted-foreground">
                  {" "}
                  ·{" "}
                  {externalNewsProviderCatalog.find(
                    (provider) => provider.key === item.provider,
                  )?.name ?? item.provider}
                </span>
              </p>
              <h3 className="mt-2 line-clamp-3 font-bold leading-6">
                <a
                  className="hover:text-primary"
                  href={item.originalUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {item.title}
                </a>
              </h3>
              {item.summary ? (
                <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">
                  {item.summary}
                </p>
              ) : null}
              <time
                className="mt-auto pt-4 text-xs text-muted-foreground"
                dateTime={new Date(item.publishedAt).toISOString()}
              >
                {formatPublishedAt(item.publishedAt)}
              </time>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-5 rounded-xl border bg-card p-5 text-sm text-muted-foreground">
          {activeFilters.provider || activeFilters.query
            ? "এই ফিল্টারে কোনো সংবাদ পাওয়া যায়নি।"
            : "কোনো ক্যাশ করা বহিরাগত সংবাদ নেই।"}
        </p>
      )}

      {error ? (
        <p className="mt-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="mt-5 text-center">
        <Button
          disabled={loading}
          onClick={() =>
            void loadPage({
              nextCursor: cursor ?? undefined,
              nextProvider: activeFilters.provider,
              nextQuery: activeFilters.query,
              append: Boolean(cursor),
              demand: true,
            })
          }
          variant="outline"
        >
          {loading ? "লোড হচ্ছে…" : "আরও সংবাদ"}
        </Button>
      </div>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        সংক্ষিপ্ত শিরোনাম ও বিবরণ; মূল প্রকাশকের লিংকে সম্পূর্ণ সংবাদ পড়ুন।
      </p>
    </section>
  );
}
