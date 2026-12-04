import { connection } from "next/server";
import { z } from "zod";

import {
  createAdvertisementVisitorHash,
  getAdvertisementRequestAddress,
  verifyAdvertisementTrackingToken,
} from "@/lib/advertisements/tracking";
import {
  recordAdvertisementEvent,
  validateTrackedAdvertisement,
} from "@/lib/advertisements/service";
import { getServerEnv } from "@/lib/env";

const requestSchema = z.object({
  token: z.string().min(1).max(2048),
});

async function readLimitedJson(
  request: Request,
): Promise<{ value?: unknown; invalid: boolean; tooLarge: boolean }> {
  const reader = request.body?.getReader();
  if (!reader) return { invalid: true, tooLarge: false };
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > 4096) {
      await reader.cancel();
      return { invalid: false, tooLarge: true };
    }
    chunks.push(value);
  }
  try {
    return {
      value: JSON.parse(Buffer.concat(chunks).toString("utf8")),
      invalid: false,
      tooLarge: false,
    };
  } catch {
    return { invalid: true, tooLarge: false };
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const declaredLength = Number(request.headers.get("content-length") ?? 0);
    if (declaredLength > 4096) {
      return Response.json({ error: "Impression request is too large." }, { status: 413 });
    }
    const body = await readLimitedJson(request);
    if (body.tooLarge) {
      return Response.json({ error: "Impression request is too large." }, { status: 413 });
    }
    if (body.invalid) {
      return Response.json({ error: "Invalid impression request." }, { status: 400 });
    }
    const parsedBody = requestSchema.safeParse(body.value);
    if (!parsedBody.success) {
      return Response.json({ error: "Invalid impression request." }, { status: 400 });
    }
    const secret = getServerEnv().ADVERTISEMENT_TRACKING_SECRET;
    if (!secret) {
      return Response.json({ error: "Advertisement tracking is not configured." }, { status: 503 });
    }
    const payload = verifyAdvertisementTrackingToken(parsedBody.data.token, secret);
    if (!payload || !(await validateTrackedAdvertisement(payload))) {
      return Response.json({ error: "Advertisement token is invalid or expired." }, { status: 404 });
    }
    const visitorHash = createAdvertisementVisitorHash(
      secret,
      getAdvertisementRequestAddress(request.headers),
      request.headers.get("user-agent") ?? "",
    );
    await recordAdvertisementEvent(payload, "impression", visitorHash, secret);
    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[api] advertisement impression tracking failed", error);
    return Response.json({ error: "Impression could not be recorded." }, { status: 503 });
  }
}
