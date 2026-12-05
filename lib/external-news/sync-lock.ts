import "server-only";

import { randomUUID } from "node:crypto";

import { connectToDatabase } from "@/lib/mongodb";
import { ExternalNewsCacheMetadata } from "@/models/external-news-cache-metadata";

const LOCK_KEY = "sync_lock";
const LOCK_DURATION_MS = 5 * 60 * 1000;

function isDuplicateKeyError(error: unknown): boolean {
  return (
    error !== null &&
    typeof error === "object" &&
    "code" in error &&
    error.code === 11000
  );
}

export async function acquireExternalNewsSyncLock(): Promise<string | null> {
  await connectToDatabase();
  const token = randomUUID();
  const now = new Date();

  try {
    await ExternalNewsCacheMetadata.findOneAndUpdate(
      {
        key: LOCK_KEY,
        $or: [
          { lockedUntil: { $exists: false } },
          { lockedUntil: { $lte: now } },
        ],
      },
      {
        $set: {
          lockToken: token,
          lockedUntil: new Date(now.getTime() + LOCK_DURATION_MS),
        },
        $setOnInsert: { value: "" },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
    return token;
  } catch (error) {
    if (isDuplicateKeyError(error)) return null;
    throw error;
  }
}

export async function releaseExternalNewsSyncLock(
  token: string,
): Promise<void> {
  await connectToDatabase();
  await ExternalNewsCacheMetadata.deleteOne({
    key: LOCK_KEY,
    lockToken: token,
  });
}
