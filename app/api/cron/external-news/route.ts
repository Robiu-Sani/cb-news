import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";

import { apiErrorResponse } from "@/lib/api-error";
import { fetchScheduledExternalNews } from "@/lib/external-news/service";
import { getServerEnv } from "@/lib/env";

function isAuthorized(request: Request): boolean {
  const secret = getServerEnv().CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!secret || !authorization) return false;

  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(authorization);
  return (
    expected.length === actual.length && timingSafeEqual(expected, actual)
  );
}

async function handleCron(request: Request) {
  await connection();
  try {
    if (!getServerEnv().CRON_SECRET) {
      return Response.json(
        { error: "CRON_SECRET is not configured." },
        { status: 503 },
      );
    }
    if (!isAuthorized(request)) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }
    return Response.json({ results: await fetchScheduledExternalNews() });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function GET(request: Request) {
  return handleCron(request);
}

export async function POST(request: Request) {
  return handleCron(request);
}
