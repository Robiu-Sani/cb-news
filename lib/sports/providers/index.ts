import { theSportsDbProvider } from "@/lib/sports/providers/thesportsdb";
import type { SportsScheduleProvider } from "@/lib/sports/types";

export const sportsProviders: readonly SportsScheduleProvider[] = [
  theSportsDbProvider,
];

export function getSportsProvider(
  key: "thesportsdb",
): SportsScheduleProvider {
  const provider = sportsProviders.find((item) => item.key === key);
  if (!provider) throw new Error(`Unknown sports provider: ${key}`);
  return provider;
}
