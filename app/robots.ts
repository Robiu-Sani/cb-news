import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { getPublicBaseUrl } from "@/lib/seo";

export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  const baseUrl = getPublicBaseUrl().toString().replace(/\/$/, "");
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/api/", "/submit-news/correct/"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
