import "server-only";

import { isRecord, stringValue } from "@/lib/external-news/normalize";
import type {
  NormalizedSportsEvent,
  SportsScheduleProvider,
} from "@/lib/sports/types";

const apiRoot = "https://www.thesportsdb.com/api/v1/json/123";
const liveStatuses = new Set([
  "1H",
  "2H",
  "HT",
  "ET",
  "P",
  "LIVE",
  "IN PROGRESS",
  "IN-PROGRESS",
  "IN PLAY",
]);

function sourceSport(value: unknown): NormalizedSportsEvent["sport"] {
  const sport = stringValue(value)?.toLowerCase();
  if (sport === "cricket") return "cricket";
  if (sport === "soccer" || sport === "football") return "football";
  if (sport === "tennis") return "tennis";
  return "other";
}

function parseSourceDate(value: unknown, fallbackDate: unknown, fallbackTime: unknown): Date | null {
  const timestamp = stringValue(value);
  const dateAndTime =
    timestamp ??
    [stringValue(fallbackDate), stringValue(fallbackTime)]
      .filter(Boolean)
      .join("T");
  if (!dateAndTime) return null;
  const withUtc =
    /(?:Z|[+-]\d{2}:?\d{2})$/i.test(dateAndTime)
      ? dateAndTime
      : `${dateAndTime}Z`;
  const parsed = new Date(withUtc);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function scoreValue(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return stringValue(value);
}

export function normalizeTheSportsDbEvent(
  value: unknown,
): NormalizedSportsEvent | null {
  if (!isRecord(value)) return null;
  const providerEventId = stringValue(value.idEvent);
  const homeTeam = stringValue(value.strHomeTeam);
  const awayTeam = stringValue(value.strAwayTeam);
  const startsAt = parseSourceDate(
    value.strTimestamp,
    value.dateEvent,
    value.strTime,
  );
  if (!providerEventId || !homeTeam || !awayTeam || !startsAt) return null;

  const sourceStatus = stringValue(value.strStatus);
  return {
    providerEventId,
    sport: sourceSport(value.strSport),
    eventName:
      stringValue(value.strEvent) || `${homeTeam} vs ${awayTeam}`,
    league: stringValue(value.strLeague) || "Tournament not supplied",
    season: stringValue(value.strSeason),
    round: stringValue(value.intRound),
    homeTeam,
    awayTeam,
    homeScore: scoreValue(value.intHomeScore),
    awayScore: scoreValue(value.intAwayScore),
    sourceStatus,
    isLiveFromSource: Boolean(
      sourceStatus && liveStatuses.has(sourceStatus.toUpperCase()),
    ),
    startsAt,
    venue: stringValue(value.strVenue),
    country: stringValue(value.strCountry),
  };
}

export const theSportsDbProvider: SportsScheduleProvider = {
  key: "thesportsdb",
  name: "TheSportsDB Free API",

  async fetchSchedule(date, sport, fetcher = fetch) {
    const url = new URL(`${apiRoot}/eventsday.php`);
    url.searchParams.set("d", date);
    if (sport) url.searchParams.set("s", sport);
    const response = await fetcher(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(
        `TheSportsDB schedule request failed (HTTP ${response.status}).`,
      );
    }

    const payload: unknown = await response.json();
    if (!isRecord(payload)) {
      throw new Error("TheSportsDB returned an invalid schedule.");
    }
    if (payload.events === null) return [];
    if (!Array.isArray(payload.events)) {
      throw new Error("TheSportsDB returned an invalid events list.");
    }
    return payload.events
      .map(normalizeTheSportsDbEvent)
      .filter((event): event is NormalizedSportsEvent => event !== null);
  },
};
