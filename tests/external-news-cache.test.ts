import assert from "node:assert/strict";
import test from "node:test";

import { ExternalNewsCacheArticle } from "@/models/external-news-cache-article";
import { toExternalNewsItem } from "@/repositories/external-news";

test("MongoDB external-news cache model validates and returns the existing API shape", async () => {
  const fetchedAt = new Date("2026-12-05T12:00:00.000Z");
  const document = new ExternalNewsCacheArticle({
    id: "cache-id",
    articleId: "provider-id",
    title: "বাংলা সংবাদ",
    slug: "bangla-songbad",
    link: "https://publisher.example/story",
    description: "সংক্ষিপ্ত বিবরণ",
    content: null,
    keywords: ["রাজনীতি"],
    creator: ["প্রতিবেদক"],
    language: "bn",
    country: ["bd"],
    category: ["politics"],
    datatype: null,
    pubDate: fetchedAt,
    pubDateTZ: null,
    fetchedAt,
    imageUrl: null,
    videoUrl: null,
    sourceId: null,
    sourceName: "Publisher",
    sourceUrl: null,
    sourceIcon: null,
    sourcePriority: null,
    sentiment: null,
    sentimentStats: {},
    aiTag: [],
    aiRegion: [],
    aiOrg: [],
    aiSummary: null,
    isDuplicate: false,
    createdAt: fetchedAt,
    updatedAt: fetchedAt,
  });

  await document.validate();
  const item = toExternalNewsItem(document.toObject());

  assert.equal(item.articleId, "provider-id");
  assert.deepEqual(item.keywords, ["রাজনীতি"]);
  assert.deepEqual(item.category, ["politics"]);
  assert.equal(item.pubDate, fetchedAt.toISOString());
  assert.equal(item.fetchedAt, fetchedAt.toISOString());
  assert.equal(item.isDuplicate, false);
});
