import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";

import { ExternalNewsCacheArticle } from "@/models/external-news-cache-article";
import { ExternalNewsCacheMetadata } from "@/models/external-news-cache-metadata";
import {
  acquireExternalNewsSyncLock,
  releaseExternalNewsSyncLock,
} from "@/lib/external-news/sync-lock";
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

  const uniqueIndexes = ExternalNewsCacheArticle.schema
    .indexes()
    .filter(([, options]) => options.unique)
    .map(([fields]) => Object.keys(fields).join(","));
  assert.deepEqual(uniqueIndexes, ["id", "articleId"]);
});

test("MongoDB sync lock rejects concurrent owners and only its owner releases it", async () => {
  const cache = globalThis.__mongooseCache;
  assert.ok(cache);
  const previousConnection = cache.connection;
  cache.connection = mongoose;

  type LockFilter = {
    key: string;
    $or: Array<{ lockedUntil: { $exists?: boolean; $lte?: Date } }>;
  };
  type LockUpdate = {
    $set: { lockToken: string; lockedUntil: Date };
  };
  let activeLock: { token: string; lockedUntil: Date } | null = null;
  const originalFindOneAndUpdate = ExternalNewsCacheMetadata.findOneAndUpdate;
  const originalDeleteOne = ExternalNewsCacheMetadata.deleteOne;

  Object.defineProperty(ExternalNewsCacheMetadata, "findOneAndUpdate", {
    configurable: true,
    value: async (filter: LockFilter, update: LockUpdate) => {
      assert.equal(filter.key, "sync_lock");
      assert.ok(filter.$or.some((condition) => condition.lockedUntil.$lte instanceof Date));
      if (activeLock && activeLock.lockedUntil > new Date()) {
        throw Object.assign(new Error("Duplicate lock key"), { code: 11000 });
      }
      assert.ok(update.$set.lockedUntil.getTime() > Date.now());
      activeLock = {
        token: update.$set.lockToken,
        lockedUntil: update.$set.lockedUntil,
      };
      return null;
    },
  });
  Object.defineProperty(ExternalNewsCacheMetadata, "deleteOne", {
    configurable: true,
    value: async (filter: { key: string; lockToken: string }) => {
      if (filter.key === "sync_lock" && activeLock?.token === filter.lockToken) {
        activeLock = null;
        return { deletedCount: 1 };
      }
      return { deletedCount: 0 };
    },
  });

  try {
    const [first, second] = await Promise.all([
      acquireExternalNewsSyncLock(),
      acquireExternalNewsSyncLock(),
    ]);
    const owner = first ?? second;
    assert.ok(owner);
    assert.equal([first, second].filter(Boolean).length, 1);

    await releaseExternalNewsSyncLock("not-the-owner");
    assert.equal(await acquireExternalNewsSyncLock(), null);

    activeLock!.lockedUntil = new Date(0);
    const replacementOwner = await acquireExternalNewsSyncLock();
    assert.ok(replacementOwner);
    assert.notEqual(replacementOwner, owner);

    await releaseExternalNewsSyncLock(owner);
    assert.equal(await acquireExternalNewsSyncLock(), null);

    await releaseExternalNewsSyncLock(replacementOwner);
    const afterRelease = await acquireExternalNewsSyncLock();
    assert.ok(afterRelease);
    await releaseExternalNewsSyncLock(afterRelease);
  } finally {
    Object.defineProperty(ExternalNewsCacheMetadata, "findOneAndUpdate", {
      configurable: true,
      value: originalFindOneAndUpdate,
    });
    Object.defineProperty(ExternalNewsCacheMetadata, "deleteOne", {
      configurable: true,
      value: originalDeleteOne,
    });
    cache.connection = previousConnection;
  }
});
