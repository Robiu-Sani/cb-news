import "server-only";

import { connectToDatabase } from "@/lib/mongodb";
import { ExternalNewsCacheMetadata } from "@/models/external-news-cache-metadata";

export async function getMeta(key: string): Promise<string | null> {
  await connectToDatabase();
  const record = await ExternalNewsCacheMetadata.findOne({ key })
    .select("value")
    .lean();
  return record?.value ?? null;
}

export async function setMeta(key: string, value: string): Promise<void> {
  await connectToDatabase();
  await ExternalNewsCacheMetadata.updateOne(
    { key },
    { $set: { value } },
    { upsert: true },
  );
}

export function getExternalNewsMaxStorage(): number {
  const configured = Number.parseInt(
    process.env.EXTERNAL_NEWS_MAX_STORAGE ?? "",
    10,
  );
  return Number.isInteger(configured) && configured > 0
    ? Math.min(configured, 2000)
    : 2000;
}
