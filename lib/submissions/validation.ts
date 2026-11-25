import { Types } from "mongoose";
import { z } from "zod";

const optionalText = (maximumLength: number) =>
  z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    z.string().trim().max(maximumLength).optional(),
  );

const optionalHttpUrl = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z
    .url()
    .refine((value) => ["http:", "https:"].includes(new URL(value).protocol))
    .optional(),
);

export const publicSubmissionSchema = z.object({
  title: z.string().trim().min(5).max(220),
  description: z.string().trim().min(20).max(600),
  content: z.string().trim().min(50).max(50000),
  submitterName: z.string().trim().min(2).max(120),
  submitterEmail: z.email().max(254).trim().toLowerCase(),
  submitterPhone: optionalText(40),
  category: z.string().refine(Types.ObjectId.isValid),
  subCategory: z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    z.string().refine(Types.ObjectId.isValid).optional(),
  ),
  location: optionalText(160),
  featuredImage: optionalHttpUrl,
  supportingImages: z.array(optionalHttpUrl).max(4).optional(),
  originalUrl: optionalHttpUrl,
  additionalInfo: optionalText(10000),
  honeypot: z.string().max(0),
});
