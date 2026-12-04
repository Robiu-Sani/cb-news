import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export interface AdvertisementTrackingPayload {
  advertisementId: string;
  campaignId: string;
  placement: string;
  pathname: string;
  categoryId?: string;
  expiresAt: number;
}

function sign(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export function createAdvertisementTrackingToken(
  payload: AdvertisementTrackingPayload,
  secret: string,
): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body, secret)}`;
}

export function verifyAdvertisementTrackingToken(
  token: string,
  secret: string,
  now = Date.now(),
): AdvertisementTrackingPayload | null {
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra) return null;

  const expected = Buffer.from(sign(body, secret));
  const provided = Buffer.from(signature);
  if (
    expected.length !== provided.length ||
    !timingSafeEqual(expected, provided)
  ) {
    return null;
  }

  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const parsed = z
    .object({
      advertisementId: z.string().regex(/^[a-f0-9]{24}$/i),
      campaignId: z.string().regex(/^[a-f0-9]{24}$/i),
      placement: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
      pathname: z.string().startsWith("/").max(300),
      categoryId: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
      expiresAt: z.number().int().safe().gt(now),
    })
    .safeParse(payload);
  if (!parsed.success || parsed.data.pathname.startsWith("//")) {
    return null;
  }
  return parsed.data;
}

export function createAdvertisementVisitorHash(
  secret: string,
  address: string,
  userAgent: string,
): string {
  return createHmac("sha256", secret)
    .update(`visitor:${address.trim()}|${userAgent.slice(0, 256)}`)
    .digest("hex");
}

export function getAdvertisementRequestAddress(headers: Headers): string {
  const forwarded = headers
    .get("x-forwarded-for")
    ?.split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .at(-1);
  return (
    headers.get("cf-connecting-ip") ??
    headers.get("x-real-ip") ??
    forwarded ??
    "unknown"
  );
}

export function createAdvertisementEventKey(
  secret: string,
  payload: AdvertisementTrackingPayload,
  type: "impression" | "click",
  visitorHash: string,
  now = Date.now(),
): string {
  const day = new Date(now).toISOString().slice(0, 10);
  return createHmac("sha256", secret)
    .update(
      `${payload.advertisementId}:${payload.campaignId}:${payload.placement}:${type}:${visitorHash}:${day}`,
    )
    .digest("hex");
}
