import assert from "node:assert/strict";
import test from "node:test";
import { Types } from "mongoose";

import { initialCategories } from "@/constants/initial-categories";
import * as models from "@/models";
import { Category } from "@/models/category";
import { News } from "@/models/news";
import { NewsCache } from "@/models/news-cache";
import { ExternalNewsArticle } from "@/models/external-news-article";
import { ExternalNewsCacheArticle } from "@/models/external-news-cache-article";
import { ExternalNewsCacheMetadata } from "@/models/external-news-cache-metadata";
import { ExternalNewsProvider } from "@/models/external-news-provider";
import { createNewsSchema } from "@/validators/news";

const registeredModels = [
  models.ActivityLog,
  models.Advertisement,
  models.AdvertisementCampaign,
  models.AdvertisementEvent,
  models.AdvertisementPlacement,
  models.Advertiser,
  models.AuthSession,
  models.ApiUsage,
  models.Bookmark,
  models.Category,
  models.ContactMessage,
  models.FooterSettings,
  models.ExternalNewsArticle,
  models.ExternalNewsCacheArticle,
  models.ExternalNewsCacheMetadata,
  models.ExternalNewsProvider,
  models.MarketData,
  models.MarketOverview,
  models.Menu,
  models.News,
  models.NewsCache,
  models.NewsSource,
  models.Notification,
  models.PageContent,
  models.PushSubscription,
  models.Subscriber,
  models.SubmissionRateLimit,
  models.SubmissionWorkflowSettings,
  models.SportsMatch,
  models.SportsMatchSnapshot,
  models.SportsProviderState,
  models.User,
  models.UserSubmission,
  models.WebsiteSettings,
  models.YouTubeChannel,
  models.YouTubeSyncState,
  models.YouTubeVideo,
];

test("all requested models use Mongoose timestamps", () => {
  assert.equal(registeredModels.length, 37);
  for (const registeredModel of registeredModels) {
    assert.equal(
      Boolean(registeredModel.schema.options.timestamps),
      true,
      `${registeredModel.modelName} must enable timestamps`,
    );
  }
});

test("external-news MongoDB cache preserves unique keys and query indexes", () => {
  const articleIndexes = ExternalNewsCacheArticle.schema.indexes();
  const metadataIndexes = ExternalNewsCacheMetadata.schema.indexes();

  assert.ok(
    articleIndexes.some(
      ([keys, options]) => keys.articleId === 1 && options.unique === true,
    ),
  );
  assert.ok(
    articleIndexes.some(
      ([keys, options]) => keys.id === 1 && options.unique === true,
    ),
  );
  for (const field of [
    "pubDate",
    "fetchedAt",
    "sourceId",
    "sourceName",
    "language",
    "category",
    "country",
  ]) {
    assert.ok(
      articleIndexes.some(([keys]) => keys[field] !== undefined),
      `Missing cache query index for ${field}`,
    );
  }
  assert.ok(
    metadataIndexes.some(
      ([keys, options]) => keys.key === 1 && options.unique === true,
    ),
  );
});

test("account authentication hides its password hash and expires database sessions", () => {
  assert.equal(models.User.schema.path("passwordHash")?.options.select, false);
  assert.equal(models.User.schema.path("passwordHash")?.options.required, true);
  assert.ok(
    models.AuthSession.schema.indexes().some(
      ([keys, options]) => keys.expiresAt === 1 && options.expireAfterSeconds === 0,
    ),
  );
});

test("advertisement campaigns, slots, and events have unique and query indexes", () => {
  assert.ok(
    models.AdvertisementCampaign.schema.indexes().some(([keys]) =>
      keys.status === 1 && keys.isHouse === 1 && keys.priority === -1,
    ),
  );
  assert.ok(
    models.AdvertisementPlacement.schema.indexes().some(
      ([keys, options]) => keys.slotId === 1 && options.unique === true,
    ),
  );
  assert.ok(
    models.AdvertisementEvent.schema.indexes().some(
      ([keys, options]) => keys.eventKey === 1 && options.unique === true,
    ),
  );
  assert.equal(
    models.AdvertisementEvent.schema.path("eventKey")?.options.select,
    false,
  );
});

test("YouTube and submission models declare their uniqueness and expiry safeguards", () => {
  assert.ok(
    models.YouTubeChannel.schema.indexes().some(
      ([keys, options]) => keys.youtubeChannelId === 1 && options.unique === true,
    ),
  );
  assert.ok(
    models.YouTubeVideo.schema.indexes().some(
      ([keys, options]) => keys.youtubeVideoId === 1 && options.unique === true,
    ),
  );
  assert.ok(
    models.SubmissionRateLimit.schema.indexes().some(
      ([keys, options]) => keys.expiresAt === 1 && options.expireAfterSeconds === 0,
    ),
  );
  assert.equal(models.UserSubmission.schema.path("category")?.options.required, true);
  assert.equal(models.UserSubmission.schema.path("moderationHistory")?.instance, "Array");
  assert.equal(models.UserSubmission.schema.path("correctionTokenHash")?.options.select, false);
  assert.ok(
    models.UserSubmission.schema.indexes().some(
      ([keys, options]) => keys.correctionTokenHash === 1 && options.sparse === true,
    ),
  );
});

