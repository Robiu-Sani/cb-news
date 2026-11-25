import { createHash } from "node:crypto";

export interface ExternalNewsSortKey {
  bucket: number;
  rank: string;
  id: string;
}

export function rankExternalNewsArticle(
  seed: string,
  id: string,
  publishedAt: Date,
  snapshotAt: Date,
): ExternalNewsSortKey {
  const age = Math.max(0, snapshotAt.getTime() - publishedAt.getTime());
  const bucket =
    age <= 6 * 60 * 60 * 1000
      ? 0
      : age <= 24 * 60 * 60 * 1000
        ? 1
        : age <= 3 * 24 * 60 * 60 * 1000
          ? 2
          : 3;
  return {
    bucket,
    rank: createHash("sha256").update(`${seed}:${id}`).digest("hex"),
    id,
  };
}

export function followsExternalNewsCursor(
  item: ExternalNewsSortKey,
  cursor: ExternalNewsSortKey,
): boolean {
  return (
    item.bucket > cursor.bucket ||
    (item.bucket === cursor.bucket &&
      (item.rank > cursor.rank ||
        (item.rank === cursor.rank && item.id > cursor.id)))
  );
}
