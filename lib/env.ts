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

const optionalPositiveInteger = z.preprocess(
  (value) => (value === "" || value === undefined ? undefined : Number(value)),
  z.number().int().positive().optional(),
);

const serverEnvironmentSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    MONGODB_URI: optionalString,
    CLERK_SECRET_KEY: optionalString,
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: optionalString,
    CLERK_WEBHOOK_SIGNING_SECRET: optionalString,
    CLERK_WEBHOOK_SECRET: optionalString,
    SUPER_ADMIN_CLERK_IDS: optionalString,
    CLOUDINARY_CLOUD_NAME: optionalString,
    CLOUDINARY_API_KEY: optionalString,
    CLOUDINARY_API_SECRET: optionalString,
    NEWSDATA_API_KEY: optionalString,
    YOUTUBE_API_KEY: optionalString,
    YOUTUBE_CHANNEL_ID: optionalString,
    GOLD_PRICE_API_KEY: optionalString,
    STOCK_MARKET_API_KEY: optionalString,
    MARKET_API_KEY: optionalString,
    MARKET_API_BASE_URL: optionalUrl,
    CRON_SECRET: optionalString,
    UPSTASH_REDIS_REST_URL: optionalUrl,
    UPSTASH_REDIS_REST_TOKEN: optionalString,
    NEWS_CACHE_TTL_DAYS: optionalPositiveInteger,
    NEWS_FETCH_BATCH_SIZE: optionalPositiveInteger,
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

    requireTogether(["CLERK_SECRET_KEY", "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"]);
    requireTogether([
      "CLOUDINARY_CLOUD_NAME",
      "CLOUDINARY_API_KEY",
      "CLOUDINARY_API_SECRET",
    ]);
    requireTogether(["MARKET_API_KEY", "MARKET_API_BASE_URL"]);
    requireTogether(["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"]);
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
