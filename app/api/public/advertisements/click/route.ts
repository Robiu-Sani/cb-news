import { connection } from "next/server";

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

export async function GET(request: Request) {
  await connection();
  const headers = {
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
  };
  try {
    const token = new URL(request.url).searchParams.get("token") ?? "";
    if (token.length > 2048) {
      return Response.json({ error: "Invalid advertisement link." }, { status: 400, headers });
    }
    const secret = getServerEnv().ADVERTISEMENT_TRACKING_SECRET;
    if (!secret) {
      return Response.json({ error: "Advertisement tracking is not configured." }, { status: 503, headers });
    }
    const payload = verifyAdvertisementTrackingToken(token, secret);
    const tracked = payload ? await validateTrackedAdvertisement(payload) : null;
    if (!payload || !tracked) {
      return Response.json({ error: "Advertisement link is unavailable." }, { status: 404, headers });
    }
    const visitorHash = createAdvertisementVisitorHash(
      secret,
      getAdvertisementRequestAddress(request.headers),
      request.headers.get("user-agent") ?? "",
    );
    await recordAdvertisementEvent(payload, "click", visitorHash, secret);
    return new Response(null, {
      status: 303,
      headers: { ...headers, Location: tracked.targetUrl.toString() },
    });
  } catch (error) {
    console.error("[api] advertisement click tracking failed", error);
    return Response.json({ error: "Advertisement could not be opened." }, { status: 503, headers });
  }
}
