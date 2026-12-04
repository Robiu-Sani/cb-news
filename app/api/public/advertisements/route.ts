import { connection } from "next/server";

import {
  getLegacyPublicAdvertisements,
  getPublicAdvertisements,
} from "@/lib/advertisements/service";

const legacyPlacements = new Set([
  "homeHero",
  "homepageSidebar",
  "articleInline",
  "sidebar",
  "footer",
]);

export async function GET(request: Request) {
  await connection();
  try {
    const url = new URL(request.url);
    const requestedPlacement = url.searchParams.get("placement") ?? "";
    if (
      !url.searchParams.has("slot") &&
      legacyPlacements.has(requestedPlacement)
    ) {
      const items = await getLegacyPublicAdvertisements(requestedPlacement);
      return Response.json(
        { items },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    const placement = url.searchParams.get("slot") ?? requestedPlacement;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(placement)) {
      return Response.json({ error: "A valid advertisement slot is required." }, { status: 400 });
    }
    const pathname = url.searchParams.get("path") ?? "/";
    if (!pathname.startsWith("/") || pathname.startsWith("//")) {
      return Response.json({ error: "A valid target path is required." }, { status: 400 });
    }
    const result = await getPublicAdvertisements({
      placement,
      pathname,
      categoryId: url.searchParams.get("category") ?? undefined,
    });
    return Response.json(
      { slot: result.slot, items: result.items },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("[api] advertisements unavailable", error);
    return Response.json(
      { error: "Advertisements unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
