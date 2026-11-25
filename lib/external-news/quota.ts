import type { NewsProviderAdapter } from "@/lib/external-news/types";

export interface QuotaReservation {
  allowed: boolean;
  requestsToday: number;
  creditsUsedToday: number;
  remainingCredits: number | null;
  creditsReserved: number;
}

export function reserveProviderQuota(
  provider: NewsProviderAdapter,
  dailyQuota: number | null,
  requestsToday: number,
  creditsUsedToday: number,
  batchSize: number,
): QuotaReservation {
  const remainingCredits =
    dailyQuota === null
      ? null
      : Math.max(0, dailyQuota - creditsUsedToday);
  const allowed = provider.checkQuota(remainingCredits, batchSize);
  const creditsReserved = allowed && dailyQuota !== null ? batchSize : 0;

  return {
    allowed,
    requestsToday: allowed ? requestsToday + 1 : requestsToday,
    creditsUsedToday: allowed
      ? creditsUsedToday + creditsReserved
      : creditsUsedToday,
    remainingCredits,
    creditsReserved,
  };
}
