import "server-only";

import Parser, { type Item } from "rss-parser";
import { cacheLife } from "next/cache";
import { cleanArticleText } from "@/lib/external-news/normalize";

export type FinanceNewsItem = {
  id: string;
  title: string;
  url: string;
  description: string;
  publishedAt: string | null;
  source: string;
  feed: string;
};

type FeedConfig = { label: string; source: string; url: string };

const feeds: FeedConfig[] = [
  {
    label: "CNBC · Market Insider",
    source: "CNBC",
    url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20409666",
  },
  {
    label: "CNBC · Investing",
    source: "CNBC",
    url: "https://www.cnbc.com/id/15839069/device/rss/rss.html",
  },
  {
    label: "Yahoo Finance · AAPL, MSFT, NVDA, TSLA",
    source: "Yahoo Finance",
    url: "https://feeds.finance.yahoo.com/rss/2.0/headline?s=AAPL,MSFT,NVDA,TSLA&region=US&lang=en-US",
  },
  {
    label: "Yahoo Finance · AAPL",
    source: "Yahoo Finance",
    url: "https://feeds.finance.yahoo.com/rss/2.0/headline?s=AAPL&region=US&lang=en-US",
  },
];

const parser = new Parser({ timeout: 12_000, maxRedirects: 3 });
const maxFeedBytes = 1_500_000;

async function readFeed(feed: FeedConfig): Promise<FinanceNewsItem[]> {
  try {
    const response = await fetch(feed.url, {
      headers: { Accept: "application/rss+xml, application/xml, text/xml" },
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const xml = await response.text();
    if (xml.length > maxFeedBytes) throw new Error("Feed response exceeded size limit");
    const parsed = await parser.parseString(xml);
    return parsed.items.map((item: Item, index) => {
      const url = cleanArticleText(item.link, 2048);
      const title = cleanArticleText(item.title, 300);
      if (!url || !title || !/^https?:\/\//i.test(url)) return null;
      const dateValue = item.isoDate ?? item.pubDate;
      const date = dateValue ? new Date(dateValue) : null;
      return {
        id: cleanArticleText(item.guid, 240) || `${feed.label}:${url}` || `${feed.label}:${index}`,
        title,
        url,
        description: cleanArticleText(item.contentSnippet ?? item.summary ?? item.content, 500),
        publishedAt: date && !Number.isNaN(date.getTime()) ? date.toISOString() : null,
        source: feed.source,
        feed: feed.label,
      } satisfies FinanceNewsItem;
    }).filter((item): item is FinanceNewsItem => item !== null);
  } catch (error) {
    console.error(`[finance] Unable to load ${feed.label} RSS feed`, error);
    return [];
  }
}

export async function getFinanceNews(): Promise<FinanceNewsItem[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 86_400 });

  const results = await Promise.all(feeds.map(readFeed));
  const byUrl = new Map<string, FinanceNewsItem>();
  for (const item of results.flat()) {
    const existing = byUrl.get(item.url);
    if (!existing || (item.description && !existing.description)) byUrl.set(item.url, item);
  }
  return [...byUrl.values()].sort((a, b) =>
    (b.publishedAt ? Date.parse(b.publishedAt) : 0) -
    (a.publishedAt ? Date.parse(a.publishedAt) : 0),
  );
}
