import assert from "node:assert/strict";
import test from "node:test";
import { Types } from "mongoose";

import {
  advertisementTypes,
  calculateAdvertisementCtr,
  campaignMatchesTarget,
  defaultAdvertisementPlacements,
} from "@/lib/advertisements/constants";
import {
  createAdvertisementEventKey,
  createAdvertisementTrackingToken,
  createAdvertisementVisitorHash,
  verifyAdvertisementTrackingToken,
} from "@/lib/advertisements/tracking";
import { splitArticleHtmlAtMiddle } from "@/lib/advertisements/article-content";

const secret = "test-advertisement-tracking-secret-with-32-bytes";
const payload = {
  advertisementId: new Types.ObjectId().toString(),
  campaignId: new Types.ObjectId().toString(),
  placement: "header-top",
  pathname: "/news/sample-story",
  expiresAt: 2_000_000_000_000,
};

test("default advertisement placements are unique and support constrained creative types", () => {
  const ids = defaultAdvertisementPlacements.map((placement) => placement.slotId);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(defaultAdvertisementPlacements.every((placement) => placement.maxActiveAds > 0));
  assert.equal(
    defaultAdvertisementPlacements.find((placement) => placement.slotId === "entry-dialog")?.maxActiveAds,
    1,
  );
  assert.ok(ids.includes("before-gold-dollar-carousel"));
  assert.ok(advertisementTypes.includes("sponsored-content"));
  assert.ok(advertisementTypes.includes("house"));
});

test("campaign targeting handles page, category, custom path, and mismatch cases", () => {
  assert.equal(campaignMatchesTarget({ targetPage: "all" }, "/news/story"), true);
  assert.equal(campaignMatchesTarget({ targetPage: "home" }, "/"), true);
  assert.equal(
    campaignMatchesTarget(
      { targetPage: "category", targetCategory: "category-1" },
      "/category/business",
      "category-1",
    ),
    true,
  );
  assert.equal(
    campaignMatchesTarget(
      { targetPage: "category", targetCategory: "category-1" },
      "/category/business",
      "category-2",
    ),
    false,
  );
  assert.equal(
    campaignMatchesTarget(
      { targetPage: "custom", targetPath: "/news" },
      "/news/story",
    ),
    true,
  );
  assert.equal(
    campaignMatchesTarget(
      { targetPage: "custom", targetPath: "/news" },
      "/newspaper",
    ),
    false,
  );
});

test("advertisement tracking tokens are signed, scoped, and expire", () => {
  const token = createAdvertisementTrackingToken(payload, secret);
  assert.deepEqual(
    verifyAdvertisementTrackingToken(token, secret, 1_900_000_000_000),
    payload,
  );
  assert.equal(verifyAdvertisementTrackingToken(token, "wrong secret"), null);
  assert.equal(
    verifyAdvertisementTrackingToken(token, secret, payload.expiresAt),
    null,
  );
  assert.equal(
    verifyAdvertisementTrackingToken(`${token.slice(0, -1)}x`, secret),
    null,
  );
});

test("advertisement event keys deduplicate daily visitors without storing their address", () => {
  const visitor = createAdvertisementVisitorHash(secret, "192.0.2.10", "Browser");
  assert.match(visitor, /^[a-f0-9]{64}$/);
  const first = createAdvertisementEventKey(
    secret,
    payload,
    "impression",
    visitor,
    Date.UTC(2026, 0, 1, 1),
  );
  assert.equal(
    first,
    createAdvertisementEventKey(
      secret,
      payload,
      "impression",
      visitor,
      Date.UTC(2026, 0, 1, 23),
    ),
  );
  assert.notEqual(
    first,
    createAdvertisementEventKey(
      secret,
      payload,
      "click",
      visitor,
      Date.UTC(2026, 0, 1, 1),
    ),
  );
  assert.notEqual(
    first,
    createAdvertisementEventKey(
      secret,
      payload,
      "impression",
      visitor,
      Date.UTC(2026, 0, 2, 1),
    ),
  );
});

test("CTR handles empty impressions and computes percentage", () => {
  assert.equal(calculateAdvertisementCtr(2, 0), 0);
  assert.equal(calculateAdvertisementCtr(2, 100), 2);
});

test("in-content placement splits only between complete top-level article blocks", () => {
  const split = splitArticleHtmlAtMiddle(
    "<p>First</p><blockquote><p>Quoted text</p></blockquote><p>Last</p>",
  );
  assert.deepEqual(split, {
    before: "<p>First</p><blockquote><p>Quoted text</p></blockquote>",
    after: "<p>Last</p>",
  });
  assert.equal(splitArticleHtmlAtMiddle("<p>Single paragraph</p>"), null);
});
