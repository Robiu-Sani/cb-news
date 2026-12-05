import { connection } from "next/server";
import { z } from "zod";

import { apiErrorResponse, ApiError } from "@/lib/api-error";
import { connectToDatabase } from "@/lib/mongodb";
import {
  consumeSubmissionRateLimit,
  getClientAddress,
} from "@/lib/submissions/rate-limit";
import { PushSubscription } from "@/models/push-subscription";

const allowedTopics = [
  "breaking-news",
  "sports-alerts",
  "new-videos",
  "announcements",
] as const;
const subscriptionSchema = z.object({
  endpoint: z
    .url()
    .refine((value) => {
      const { protocol, hostname } = new URL(value);
      const url = new URL(value);
      return (
        protocol === "https:" &&
        (!url.port || url.port === "443") &&
        !url.username &&
        !url.password &&
        (hostname === "fcm.googleapis.com" ||
          hostname === "updates.push.services.mozilla.com" ||
          hostname === "push.services.mozilla.com" ||
          hostname === "web.push.apple.com" ||
          hostname.endsWith(".notify.windows.com"))
      );
    }, "Unsupported push service endpoint."),
  expirationTime: z.number().positive().nullable().optional(),
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{20,200}$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{16,100}$/),
  }),
});
const requestSchema = z.object({
  subscription: subscriptionSchema,
  topics: z.array(z.enum(allowedTopics)).min(1).max(4),
});

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

async function ensureConfigured() {
  if (
    !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
    !process.env.VAPID_PRIVATE_KEY ||
    !process.env.VAPID_SUBJECT
  ) {
    throw new ApiError("Push notifications are not configured.", 503);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    if (!isSameOrigin(request)) {
      throw new ApiError("Push subscriptions must be managed from this site.", 403);
    }
    await ensureConfigured();
    const body = await request.json().catch(() => {
      throw new ApiError("Push subscription JSON is invalid.", 400);
    });
    const input = requestSchema.parse(body);
    await consumeSubmissionRateLimit({
      scope: "push-subscription-ip",
      value: getClientAddress(request.headers),
      maximum: 10,
      windowMs: 60 * 60 * 1000,
    });
    await connectToDatabase();
    await PushSubscription.findOneAndUpdate(
      { endpoint: input.subscription.endpoint },
      {
        $set: {
          keys: input.subscription.keys,
          topics: input.topics,
          expirationTime: input.subscription.expirationTime
            ? new Date(input.subscription.expirationTime)
            : undefined,
          userAgent: request.headers.get("user-agent")?.slice(0, 500),
          isActive: true,
        },
        $setOnInsert: { endpoint: input.subscription.endpoint },
      },
      { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
    ).exec();
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  await connection();
  try {
    if (!isSameOrigin(request)) {
      throw new ApiError("Push subscriptions must be managed from this site.", 403);
    }
    const body = await request.json().catch(() => {
      throw new ApiError("Push subscription JSON is invalid.", 400);
    });
    const input = z.object({ endpoint: subscriptionSchema.shape.endpoint }).parse(body);
    await connectToDatabase();
    await PushSubscription.updateOne(
      { endpoint: input.endpoint },
      { $set: { isActive: false } },
    ).exec();
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
