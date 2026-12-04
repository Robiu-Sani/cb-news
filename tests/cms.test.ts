import assert from "node:assert/strict";
import test from "node:test";

import {
  contactMessageInputSchema,
  footerSettingsInputSchema,
  pageContentInputSchema,
  primaryMenuInputSchema,
  websiteSettingsInputSchema,
} from "@/lib/cms/validation";
import { getPublicBaseUrl } from "@/lib/seo";
import { sanitizeArticleHtml } from "@/lib/sanitize-html";

test("page validation accepts bilingual policy content and optional media/SEO", () => {
  const parsed = pageContentInputSchema.safeParse({
    slug: "editorial-policy",
    titleBn: "সম্পাদকীয় নীতিমালা",
    titleEn: "Editorial Policy",
    content: "<h2>Our standards</h2><p>Clear corrections.</p>",
    featuredImage: "/images/editorial.jpg",
    gallery: ["/images/team.jpg", "https://cdn.example.com/office.jpg"],
    status: "published",
    seo: {
      title: "Editorial standards",
      description: "How the newsroom reports and corrects its work.",
      keywords: ["editorial", "standards"],
      canonicalUrl: "https://news.example.com/editorial-policy",
      ogImage: "/images/editorial-og.jpg",
    },
  });
  assert.equal(parsed.success, true);
});

test("page validation rejects reserved paths, unsafe media URLs, and missing titles", () => {
  const base = {
    titleBn: "একটি পৃষ্ঠা",
    content: "<p>Body</p>",
    gallery: [],
    status: "draft",
    seo: { keywords: [] },
  };
  assert.equal(
    pageContentInputSchema.safeParse({ ...base, slug: "news" }).success,
    false,
  );
  assert.equal(
    pageContentInputSchema.safeParse({
      ...base,
      slug: "about-us",
      featuredImage: "javascript:alert(1)",
    }).success,
    false,
  );
  assert.equal(
    pageContentInputSchema.safeParse({
      ...base,
      slug: "about-us",
      titleBn: "",
    }).success,
    false,
  );
});

test("nested primary menus accept safe links and reject script protocols", () => {
  const item = {
    label: "News",
    labelBn: "সংবাদ",
    href: "/latest",
    order: 0,
    isVisible: true,
    isExternal: false,
    children: [
      {
        label: "About",
        labelBn: "পরিচিতি",
        href: "/about",
        order: 1,
        isVisible: true,
        isExternal: false,
        children: [],
      },
    ],
  };
  assert.equal(
    primaryMenuInputSchema.safeParse({
      title: "Main menu",
      isActive: true,
      items: [{
        ...item,
        children: [{ ...item.children[0], children: undefined }],
      }],
    }).success,
    true,
  );
  assert.equal(
    primaryMenuInputSchema.safeParse({
      title: "Unsafe menu",
      isActive: true,
      items: [{ ...item, href: "javascript:alert(1)" }],
    }).success,
    false,
  );
});

test("website and footer settings validate theme, contact, and link values", () => {
  const settings = {
    siteName: "News",
    siteNameBn: "সংবাদ",
    shortName: "News",
    defaultLanguage: "bn",
    defaultTheme: "system",
    themeColor: "#2563eb",
    backgroundColor: "#ffffff",
    socialLinks: { facebook: "https://facebook.com/example" },
    seoDefaults: { keywords: ["news"] },
  };
  assert.equal(websiteSettingsInputSchema.safeParse(settings).success, true);
  assert.equal(
    footerSettingsInputSchema.safeParse({
      socialLinks: { tiktok: "https://www.tiktok.com/@news" },
      importantPages: [],
      columns: [],
      newsletterEnabled: false,
    }).success,
    true,
  );
  assert.equal(
    websiteSettingsInputSchema.safeParse({
      ...settings,
      themeColor: "red",
      socialLinks: { facebook: "javascript:alert(1)" },
    }).success,
    false,
  );
  assert.equal(
    footerSettingsInputSchema.safeParse({
      socialLinks: {},
      importantPages: [{ label: "Bad", href: "javascript:alert(1)" }],
      columns: [],
      newsletterEnabled: false,
    }).success,
    false,
  );
});

test("public base URL accepts a hostname without a scheme", () => {
  const original = process.env.NEXT_PUBLIC_APP_URL;
  try {
    process.env.NEXT_PUBLIC_APP_URL = "www.example.com";
    assert.equal(getPublicBaseUrl().toString(), "https://www.example.com/");
  } finally {
    if (original === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = original;
  }
});

test("contact messages validate required fields and article HTML is sanitized", () => {
  assert.equal(
    contactMessageInputSchema.safeParse({
      name: "Rifat",
      email: "rifat@example.com",
      subject: "Newsroom contact",
      message: "Please contact me about an editorial question.",
    }).success,
    true,
  );
  assert.equal(
    contactMessageInputSchema.safeParse({
      name: "R",
      email: "not-an-email",
      subject: "",
      message: "short",
    }).success,
    false,
  );
  const cleaned = sanitizeArticleHtml(
    '<p>Allowed</p><script>alert("no")</script><img src="x" onerror="alert(1)">',
  );
  assert.match(cleaned, /Allowed/);
  assert.doesNotMatch(cleaned, /<script|onerror/);
});
