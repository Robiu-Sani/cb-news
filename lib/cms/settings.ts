import "server-only";

import { connection } from "next/server";

import {
  APP_LOGO,
  APP_NAME,
  APP_SHORT_NAME,
  ENV_APP_NAME,
  ENV_APP_SHORT_NAME,
} from "@/lib/branding";
import { connectToDatabase } from "@/lib/mongodb";
import { FooterSettings } from "@/models/footer-settings";
import { Menu } from "@/models/menu";
import { PageContent } from "@/models/page-content";
import { WebsiteSettings } from "@/models/website-settings";

export interface PublicWebsiteSettings {
  siteName: string;
  siteNameBn: string;
  shortName: string;
  description: string;
  descriptionBn: string;
  tagline: string;
  taglineBn: string;
  logoUrl: string;
  faviconUrl: string;
  contactAddress: string;
  contactPhone: string;
  contactEmail: string;
  officeHours: string;
  mapUrl: string;
  defaultLanguage: "bn" | "en";
  defaultTheme: "light" | "dark" | "system";
  themeColor: string;
  backgroundColor: string;
  socialLinks: Record<string, string>;
  seoDefaults: {
    title: string;
    description: string;
    keywords: string[];
    ogImage: string;
  };
}

export interface PublicMenuItem {
  label: string;
  labelBn: string;
  href: string;
  order: number;
  isVisible: boolean;
  isExternal: boolean;
  children: PublicMenuItem[];
}

export const fallbackWebsiteSettings: PublicWebsiteSettings = {
  siteName: APP_NAME,
  siteNameBn: ENV_APP_NAME || "কোড বিরুনি",
  shortName: APP_SHORT_NAME,
  description:
    `${APP_NAME} is a newsroom for clear, useful and accountable reporting.`,
  descriptionBn: "বিশ্বস্ত সংবাদ, বস্তুনিষ্ঠ বিশ্লেষণ ও তথ্যভিত্তিক গল্প।",
  tagline: "",
  taglineBn: "",
  logoUrl: APP_LOGO || "/logo.png",
  faviconUrl: "/favicon.ico",
  contactAddress: "",
  contactPhone: "",
  contactEmail: "",
  officeHours: "",
  mapUrl: "",
  defaultLanguage: "bn",
  defaultTheme: "system",
  themeColor: "#2563eb",
  backgroundColor: "#f7f7f5",
  socialLinks: {},
  seoDefaults: {
    title: `${APP_NAME} | News, clearly.`,
    description:
      `${APP_NAME} is a newsroom for clear, useful and accountable reporting.`,
    keywords: [],
    ogImage: APP_LOGO || "/logo.png",
  },
};

export async function getPublicWebsiteSettings(): Promise<PublicWebsiteSettings> {
  await connection();
  await connectToDatabase();
  const saved = await WebsiteSettings.findOne({ key: "global" }).lean().exec();
  if (!saved) return fallbackWebsiteSettings;

  return {
    ...fallbackWebsiteSettings,
    siteName: ENV_APP_NAME || saved.siteName || fallbackWebsiteSettings.siteName,
    siteNameBn:
      ENV_APP_NAME || saved.siteNameBn || fallbackWebsiteSettings.siteNameBn,
    shortName:
      ENV_APP_SHORT_NAME ||
      ENV_APP_NAME ||
      saved.shortName ||
      fallbackWebsiteSettings.shortName,
    description: saved.description || fallbackWebsiteSettings.description,
    descriptionBn: saved.descriptionBn || fallbackWebsiteSettings.descriptionBn,
    tagline: saved.tagline ?? "",
    taglineBn: saved.taglineBn ?? "",
    logoUrl: APP_LOGO || saved.logoUrl || fallbackWebsiteSettings.logoUrl,
    faviconUrl: saved.faviconUrl || fallbackWebsiteSettings.faviconUrl,
    contactAddress: saved.contactAddress ?? "",
    contactPhone: saved.contactPhone ?? "",
    contactEmail: saved.contactEmail ?? "",
    officeHours: saved.officeHours ?? "",
    mapUrl: saved.mapUrl ?? "",
    defaultLanguage: saved.defaultLanguage,
    defaultTheme: saved.defaultTheme,
    themeColor: saved.themeColor || fallbackWebsiteSettings.themeColor,
    backgroundColor:
      saved.backgroundColor || fallbackWebsiteSettings.backgroundColor,
    socialLinks: Object.fromEntries(
      Object.entries(saved.socialLinks ?? {}).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    ),
    seoDefaults: {
      title: saved.seoDefaults?.title || fallbackWebsiteSettings.seoDefaults.title,
      description:
        saved.seoDefaults?.description ||
        fallbackWebsiteSettings.seoDefaults.description,
      keywords: saved.seoDefaults?.keywords ?? [],
      ogImage:
        saved.seoDefaults?.ogImage || fallbackWebsiteSettings.seoDefaults.ogImage,
    },
  };
}

export async function getPublicFooterSettings() {
  await connection();
  await connectToDatabase();
  return FooterSettings.findOne({ key: "global" }).lean().exec();
}

