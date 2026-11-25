import { z } from "zod";

const publicEnvironmentSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.url().default("http://localhost:3000"),
  NEXT_PUBLIC_APP_NAME: z.string().trim().min(1).default("Code Biruni"),
  NEXT_PUBLIC_APP_SHORT_NAME: z
    .string()
    .trim()
    .min(1)
    .default("CB"),
  NEXT_PUBLIC_APP_LOGO: z.string().trim().optional(),
});

export const publicEnv = publicEnvironmentSchema.parse({
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || undefined,
  NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME || undefined,
  NEXT_PUBLIC_APP_SHORT_NAME:
    process.env.NEXT_PUBLIC_APP_SHORT_NAME || undefined,
  NEXT_PUBLIC_APP_LOGO: process.env.NEXT_PUBLIC_APP_LOGO || undefined,
});
