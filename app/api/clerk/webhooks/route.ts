import { verifyWebhook } from "@clerk/nextjs/webhooks";
import type { NextRequest } from "next/server";

import { getServerEnv } from "@/lib/env";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/user";

function bootstrapRole(clerkId: string) {
  const { SUPER_ADMIN_CLERK_IDS } = getServerEnv();
  const ids = (SUPER_ADMIN_CLERK_IDS ?? "").split(",").map((id) => id.trim());
  return ids.includes(clerkId) ? "super-admin" as const : "contributor" as const;
}

export async function POST(request: NextRequest) {
  try {
    const { CLERK_WEBHOOK_SIGNING_SECRET, CLERK_WEBHOOK_SECRET } =
      getServerEnv();
    const signingSecret =
      CLERK_WEBHOOK_SIGNING_SECRET ?? CLERK_WEBHOOK_SECRET;
    if (!signingSecret) {
      return Response.json(
        { error: "Clerk webhook signing secret is not configured." },
        { status: 503 },
      );
    }

    const event = await verifyWebhook(request, { signingSecret });
    await connectToDatabase();

    if (event.type === "user.created" || event.type === "user.updated") {
      const data = event.data;
      const email =
        data.email_addresses.find(
          (item) => item.id === data.primary_email_address_id,
        )?.email_address ?? data.email_addresses[0]?.email_address;
      const displayName =
        [data.first_name, data.last_name].filter(Boolean).join(" ").trim() ||
        data.username ||
        email ||
        "Newsroom member";

      await User.findOneAndUpdate(
        { clerkId: data.id },
        {
          $set: {
            email,
            displayName,
            username: data.username ?? undefined,
            avatarUrl: data.image_url || undefined,
            isActive: true,
            deletedAt: undefined,
          },
          $setOnInsert: {
            clerkId: data.id,
            role: bootstrapRole(data.id),
          },
        },
        { upsert: true, setDefaultsOnInsert: true },
      ).exec();
    } else if (event.type === "user.deleted") {
      await User.updateOne(
        { clerkId: event.data.id },
        { $set: { isActive: false, deletedAt: new Date() } },
      ).exec();
    }

    return Response.json({ received: true });
  } catch (error) {
    console.error("[webhook] Clerk webhook verification failed", error);
    return Response.json(
      { error: "Invalid webhook signature." },
      { status: 400 },
    );
  }
}
