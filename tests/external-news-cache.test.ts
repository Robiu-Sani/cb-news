import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { closeExternalNewsDatabase } from "@/lib/external-news/sqlite";
import { syncExternalNews } from "@/lib/external-news/service";
import {
  getExternalNewsArticle,
  getExternalNewsStats,
  listExternalNewsKeywords,
  listExternalNewsPage,
} from "@/repositories/external-news";

test("SQLite sync deduplicates, filters combined terms, tracks quota, and retains newest rows", async () => {
  const directory = mkdtempSync(path.join(tmpdir(), "cb-news-cache-"));
  const originalEnvironment = {
    database: process.env.EXTERNAL_NEWS_DATABASE_URL,
    apiKey: process.env.NEWSDATA_API_KEY,
    maximum: process.env.EXTERNAL_NEWS_MAX_STORAGE,
    dailyLimit: process.env.NEWSDATA_DAILY_LIMIT,
    interval: process.env.NEWSDATA_MIN_FETCH_INTERVAL,
  };
  const originalFetch = globalThis.fetch;
  const today = new Date();
  const article = (
    articleId: string,
    offsetDays: number,
    values: Partial<Record<string, unknown>> = {},
  ) => ({
    article_id: articleId,
    title: `News ${articleId}`,
    description: "Bangladesh election update",
    link: `https://publisher.example/${articleId}`,
    language: "bn",
    country: ["bd"],
    category: ["politics"],
    keywords: ["election"],
    source_id: "prothom-alo",
    source_name: "Prothom Alo",
    pubDate: new Date(today.getTime() - offsetDays * 86400000).toISOString(),
    ...values,
  });

  process.env.EXTERNAL_NEWS_DATABASE_URL = path.join(directory, "cache.db");
  process.env.NEWSDATA_API_KEY = "cache-test-key";
  process.env.EXTERNAL_NEWS_MAX_STORAGE = "3";
  process.env.NEWSDATA_DAILY_LIMIT = "200";
  process.env.NEWSDATA_MIN_FETCH_INTERVAL = "300";
  let callCount = 0;
  globalThis.fetch = async () => {
    callCount += 1;
    const results =
      callCount === 1
        ? [
            article("oldest", 5, { category: ["sports"] }),
            article("matching", 4),
            article("newer-a", 3, { source_name: "Other News", category: ["world"] }),
            article("newer-b", 2, { source_name: "Other News", category: ["world"] }),
          ]
        : [
            article("matching", 4, {
              description: "Updated Bangladesh election report",
              pubDate: new Date().toISOString(),
            }),
          ];
    return Response.json({
      status: "success",
      results,
      nextPage: callCount === 1 ? "cursor-2" : null,
    });
  };

  try {
    const first = await syncExternalNews("refresh");
    assert.equal(first.insertedCount, 4);
    assert.equal(getExternalNewsStats().totalStored, 3);
    assert.deepEqual(listExternalNewsKeywords(1), [
      { keyword: "election", articleCount: 3 },
    ]);
    assert.equal(getExternalNewsStats().dailyRequestLimit, 200);

    await assert.rejects(syncExternalNews("next"), {
      message: "Minimum synchronization interval has not elapsed.",
    });
    const second = await syncExternalNews("next", { bypassMinimumInterval: true });
    assert.equal(second.duplicateCount, 1);
    assert.equal(getExternalNewsStats().totalStored, 3);
    assert.equal(getExternalNewsStats().todaysApiRequests, 2);

    const results = listExternalNewsPage({
      search: "Bangladesh",
      category: "politics",
      source: "Prothom Alo",
      country: "bd",
      language: "bn",
      keyword: "election",
      date: "today",
      limit: 30,
    });
    assert.deepEqual(results.items.map((item) => item.articleId), ["matching"]);
    assert.equal(results.items[0]?.description, "Updated Bangladesh election report");
    assert.throws(() => getExternalNewsArticle("oldest"), { message: "External article not found." });
  } finally {
    closeExternalNewsDatabase();
    globalThis.fetch = originalFetch;
    const restore = (
      name: string,
      value: string | undefined,
    ) => {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    };
    restore("EXTERNAL_NEWS_DATABASE_URL", originalEnvironment.database);
    restore("NEWSDATA_API_KEY", originalEnvironment.apiKey);
    restore("EXTERNAL_NEWS_MAX_STORAGE", originalEnvironment.maximum);
    restore("NEWSDATA_DAILY_LIMIT", originalEnvironment.dailyLimit);
    restore("NEWSDATA_MIN_FETCH_INTERVAL", originalEnvironment.interval);
    rmSync(directory, { recursive: true, force: true });
  }
});
