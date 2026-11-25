import assert from "node:assert/strict";
import test from "node:test";

import { googleNewsProvider, parseGoogleNewsFeed } from "@/lib/external-news/providers/google-news";
import { newsDataProvider } from "@/lib/external-news/providers/newsdata";
import { followsExternalNewsCursor, rankExternalNewsArticle } from "@/lib/external-news/pagination";
import { reserveProviderQuota } from "@/lib/external-news/quota";
import { normalizeOriginalUrl } from "@/lib/external-news/normalize";
import { getExternalNewsExpiry } from "@/lib/external-news/cache";

function makeRssFeed(count: number): string {
  const items = Array.from({ length: count }, (_, index) => {
    const number = index + 1;
    return `<item>
      <title>বাংলা সংবাদ ${number}</title>
      <link>https://news.google.com/rss/articles/story-${number}</link>
      <guid>story-${number}</guid>
      <pubDate>Tue, 25 Nov 2026 10:00:00 GMT</pubDate>
      <source url="https://publisher.example">Publisher ${number}</source>
      <description><![CDATA[<a href="https://news.google.com">সংক্ষিপ্ত বিবরণ ${number}</a>]]></description>
    </item>`;
  }).join("");
  return `<rss version="2.0"><channel><title>Google News</title>${items}</channel></rss>`;
}

test("URL normalization deduplicates tracking variants and preserves original links", () => {
  const first = normalizeOriginalUrl(
    "https://Publisher.example/story/?utm_source=feed&b=2&a=1#headline",
  );
  const second = normalizeOriginalUrl(
    "https://publisher.example/story?a=1&b=2",
  );

  assert.ok(first);
  assert.ok(second);
  assert.equal(first.normalizedUrlHash, second.normalizedUrlHash);
  assert.equal(first.originalUrl, "https://Publisher.example/story/?utm_source=feed&b=2&a=1#headline");
  assert.equal(normalizeOriginalUrl("javascript:alert(1)"), null);
});

test("external cache TTL honors the configured 3–7 day window", () => {
  const fetchedAt = new Date("2026-11-25T12:00:00.000Z");
  assert.equal(
    getExternalNewsExpiry(fetchedAt, 5).getTime() - fetchedAt.getTime(),
    5 * 24 * 60 * 60 * 1000,
  );
  assert.throws(() => getExternalNewsExpiry(fetchedAt, 2), RangeError);
  assert.throws(() => getExternalNewsExpiry(fetchedAt, 8), RangeError);
});

test("NewsData normalizes short attribution metadata without article content", () => {
  const article = newsDataProvider.normalizeArticle({
    article_id: "provider-id",
    title: "বাংলা সংবাদ",
    description: "সংক্ষিপ্ত বিবরণ",
    content: "পূর্ণ কপিরাইটযুক্ত প্রতিবেদন",
    link: "https://publisher.example/story",
    source_name: "প্রকাশক",
    language: "bn",
    category: ["technology"],
    pubDate: "2026-11-25 10:00:00",
  });

  assert.ok(article);
  assert.equal(article.title, "বাংলা সংবাদ");
  assert.equal(article.summary, "সংক্ষিপ্ত বিবরণ");
  assert.equal(article.sourceName, "প্রকাশক");
  assert.deepEqual(article.categories, ["technology"]);
  assert.equal("content" in article, false);
});

test("Google RSS parsing normalizes source attribution and paginates without overlap", async () => {
  const xml = makeRssFeed(12);
  const parsed = await parseGoogleNewsFeed(xml);
  const firstArticle = googleNewsProvider.normalizeArticle(parsed[0]);

  assert.equal(firstArticle?.title, "বাংলা সংবাদ 1");
  assert.equal(firstArticle?.sourceName, "Publisher 1");
  assert.equal(firstArticle?.summary, "সংক্ষিপ্ত বিবরণ 1");
  assert.equal(firstArticle?.language, "bn");
  assert.ok(firstArticle?.publishedAt.getTime());

  const fetcher: typeof fetch = async () => new Response(xml);
  const firstPage = await googleNewsProvider.fetchNews(null, 10, fetcher);
  const secondPage = await googleNewsProvider.fetchNews(
    firstPage.nextPage,
    10,
    fetcher,
  );
  const firstIds = firstPage.articles.map(
    (item) => googleNewsProvider.normalizeArticle(item)?.articleId,
  );
  const secondIds = secondPage.articles.map(
    (item) => googleNewsProvider.normalizeArticle(item)?.articleId,
  );

  assert.equal(firstPage.articles.length, 10);
  assert.equal(firstPage.nextPage, "10");
  assert.equal(secondPage.articles.length, 2);
  assert.equal(secondPage.nextPage, null);
  assert.equal(new Set([...firstIds, ...secondIds]).size, 12);
});