test("market and sports records retain history and expire only provider cache", () => {
  assert.ok(
    models.MarketData.schema
      .indexes()
      .some(([keys]) => keys.kind === 1 && keys.symbol === 1),
  );
  assert.ok(
    !models.MarketData.schema
      .indexes()
      .some(([, options]) => options.expireAfterSeconds !== undefined),
  );
  assert.ok(
    models.SportsMatch.schema.indexes().some(
      ([keys, options]) =>
        keys.expiresAt === 1 &&
        options.expireAfterSeconds === 0 &&
        options.partialFilterExpression?.provider === "thesportsdb",
    ),
  );
  assert.ok(
    models.SportsMatch.schema.indexes().some(
      ([keys, options]) =>
        keys.provider === 1 &&
        keys.providerEventId === 1 &&
        options.unique === true,
    ),
  );
});

test("category and news references and unique indexes are declared", () => {
  assert.equal(Category.schema.path("parentCategory")?.options.ref, "Category");
  assert.equal(News.schema.path("category")?.options.ref, "Category");
  assert.equal(News.schema.path("author")?.options.ref, "User");
  assert.ok(
    Category.schema
      .indexes()
      .some(([keys, options]) => keys.slug === 1 && options.unique === true),
  );
  assert.ok(
    News.schema
      .indexes()
      .some(([keys, options]) => keys.slug === 1 && options.unique === true),
  );
});

test("CMS, menu, contact, and push models support managed content safely", () => {
  assert.ok(
    models.PageContent.schema.indexes().some(
      ([keys, options]) => keys.slug === 1 && options.unique === true,
    ),
  );
  assert.ok(
    models.Menu.schema.path("items")?.schema?.path("children"),
  );
  assert.equal(models.ContactMessage.schema.path("replies")?.instance, "Array");
  assert.notEqual(models.PushSubscription.schema.path("user")?.options.required, true);
  assert.ok(
    models.PushSubscription.schema.indexes().some(
      ([keys, options]) => keys.endpoint === 1 && options.unique === true,
    ),
  );
  assert.equal(models.WebsiteSettings.schema.path("defaultTheme")?.options.default, "system");
});

test("external news is deduplicated and cache TTL cannot delete news", () => {
  assert.ok(
    News.schema.indexes().some(
      ([keys, options]) =>
        keys.sourceName === 1 &&
        keys.externalArticleId === 1 &&
        options.unique === true &&
        options.partialFilterExpression?.sourceType === "external",
    ),
  );
  assert.ok(
    !News.schema
      .indexes()
      .some(([, options]) => options.expireAfterSeconds !== undefined),
  );
  assert.ok(
    NewsCache.schema
      .indexes()
      .some(([, options]) => options.expireAfterSeconds === 0),
  );
  assert.ok(
    ExternalNewsArticle.schema
      .indexes()
      .some(([keys, options]) => keys.normalizedUrlHash === 1 && options.unique === true),
  );
  assert.ok(
    ExternalNewsArticle.schema
      .indexes()
      .some(
        ([keys, options]) =>
          keys.provider === 1 &&
          keys.providerArticleId === 1 &&
          options.unique === true,
      ),
  );
  assert.ok(
    ExternalNewsArticle.schema
      .indexes()
      .some(([keys, options]) => keys.expiresAt === 1 && options.expireAfterSeconds === 0),
  );
  assert.ok(
    !News.schema.indexes().some(([, options]) => options.expireAfterSeconds !== undefined),
  );
  assert.equal(ExternalNewsProvider.schema.path("cacheTtlDays")?.options.min, 3);
  assert.equal(ExternalNewsProvider.schema.path("cacheTtlDays")?.options.max, 7);
});

test("external News documents require provider identity for deduplication", async () => {
  const document = new News({
    title: "Imported story",
    slug: "imported-story",
    description: "An imported news story.",
    content: "Story body",
    author: new Types.ObjectId(),
    category: new Types.ObjectId(),
    sourceType: "external",
  });

  await assert.rejects(document.validate());
});

test("news input validation keeps original and imported sources distinct", () => {
  const original = {
    title: "Original story",
    slug: "original-story",
    description: "An original story.",
    content: "Story body",
    category: new Types.ObjectId().toString(),
    sourceType: "original",
  };
  assert.equal(createNewsSchema.safeParse(original).success, true);
  assert.equal(
    createNewsSchema.safeParse({
      ...original,
      sourceName: "newsdata",
    }).success,
    false,
  );
  assert.equal(
    createNewsSchema.safeParse({
      ...original,
      sourceType: "external",
      sourceName: "newsdata",
      externalArticleId: "provider-article-1",
    }).success,
    true,
  );
});

test("initial categories have unique seed keys and valid unlimited-tree parents", () => {
  const seedKeys = initialCategories.map(({ seedKey }) => seedKey);
  const slugs = initialCategories.map(({ slug }) => slug);
  const rootKeys = new Set(
    initialCategories
      .filter(({ parentSeedKey }) => !parentSeedKey)
      .map(({ seedKey }) => seedKey),
  );

  assert.equal(new Set(seedKeys).size, seedKeys.length);
  assert.equal(new Set(slugs).size, slugs.length);
  assert.equal(rootKeys.size, 15);
  assert.ok(
    initialCategories
      .filter(({ parentSeedKey }) => parentSeedKey)
      .every(({ parentSeedKey }) => rootKeys.has(parentSeedKey!)),
  );
});
