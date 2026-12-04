import "server-only";

import { z } from "zod";

const optionalString = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().trim().min(1).optional(),
);

const optionalUrl = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.url().optional(),
);

const serverEnvironmentSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    MONGODB_URI: optionalString,
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: optionalString,
    VAPID_PRIVATE_KEY: optionalString,
    VAPID_SUBJECT: optionalString,
    CLOUDINARY_CLOUD_NAME: optionalString,
    CLOUDINARY_API_KEY: optionalString,
    CLOUDINARY_API_SECRET: optionalString,
    YOUTUBE_API_KEY: optionalString,
    YOUTUBE_CHANNEL_ID: optionalString,
    GOLD_PRICE_API_KEY: optionalString,
    STOCK_MARKET_API_KEY: optionalString,
    MARKET_API_KEY: optionalString,
    MARKET_API_BASE_URL: optionalUrl,
    CRON_SECRET: optionalString,
    ADVERTISEMENT_TRACKING_SECRET: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z.string().trim().min(32).optional(),
    ),
    UPSTASH_REDIS_REST_URL: optionalUrl,
    UPSTASH_REDIS_REST_TOKEN: optionalString,
  })
  .superRefine((env, context) => {
    const requireTogether = (names: (keyof typeof env)[]) => {
      const configured = names.filter((name) => env[name] !== undefined);
      if (configured.length > 0 && configured.length < names.length) {
        context.addIssue({
          code: "custom",
          message: `Configure these variables together: ${names.join(", ")}`,
          path: [names[0]],
        });
      }
    };

    requireTogether([
      "NEXT_PUBLIC_VAPID_PUBLIC_KEY",
      "VAPID_PRIVATE_KEY",
      "VAPID_SUBJECT",
    ]);
    requireTogether([
      "CLOUDINARY_CLOUD_NAME",
      "CLOUDINARY_API_KEY",
      "CLOUDINARY_API_SECRET",
    ]);
    requireTogether(["MARKET_API_KEY", "MARKET_API_BASE_URL"]);
    requireTogether(["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"]);
    if (
      env.VAPID_SUBJECT &&
      !env.VAPID_SUBJECT.startsWith("mailto:") &&
      !env.VAPID_SUBJECT.startsWith("https://")
    ) {
      context.addIssue({
        code: "custom",
        message: "VAPID_SUBJECT must be a mailto: address or HTTPS URL.",
        path: ["VAPID_SUBJECT"],
      });
    }
  });

export type ServerEnvironment = z.infer<typeof serverEnvironmentSchema>;

export function getServerEnv(): ServerEnvironment {
  const result = serverEnvironmentSchema.safeParse(process.env);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid server environment: ${details}`);
  }

  return result.data;
}