test("NewsData requests Bengali articles in bounded batches and follows its cursor", async () => {
  const originalKey = process.env.NEWSDATA_API_KEY;
  process.env.NEWSDATA_API_KEY = "test-newsdata-key";
  let requestUrl: URL | undefined;
  const fetcher: typeof fetch = async (input) => {
    requestUrl = new URL(String(input));
    return Response.json({
      status: "success",
      results: [{ article_id: "one", title: "সংবাদ" }],
      nextPage: "provider-next-token",
    });
  };

  try {
    const page = await newsDataProvider.fetchNews(
      "previous-token",
      10,
      fetcher,
    );
    assert.equal(requestUrl?.searchParams.get("language"), "bn");
    assert.equal(requestUrl?.searchParams.get("country"), "bd");
    assert.equal(requestUrl?.searchParams.get("size"), "10");
    assert.equal(requestUrl?.searchParams.get("page"), "previous-token");
    assert.equal(page.nextPage, "provider-next-token");
  } finally {
    if (originalKey === undefined) delete process.env.NEWSDATA_API_KEY;
    else process.env.NEWSDATA_API_KEY = originalKey;
  }
});

test("provider quota reservations stop before a full batch would exceed the limit", () => {
  const allowed = reserveProviderQuota(newsDataProvider, 200, 19, 190, 10);
  const exhausted = reserveProviderQuota(newsDataProvider, 200, 20, 200, 10);
  const tooSmallForBatch = reserveProviderQuota(
    newsDataProvider,
    200,
    0,
    195,
    10,
  );
  const rss = reserveProviderQuota(googleNewsProvider, null, 2, 0, 10);

  assert.deepEqual(
    [allowed.allowed, allowed.requestsToday, allowed.creditsUsedToday],
    [true, 20, 200],
  );
  assert.equal(exhausted.allowed, false);
  assert.equal(tooSmallForBatch.allowed, false);
  assert.deepEqual(
    [rss.allowed, rss.requestsToday, rss.creditsUsedToday],
    [true, 3, 0],
  );
});

test("seeded article ranks stay stable, prioritize recent news and advance without repeats", () => {
  const snapshot = new Date("2026-11-25T12:00:00.000Z");
  const recent = rankExternalNewsArticle(
    "feed-seed",
    "000000000000000000000001",
    new Date("2026-11-25T11:00:00.000Z"),
    snapshot,
  );
  const older = rankExternalNewsArticle(
    "feed-seed",
    "000000000000000000000002",
    new Date("2026-11-24T11:00:00.000Z"),
    snapshot,
  );
  const sameArticle = rankExternalNewsArticle(
    "feed-seed",
    "000000000000000000000001",
    new Date("2026-11-25T11:00:00.000Z"),
    snapshot,
  );

  assert.deepEqual(recent, sameArticle);
  assert.equal(recent.bucket, 0);
  assert.equal(older.bucket, 2);
  assert.equal(followsExternalNewsCursor(older, recent), true);
  assert.equal(followsExternalNewsCursor(recent, older), false);
});

test("ranked feed cursors traverse every article once across pages", () => {
  const snapshot = new Date("2026-11-25T12:00:00.000Z");
  const ranked = Array.from({ length: 11 }, (_, index) =>
    rankExternalNewsArticle(
      "pagination-session",
      index.toString(16).padStart(24, "0"),
      new Date(snapshot.getTime() - index * 60 * 60 * 1000),
      snapshot,
    ),
  ).sort(
    (left, right) =>
      left.bucket - right.bucket ||
      left.rank.localeCompare(right.rank) ||
      left.id.localeCompare(right.id),
  );
  const pages = [ranked.slice(0, 4)];
  while (pages.at(-1)?.length) {
    const last = pages.at(-1)?.at(-1);
    if (!last) break;
    const remaining = ranked.filter((item) =>
      followsExternalNewsCursor(item, last),
    );
    if (!remaining.length) break;
    pages.push(remaining.slice(0, 4));
  }
  const traversed = pages.flat().map(({ id }) => id);

  assert.equal(traversed.length, ranked.length);
  assert.equal(new Set(traversed).size, ranked.length);
});
