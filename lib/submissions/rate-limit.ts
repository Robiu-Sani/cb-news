import "server-only";

import { createHash } from "node:crypto";

import { ApiError } from "@/lib/api-error";
import { connectToDatabase } from "@/lib/mongodb";
import { SubmissionRateLimit } from "@/models/submission-rate-limit";

export function getClientAddress(requestHeaders: Headers): string {
  const forwarded = requestHeaders
    .get("x-forwarded-for")
    ?.split(",")
    .map((address) => address.trim())
    .filter(Boolean)
    .at(-1);
  return (
    requestHeaders.get("cf-connecting-ip") ??
    requestHeaders.get("x-real-ip") ??
    forwarded ??
    "unknown"
  );
}

function rateKey(scope: string, value: string): string {
  return createHash("sha256")
    .update(`${scope}:${value.trim().toLowerCase()}`)
    .digest("hex");
}

export async function consumeSubmissionRateLimit(options: {
  scope: string;
  value: string;
  maximum: number;
  windowMs: number;
}): Promise<void> {
  await connectToDatabase();
  const now = new Date();
  const cutoff = new Date(now.getTime() - options.windowMs);
  const key = rateKey(options.scope, options.value);
  const expiry = new Date(now.getTime() + options.windowMs);

  const reset = await SubmissionRateLimit.findOneAndUpdate(
    { key, windowStartedAt: { $lte: cutoff } },
    {
      $set: {
        windowStartedAt: now,
        count: 1,
        expiresAt: expiry,
      },
    },
    { returnDocument: "after" },
  ).exec();
  if (reset) return;

  const incremented = await SubmissionRateLimit.findOneAndUpdate(
    {
      key,
      windowStartedAt: { $gt: cutoff },
      count: { $lt: options.maximum },
    },
    { $inc: { count: 1 } },
    { returnDocument: "after" },
  ).exec();
  if (incremented) return;

  const current = await SubmissionRateLimit.findOne({ key })
    .select("windowStartedAt count")
    .lean()
    .exec();
  if (current && current.windowStartedAt > cutoff) {
    if (current.count >= options.maximum) {
      throw new ApiError("Submission rate limit exceeded. Please try again later.", 429);
    }
    const retried = await SubmissionRateLimit.findOneAndUpdate(
      {
        key,
        windowStartedAt: { $gt: cutoff },
        count: { $lt: options.maximum },
      },
      { $inc: { count: 1 } },
      { returnDocument: "after" },
    ).exec();
    if (retried) return;
    throw new ApiError("Submission rate limit exceeded. Please try again later.", 429);
  }

  try {
    await SubmissionRateLimit.create({
      key,
      windowStartedAt: now,
      count: 1,
      expiresAt: expiry,
    });
  } catch (error) {
    if (
      typeof error !== "object" ||
      error === null ||
      !("code" in error) ||
      error.code !== 11000
    ) {
      throw error;
    }

    const retried = await SubmissionRateLimit.findOneAndUpdate(
      {
        key,
        windowStartedAt: { $gt: cutoff },
        count: { $lt: options.maximum },
      },
      { $inc: { count: 1 } },
      { returnDocument: "after" },
    ).exec();
    if (!retried) {
      throw new ApiError("Submission rate limit exceeded. Please try again later.", 429);
    }
  }
}
