import assert from "node:assert/strict";
import test from "node:test";

import {
  normalizeTheSportsDbEvent,
  theSportsDbProvider,
} from "@/lib/sports/providers/thesportsdb";
import {
  hasSportsDailyQuota,
  sportsProviderQuota,
  sportsRequestWaitMs,
} from "@/lib/sports/quota";
import { isSportsEventCurrentlyLive } from "@/lib/sports/status";
import { pricePerGramFromBhori } from "@/lib/market/units";

const event = {
  idEvent: "12345",
  strEvent: "Team A vs Team B",
  strSport: "Soccer",
  strLeague: "Sample League",
  strHomeTeam: "Team A",
  strAwayTeam: "Team B",
  strTimestamp: "2026-07-14T12:00:00+00:00",
  intHomeScore: "2",
  intAwayScore: null,
};

test("sports event normalization keeps provider scores and never supplies missing scores", () => {
  const normalized = normalizeTheSportsDbEvent(event);
  assert.ok(normalized);
  assert.equal(normalized.sport, "football");
  assert.equal(normalized.homeScore, "2");
  assert.equal(normalized.awayScore, undefined);
  assert.equal(normalized.isLiveFromSource, false);
  assert.equal(normalizeTheSportsDbEvent({ ...event, strHomeTeam: null }), null);
});

test("a live marker requires an explicit active provider status", () => {
  const live = normalizeTheSportsDbEvent({ ...event, strStatus: "1H" });
  const finished = normalizeTheSportsDbEvent({
    ...event,
    strStatus: "Match Finished",
  });
  assert.equal(live?.isLiveFromSource, true);
  assert.equal(finished?.isLiveFromSource, false);
});

test("sports schedule requests use the official JSON API and preserve unavailable schedules", async () => {
  let requestUrl: URL | undefined;
  const fetcher: typeof fetch = async (input) => {
    requestUrl = new URL(String(input));
    return Response.json({ events: [event] });
  };
  const result = await theSportsDbProvider.fetchSchedule(
    "2026-07-14",
    "Soccer",
    fetcher,
  );
  assert.ok(requestUrl);
  assert.equal(
    requestUrl.origin + requestUrl.pathname,
    "https://www.thesportsdb.com/api/v1/json/123/eventsday.php",
  );
  assert.equal(requestUrl?.searchParams.get("d"), "2026-07-14");
  assert.equal(requestUrl?.searchParams.get("s"), "Soccer");
  assert.equal(result.length, 1);

  const empty = await theSportsDbProvider.fetchSchedule(
    "2026-07-14",
    undefined,
    async () => Response.json({ events: null }),
  );
  assert.deepEqual(empty, []);
});

test("sports quota holds a 12-request sync within daily and minute budgets", () => {
  assert.equal(hasSportsDailyQuota(1188), true);
  assert.equal(hasSportsDailyQuota(1189), false);
  assert.equal(
    sportsRequestWaitMs({
      requestsInWindow: sportsProviderQuota.perMinuteRequests,
      windowStartedAt: new Date("2026-07-14T12:00:00.000Z"),
      now: new Date("2026-07-14T12:00:45.000Z"),
    }),
    15_000,
  );
  assert.equal(
    sportsRequestWaitMs({
      requestsInWindow: sportsProviderQuota.perMinuteRequests,
      windowStartedAt: new Date("2026-07-14T12:00:00.000Z"),
      now: new Date("2026-07-14T12:01:00.000Z"),
    }),
    0,
  );
});

test("live state requires provider confirmation and a fresh cache record", () => {
  const now = new Date("2026-07-14T12:15:00.000Z");
  assert.equal(
    isSportsEventCurrentlyLive({
      provider: "thesportsdb",
      isLiveFromSource: true,
      fetchedAt: new Date("2026-07-14T12:01:00.000Z"),
      now,
    }),
    true,
  );
  assert.equal(
    isSportsEventCurrentlyLive({
      provider: "thesportsdb",
      isLiveFromSource: true,
      fetchedAt: new Date("2026-07-14T11:59:00.000Z"),
      now,
    }),
    false,
  );
  assert.equal(
    isSportsEventCurrentlyLive({
      provider: "manual",
      isLiveFromSource: true,
      fetchedAt: new Date("2026-07-14T12:14:00.000Z"),
      now,
    }),
    false,
  );
});

test("gold per-gram conversion uses the Bangladesh bhori standard", () => {
  assert.equal(pricePerGramFromBhori(11_664), 1_000);
  assert.throws(() => pricePerGramFromBhori(-1), RangeError);
});
