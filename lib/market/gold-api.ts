import "server-only";
import { cacheLife } from "next/cache";

export interface GoldHistoryPoint {
  date: string;
  close: number;
  high: number;
  low: number;
}

export interface UsdBdtHistoryPoint {
  date: string;
  rate: number;
}

export interface GoldMarketData {
  spot: {
    priceUsdPerOunce: number;
    updatedAt: string | null;
    usdBdtRate: number | null;
    isStale: boolean;
  } | null;
  goldHistory: GoldHistoryPoint[];
  usdBdtHistory: UsdBdtHistoryPoint[];
  errors: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

async function readJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Provider returned HTTP ${response.status}`);
  return response.json();
}

async function readSpot() {
  const raw = await readJson("https://xaus.com/api/v1/spot");
  if (!isRecord(raw)) throw new Error("Gold spot response was invalid.");
  const xau = isRecord(raw.xau) ? raw.xau : null;
  const price = finiteNumber(xau?.price) ?? finiteNumber(raw.spot_usd_oz);
  if (price === null) throw new Error("Gold spot price was missing.");
  const rates = isRecord(raw.fx_rates) ? raw.fx_rates : null;
  const state = isRecord(raw.data_state) ? raw.data_state.status : null;
  return {
    priceUsdPerOunce: price,
    updatedAt: typeof raw.price_as_of === "string"
      ? raw.price_as_of
      : typeof raw.updated_at === "string"
        ? raw.updated_at
        : null,
    usdBdtRate: finiteNumber(rates?.BDT),
    isStale: raw.stale === true || state === "stale" || state === "unavailable",
  };
}

async function readGoldHistory(): Promise<GoldHistoryPoint[]> {
  const raw = await readJson("https://xaus.com/api/v1/history");
  if (!isRecord(raw) || !Array.isArray(raw.points)) {
    throw new Error("Gold history response was invalid.");
  }
  return raw.points.flatMap((entry): GoldHistoryPoint[] => {
    if (!isRecord(entry) || typeof entry.d !== "string") return [];
    const close = finiteNumber(entry.c);
    const high = finiteNumber(entry.h);
    const low = finiteNumber(entry.l);
    if (close === null || high === null || low === null) return [];
    return [{ date: entry.d, close, high, low }];
  }).sort((a, b) => a.date.localeCompare(b.date));
}

async function readUsdBdtHistory(): Promise<UsdBdtHistoryPoint[]> {
  const url = "https://fxconverter.tech/api/history?from=USD&to=BDT&range=5y&format=json";
  const raw = await readJson(url);
  if (!isRecord(raw) || !Array.isArray(raw.points)) {
    throw new Error("USD/BDT history response was invalid.");
  }
  return raw.points.flatMap((entry): UsdBdtHistoryPoint[] => {
    if (!isRecord(entry) || typeof entry.date !== "string") return [];
    const rate = finiteNumber(entry.rate);
    return rate !== null && rate > 0 ? [{ date: entry.date, rate }] : [];
  }).sort((a, b) => a.date.localeCompare(b.date));
}

async function getCachedSpot() {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  return readSpot();
}

async function getCachedGoldHistory() {
  "use cache";
  cacheLife({ stale: 3600, revalidate: 21600, expire: 86400 });
  return readGoldHistory();
}

async function getCachedUsdBdtHistory() {
  "use cache";
  cacheLife({ stale: 3600, revalidate: 86400, expire: 604800 });
  return readUsdBdtHistory();
}

export async function getGoldMarketData(): Promise<GoldMarketData> {
  const [spotResult, goldResult, fxResult] = await Promise.allSettled([
    getCachedSpot(),
    getCachedGoldHistory(),
    getCachedUsdBdtHistory(),
  ]);
  const errors: string[] = [];
  if (spotResult.status === "rejected") errors.push("Gold spot price is temporarily unavailable.");
  if (goldResult.status === "rejected") errors.push("Gold price history is temporarily unavailable.");
  if (fxResult.status === "rejected") errors.push("USD/BDT history is temporarily unavailable.");
  return {
    spot: spotResult.status === "fulfilled" ? spotResult.value : null,
    goldHistory: goldResult.status === "fulfilled" ? goldResult.value : [],
    usdBdtHistory: fxResult.status === "fulfilled" ? fxResult.value : [],
    errors,
  };
}
