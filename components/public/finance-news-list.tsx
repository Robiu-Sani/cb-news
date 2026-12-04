"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { FinanceNewsItem } from "@/lib/finance-news";

const filters = ["সব সংবাদ", "CNBC · Market Insider", "CNBC · Investing", "Yahoo Finance · AAPL, MSFT, NVDA, TSLA", "Yahoo Finance · AAPL"];

function formatDate(value: string | null) {
  if (!value) return "তারিখ অনুপলব্ধ";
  return new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function Story({ item }: { item: FinanceNewsItem }) {
  return (
    <article className="group border-b border-border/70 py-5 last:border-b-0">
      <p className="text-xs font-bold text-primary">{item.feed} <span className="px-1 text-muted-foreground">·</span> {formatDate(item.publishedAt)}</p>
      <h2 className="mt-2 text-lg font-extrabold leading-7 group-hover:text-primary sm:text-xl">
        <a href={item.url} target="_blank" rel="noreferrer">{item.title}</a>
      </h2>
      {item.description ? <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">{item.description}</p> : null}
      <a className="mt-3 inline-flex text-sm font-bold text-primary" href={item.url} target="_blank" rel="noreferrer">মূল সংবাদ পড়ুন ↗</a>
    </article>
  );
}

export function FinanceNewsList({ items, compact = false }: { items: FinanceNewsItem[]; compact?: boolean }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("সব সংবাদ");
  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return items.filter((item) =>
      (filter === "সব সংবাদ" || item.feed === filter) &&
      (!term || `${item.title} ${item.description} ${item.source} ${item.feed}`.toLocaleLowerCase().includes(term)),
    );
  }, [filter, items, query]);
  const visible = compact ? filtered.slice(0, 4) : filtered;

  return (
    <div>
      {!compact ? (
        <div className="mb-6 space-y-4">
          <label className="block">
            <span className="sr-only">অর্থনীতি সংবাদ খুঁজুন</span>
            <input className="w-full rounded xl border bg-background px-4 py-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20" onChange={(event) => setQuery(event.target.value)} placeholder="শিরোনাম বা বিষয় দিয়ে খুঁজুন…" type="search" value={query} />
          </label>
          <div aria-label="সংবাদের উৎস বাছাই করুন" className="flex gap-2 overflow-x-auto pb-1">
            {filters.map((name) => <button aria-pressed={filter === name} className={`shrink-0 rounded full border px-4 py-2 text-xs font-bold transition ${filter === name ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:border-primary/50"}`} key={name} onClick={() => setFilter(name)} type="button">{name}</button>)}
          </div>
        </div>
      ) : null}
      {visible.length ? <div>{visible.map((item) => <Story item={item} key={item.id} />)}</div> : <p className="rounded xl border border-dashed p-8 text-center text-sm text-muted-foreground">কোনো সংবাদ পাওয়া যায়নি। পরে আবার দেখুন।</p>}
      {compact ? <div className="mt-4"><Link className="inline-flex rounded full border border-primary/30 px-4 py-2 text-sm font-bold text-primary hover:bg-primary/10" href="/finance">সব অর্থনীতি সংবাদ দেখুন →</Link></div> : null}
      {!compact ? <p className="mt-6 text-xs leading-5 text-muted-foreground">সংবাদগুলো CNBC ও Yahoo Finance-এর RSS ফিড থেকে এসেছে। বিস্তারিত পড়তে শিরোনামে ক্লিক করুন।</p> : null}
    </div>
  );
}