export async function getPublicPrimaryMenu() {
  await connection();
  await connectToDatabase();
  const menu = await Menu.findOne({ key: "primary", isActive: true })
    .lean()
    .exec();
  if (!menu) return null;
  const normalizeItem = (
    item: (typeof menu.items)[number],
  ): PublicMenuItem => ({
    label: item.label,
    labelBn: item.labelBn ?? "",
    href: item.href,
    order: item.order,
    isVisible: item.isVisible,
    isExternal: item.isExternal,
    children: (item.children ?? []).map(normalizeItem),
  });
  return {
    items: menu.items.map(normalizeItem),
  };
}

const defaultPages = [
  { slug: "about", title: "About Us", titleBn: "\u09b8\u09ae\u09cd\u09aa\u09b0\u09cd\u0995\u09c7", content: "<p>We publish clear, useful reporting about the events that matter to our readers. Our newsroom aims to verify information, explain context, and correct mistakes when they occur.</p><h2>Our work</h2><p>We cover public affairs, business, markets, sports, culture, and community life. Reader feedback and responsible reporting are central to our work.</p>" },
  { slug: "contact", title: "Contact Us", titleBn: "\u09af\u09cb\u0997\u09be\u09af\u09cb\u0997", content: "<p>Use the form below to contact our newsroom about a story, correction, suggestion, or other question. Your message will be sent to the relevant team.</p>" },
  { slug: "privacy-policy", title: "Privacy Policy", titleBn: "\u0997\u09cb\u09aa\u09a8\u09c0\u09df\u09a4\u09be \u09a8\u09c0\u09a4\u09bf", content: "<h2>Information we collect</h2><p>Information you provide when creating an account, submitting a story, or contacting us is used to operate the service and respond to your requests. Limited security and administrative logs may also be kept.</p><h2>How information is used</h2><p>We do not sell personal information. We use it to provide the service, prevent abuse, and respond to lawful requests.</p><h2>Your choices</h2><p>Contact us through the contact page with questions or requests about your account information. Essential cookies may be used to keep the service working.</p>" },
  { slug: "terms", title: "Terms and Conditions", titleBn: "\u09ac\u09cd\u09af\u09ac\u09b9\u09be\u09b0\u09c7\u09b0 \u09b6\u09b0\u09cd\u09a4", content: "<h2>Using this site</h2><p>Use this site lawfully. Do not interfere with its security, misuse automated collection, or violate another person's rights.</p><h2>News and external links</h2><p>Articles are provided for general information. Market and finance coverage is not personal investment advice. External sites are responsible for their own content and policies.</p><h2>Changes</h2><p>Features and these terms may change over time. Continued use after an update is subject to the revised terms.</p>" },
  { slug: "editorial-policy", title: "Editorial Policy", titleBn: "\u09b8\u09ae\u09cd\u09aa\u09be\u09a6\u09a8\u09be \u09a8\u09c0\u09a4\u09bf\u09ae\u09be\u09b2\u09be", content: "<h2>Accuracy and verification</h2><p>We check facts, names, dates, and relevant records before publication. News, analysis, and opinion should be clearly distinguished.</p><h2>Fairness and independence</h2><p>Editorial decisions are independent of advertisers. We seek relevant perspectives and give people named in coverage a fair opportunity to respond.</p><h2>Corrections</h2><p>Send the article link and correction details through the contact page. We review reports and update stories when warranted.</p>" },
  { slug: "advertisement-policy", title: "Advertisement Policy", titleBn: "\u09ac\u09bf\u099c\u09cd\u099e\u09be\u09aa\u09a8 \u09a8\u09c0\u09a4\u09bf\u09ae\u09be\u09b2\u09be", content: "<h2>Clear labeling</h2><p>Advertisements and sponsored content are labeled so readers can distinguish them from newsroom reporting.</p><h2>Editorial independence</h2><p>Advertising does not guarantee coverage or influence editorial decisions. Advertisers do not select or edit newsroom stories.</p><h2>Questions</h2><p>Contact us through the contact page about advertising placements or this policy.</p>" },
  { slug: "submission-policy", title: "Submission Policy", titleBn: "\u09b8\u0982\u09ac\u09be\u09a6 \u09aa\u09be\u09a0\u09be\u09a8\u09cb\u09b0 \u09a8\u09c0\u09a4\u09bf", content: "<h2>Submitting a story</h2><p>Include the time, place, source, and supporting records when possible. Do not submit another person's work or images as your own without permission.</p><h2>Review</h2><p>Submissions are checked and reviewed before publication. Sending a story does not guarantee publication; editors may request details or make edits.</p><h2>Sensitive information</h2><p>Consider personal safety before sharing sensitive details. This form is not an emergency service.</p>" },
] as const;

export function isBuiltInPageSlug(slug: string) {
  return defaultPages.some((page) => page.slug === slug);
}

export async function ensureBuiltInPages() {
  await connectToDatabase();
  await Promise.all(
    defaultPages.map((page) =>
      PageContent.updateOne(
        { slug: page.slug },
        {
          $setOnInsert: {
            ...page,
            content: page.content,
            status: "published",
            publishedAt: new Date(),
            isSystem: true,
            seo: { keywords: [] },
          },
        },
        { upsert: true },
      ).exec(),
    ),
  );
}
