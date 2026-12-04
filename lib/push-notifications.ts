import "server-only";

import webPush from "web-push";

import { getServerEnv } from "@/lib/env";
import { connectToDatabase } from "@/lib/mongodb";
import { PushSubscription } from "@/models/push-subscription";

export type PushTopic =
  | "breaking-news"
  | "sports-alerts"
  | "new-videos"
  | "announcements";

export async function sendPushNotification(
  topic: PushTopic,
  input: { title: string; body: string; href?: string },
) {
  const env = getServerEnv();
  if (
    !env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
    !env.VAPID_PRIVATE_KEY ||
    !env.VAPID_SUBJECT
  ) {
    throw new Error("Web Push is unavailable until all VAPID settings are configured.");
  }
  const href =
    input.href && input.href.startsWith("/") && !input.href.startsWith("//")
      ? input.href
      : "/";
  const payload = JSON.stringify({
    title: input.title.slice(0, 120),
    body: input.body.slice(0, 240),
    href,
  });
  webPush.setVapidDetails(
    env.VAPID_SUBJECT,
    env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY,
  );
  await connectToDatabase();
  const subscriptions = await PushSubscription.find({
    isActive: true,
    topics: topic,
  })
    .select("endpoint +keys.p256dh +keys.auth")
    .lean()
    .exec();
  const errors: string[] = [];
  let delivered = 0;
  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await webPush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: subscription.keys,
          },
          payload,
        );
        delivered += 1;
      } catch (error) {
        const statusCode =
          typeof error === "object" && error !== null && "statusCode" in error
            ? Number(error.statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          await PushSubscription.updateOne(
            { _id: subscription._id },
            { $set: { isActive: false } },
          ).exec();
          return;
        }
        console.error("[push] Delivery failed", {
          endpointHost: safeEndpointHost(subscription.endpoint),
          error,
        });
        errors.push(`${safeEndpointHost(subscription.endpoint)}: ${String(error)}`);
      }
    }),
  );
  if (errors.length) {
    throw new Error(
      `Web Push delivery failed for ${errors.length} subscription(s): ${errors.join("; ")}`,
    );
  }
  return { delivered, removed: subscriptions.length - delivered };
}

function safeEndpointHost(endpoint: string) {
  try {
    return new URL(endpoint).hostname;
  } catch {
    return "invalid endpoint";
  }
}
