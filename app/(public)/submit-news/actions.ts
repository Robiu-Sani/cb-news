"use server";

import { z } from "zod";

import { connectToDatabase } from "@/lib/mongodb";
import { UserSubmission } from "@/models/user-submission";

const submissionSchema = z.object({
  title: z.string().trim().min(5).max(220),
  description: z.string().trim().min(20).max(600),
  content: z.string().trim().min(50).max(50000),
  submitterName: z.string().trim().min(2).max(120),
  submitterEmail: z.email(),
});

export async function submitUserNews(formData: FormData) {
  const input = submissionSchema.parse({
    title: formData.get("title"),
    description: formData.get("description"),
    content: formData.get("content"),
    submitterName: formData.get("submitterName"),
    submitterEmail: formData.get("submitterEmail"),
  });
  await connectToDatabase();
  await UserSubmission.create(input);
}
