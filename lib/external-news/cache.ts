export function getExternalNewsExpiry(
  fetchedAt: Date,
  ttlDays: number,
): Date {
  if (!Number.isInteger(ttlDays) || ttlDays < 3 || ttlDays > 7) {
    throw new RangeError("External news cache TTL must be between 3 and 7 days.");
  }
  return new Date(fetchedAt.getTime() + ttlDays * 24 * 60 * 60 * 1000);
}
