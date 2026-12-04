import type { Metadata } from "next";
import { Tiro_Bangla } from "next/font/google";
import type { CSSProperties } from "react";
import { Toaster } from "sonner";
import { connection } from "next/server";

import { QueryProvider } from "@/providers/query-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import { PwaRuntime } from "@/components/public/pwa-runtime";
import {
  fallbackWebsiteSettings,
  getPublicWebsiteSettings,
} from "@/lib/cms/settings";
import { getPublicBaseUrl } from "@/lib/seo";

import "./globals.css";

export const instant = false;

const tiroBangla = Tiro_Bangla({
  weight: "400",
  subsets: ["bengali", "latin"],
  display: "swap",
  variable: "--font-tiro-bangla",
});

async function loadWebsiteSettings() {
  try {
    return await getPublicWebsiteSettings();
  } catch (error) {
    console.error("[cms] Unable to load website settings", error);
    return fallbackWebsiteSettings;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const settings = await loadWebsiteSettings();
  const description =
    settings.seoDefaults.description || settings.description;
  const title = settings.seoDefaults.title || settings.siteName;
  const image = settings.seoDefaults.ogImage || settings.logoUrl;
  return {
    metadataBase: getPublicBaseUrl(),
    title: { default: title, template: `%s | ${settings.siteName}` },
    description,
    applicationName: settings.siteName,
    keywords: settings.seoDefaults.keywords,
    alternates: {
      canonical: "/",
      types: { "application/rss+xml": "/feed.xml" },
    },
    manifest: "/manifest.webmanifest",
    icons: { icon: settings.faviconUrl },
    openGraph: {
      type: "website",
      siteName: settings.siteName,
      locale: settings.defaultLanguage === "bn" ? "bn_BD" : "en_US",
      title,
      description,
      url: "/",
      images: image ? [image] : [],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: image ? [image] : [],
    },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();
  const settings = await loadWebsiteSettings();
  const content = (
    <>
      {children}
      <Toaster position="top-right" theme="system" />
      <PwaRuntime />
    </>
  );

  return (
    <html
      lang={settings.defaultLanguage}
      className={`${tiroBangla.variable} h-full antialiased`}
      style={
        {
          "--site-primary": settings.themeColor,
          "--site-background": settings.backgroundColor,
        } as CSSProperties
      }
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <QueryProvider>
          <ThemeProvider defaultTheme={settings.defaultTheme}>
            {content}
          </ThemeProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
