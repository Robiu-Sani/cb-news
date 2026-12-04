import { z } from "zod";

const optionalText = (max: number) =>
  z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().trim().max(max).optional(),
  );

const urlOrPath = z
    .string()
    .trim()
    .max(1000)
    .refine(
      (value) =>
        (value.startsWith("/") && !value.startsWith("//")) ||
        /^https?:\/\//i.test(value),
      {
      message: "Enter an HTTP(S) URL or a path beginning with /.",
      },
    );

const optionalUrl = z.preprocess(
  (value) => (value === "" ? undefined : value),
  urlOrPath.optional(),
);

const httpUrl = z.url().refine((value) => {
  const protocol = new URL(value).protocol;
  return protocol === "https:" || protocol === "http:";
});

const optionalExternalUrl = z.preprocess(
  (value) => (value === "" ? undefined : value),
  httpUrl.max(1000).optional(),
);

const safeHref = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(
    (value) =>
      (value.startsWith("/") && !value.startsWith("//")) ||
      /^https?:\/\//i.test(value),
    { message: "Use a local path or HTTP(S) URL." },
  );

export const websiteSettingsInputSchema = z.object({
  siteName: z.string().trim().min(1).max(100),
  siteNameBn: z.string().trim().min(1).max(120),
  shortName: z.string().trim().min(1).max(30),
  description: optionalText(500),
  descriptionBn: optionalText(600),
  tagline: optionalText(200),
  taglineBn: optionalText(240),
  logoUrl: optionalUrl,
  faviconUrl: optionalUrl,
  contactAddress: optionalText(500),
  contactPhone: optionalText(80),
  contactEmail: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.email().max(254).optional(),
  ),
  officeHours: optionalText(240),
  mapUrl: optionalExternalUrl,
  defaultLanguage: z.enum(["bn", "en"]),
  defaultTheme: z.enum(["light", "dark", "system"]),
  themeColor: z.string().regex(/^#[0-9a-f]{6}$/i),
  backgroundColor: z.string().regex(/^#[0-9a-f]{6}$/i),
  socialLinks: z.object({
    facebook: optionalExternalUrl,
    youtube: optionalExternalUrl,
    instagram: optionalExternalUrl,
    x: optionalExternalUrl,
    linkedin: optionalExternalUrl,
    tiktok: optionalExternalUrl,
  }),
  seoDefaults: z.object({
    title: optionalText(70),
    description: optionalText(200),
    keywords: z.array(z.string().trim().min(1).max(50)).max(30),
    ogImage: optionalUrl,
  }),
});

export type WebsiteSettingsInput = z.infer<typeof websiteSettingsInputSchema>;

const footerLinkSchema = z.object({
  label: z.string().trim().min(1).max(100),
  labelBn: optionalText(120),
  href: safeHref,
});

const footerColumnSchema = z.object({
  title: z.string().trim().min(1).max(100),
  titleBn: optionalText(120),
  links: z.array(footerLinkSchema).max(30),
});

export const footerSettingsInputSchema = z.object({
  logoUrl: optionalUrl,
  description: optionalText(500),
  descriptionBn: optionalText(600),
  address: optionalText(500),
  phone: optionalText(80),
  email: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.email().max(254).optional(),
  ),
  socialLinks: z.object({
    facebook: optionalExternalUrl,
    youtube: optionalExternalUrl,
    instagram: optionalExternalUrl,
    x: optionalExternalUrl,
    linkedin: optionalExternalUrl,
    tiktok: optionalExternalUrl,
    whatsapp: optionalExternalUrl,
    telegram: optionalExternalUrl,
    pinterest: optionalExternalUrl,
    snapchat: optionalExternalUrl,
    threads: optionalExternalUrl,
    reddit: optionalExternalUrl,
    discord: optionalExternalUrl,
    twitch: optionalExternalUrl,
    github: optionalExternalUrl,
    bluesky: optionalExternalUrl,
    mastodon: optionalExternalUrl,
    medium: optionalExternalUrl,
  }),
  copyrightText: optionalText(300),
  copyrightTextBn: optionalText(360),
  developerCredit: optionalText(200),
  developerCreditBn: optionalText(240),
  importantPages: z.array(footerLinkSchema).max(30),
  columns: z.array(footerColumnSchema).max(8),
  newsletterEnabled: z.boolean(),
  newsletterTitle: optionalText(160),
  newsletterDescription: optionalText(500),
  calloutTitle: optionalText(180),
  calloutTitleBn: optionalText(200),
  calloutDescription: optionalText(500),
  calloutDescriptionBn: optionalText(600),
});

export type FooterSettingsInput = z.infer<typeof footerSettingsInputSchema>;

interface MenuItemInput {
  label: string;
  labelBn?: string;
  href: string;
  order: number;
  isVisible: boolean;
  isExternal: boolean;
  children: MenuItemInput[];
}

const menuItemSchema: z.ZodType<MenuItemInput> = z.lazy(() =>
  z.object({
    label: z.string().trim().min(1).max(100),
    labelBn: optionalText(120),
    href: safeHref,
    order: z.number().int().min(0).max(10000),
    isVisible: z.boolean(),
    isExternal: z.boolean(),
    children: z.array(menuItemSchema).max(50).default([]),
  }),
);

export const primaryMenuInputSchema = z.object({
  title: z.string().trim().min(1).max(100),
  isActive: z.boolean(),
  items: z.array(menuItemSchema).max(50),
});

export const pageContentInputSchema = z
  .object({
    id: z.string().optional(),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(1)
      .max(120)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    titleBn: optionalText(180),
    titleEn: optionalText(160),
    content: z.string().trim().min(1).max(100000),
    featuredImage: optionalUrl,
    gallery: z.array(urlOrPath).max(30),
    status: z.enum(["draft", "published"]),
    seo: z.object({
      title: optionalText(70),
      description: optionalText(200),
      keywords: z.array(z.string().trim().min(1).max(50)).max(30),
      canonicalUrl: optionalExternalUrl,
      ogImage: optionalUrl,
    }),
  })
  .refine((page) => page.titleBn || page.titleEn, {
    message: "Enter a Bengali or English page title.",
    path: ["titleBn"],
  })
  .refine(
    (page) =>
      !new Set([
        "admin",
        "api",
        "author",
        "category",
        "industry",
        "latest",
        "markets",
        "news",
        "search",
        "sports",
        "submit-news",
        "trending",
        "videos",
      ]).has(page.slug),
    {
      message: "This slug is reserved for an application route.",
      path: ["slug"],
    },
  );

export const contactMessageInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(254),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(10).max(10000),
});

export const contactReplyInputSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i),
  body: z.string().trim().min(1).max(10000),
});
