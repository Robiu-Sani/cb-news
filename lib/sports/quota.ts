export const sportsProviderQuota = {
  dailyRequests: 1200,
  perMinuteRequests: 28,
  requestWindowMs: 60 * 1000,
  requestsPerSync: 12,
} as const;

export function hasSportsDailyQuota(
  requestsToday: number,
  requestsToReserve = sportsProviderQuota.requestsPerSync,
): boolean {
  return (
    requestsToday + requestsToReserve <= sportsProviderQuota.dailyRequests
  );
}

export function sportsRequestWaitMs(input: {
  requestsInWindow: number;
  windowStartedAt: Date | null;
  now: Date;
}): number {
  const { requestsInWindow, windowStartedAt, now } = input;
  if (
    !windowStartedAt ||
    requestsInWindow < sportsProviderQuota.perMinuteRequests
  ) {
    return 0;
  }
  const elapsed = now.getTime() - windowStartedAt.getTime();
  if (elapsed >= sportsProviderQuota.requestWindowMs) return 0;
  return sportsProviderQuota.requestWindowMs - elapsed;
}
