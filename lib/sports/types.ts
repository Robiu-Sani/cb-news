import type { SportCategory } from "@/models/sports-match";

export interface NormalizedSportsEvent {
  providerEventId: string;
  sport: SportCategory;
  eventName: string;
  league: string;
  season?: string;
  round?: string;
  homeTeam: string;
  awayTeam: string;
  homeScore?: string;
  awayScore?: string;
  sourceStatus?: string;
  isLiveFromSource: boolean;
  startsAt: Date;
  venue?: string;
  country?: string;
}

export interface SportsScheduleProvider {
  readonly key: "thesportsdb";
  readonly name: string;
  fetchSchedule(
    date: string,
    sport?: string,
    fetcher?: typeof fetch,
  ): Promise<NormalizedSportsEvent[]>;
}
