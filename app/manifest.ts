import type { MetadataRoute } from "next";
import { connection } from "next/server";

import {
  fallbackWebsiteSettings,
  getPublicWebsiteSettings,
} from "@/lib/cms/settings";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  await connection();
  let settings = fallbackWebsiteSettings;
  try {
    settings = await getPublicWebsiteSettings();
  } catch (error) {
    console.error("[pwa] Unable to load manifest branding", error);
  }
  const icon = settings.logoUrl || "/app-logo.png";
  return {
    id: "/",
    name: settings.siteName,
    short_name: settings.shortName,
    description: settings.description,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: settings.backgroundColor,
    theme_color: settings.themeColor,
    lang: settings.defaultLanguage,
    icons: [
      { src: icon, sizes: "any", purpose: "any" },
      { src: "/app-logo.png", sizes: "1254x1254", type: "image/png", purpose: "maskable" },
    ],
  };
}
