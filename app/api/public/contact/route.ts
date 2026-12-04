import { connection } from "next/server";

import { apiErrorResponse, ApiError } from "@/lib/api-error";
import { contactMessageInputSchema } from "@/lib/cms/validation";
import { connectToDatabase } from "@/lib/mongodb";
import {
  consumeSubmissionRateLimit,
  getClientAddress,
} from "@/lib/submissions/rate-limit";
import { ContactMessage } from "@/models/contact-message";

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

export async function POST(request: Request) {
  await connection();
  try {
    if (!isSameOrigin(request)) {
      throw new ApiError("Contact messages must be submitted from this site.", 403);
    }
    if (!request.headers.get("content-type")?.includes("application/json")) {
      throw new ApiError("Submit the contact form as JSON.", 415);
    }
    const declaredLength = Number(request.headers.get("content-length") ?? 0);
    if (declaredLength > 16 * 1024) {
      throw new ApiError("Contact message is too large.", 413);
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ApiError("Contact message JSON is invalid.", 400);
    }
    const input = contactMessageInputSchema.parse(body);
    await consumeSubmissionRateLimit({
      scope: "contact-message-ip",
      value: getClientAddress(request.headers),
      maximum: 5,
      windowMs: 60 * 60 * 1000,
    });
    await connectToDatabase();
    const message = await ContactMessage.create(input);
    return Response.json(
      { ok: true, id: message._id.toString() },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
