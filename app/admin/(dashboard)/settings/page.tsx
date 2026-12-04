import {
  saveFooterSettings,
  savePrimaryMenu,
  saveWebsiteSettings,
  sendPublicAnnouncement,
} from "@/app/admin/cms-actions";
import { requirePermission } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getPublicWebsiteSettings } from "@/lib/cms/settings";
import { FooterSettings } from "@/models/footer-settings";
import { Menu } from "@/models/menu";
import type { MenuItemFields } from "@/models/menu";

const fieldClass = "mt-1 h-10 w-full rounded border bg-background px-3 text-sm";
const textClass = "mt-1 w-full rounded border bg-background px-3 py-2 text-sm";
const footerSocials = [
  "facebook",
  "youtube",
  "instagram",
  "x",
  "linkedin",
  "tiktok",
  "whatsapp",
  "telegram",
  "pinterest",
  "snapchat",
  "threads",
  "reddit",
  "discord",
  "twitch",
  "github",
  "bluesky",
  "mastodon",
  "medium",
] as const;

export default async function WebsiteSettingsPage() {
  await requirePermission("settings.manage");
  await connectToDatabase();
  const [site, footer, menu] = await Promise.all([
    getPublicWebsiteSettings(),
    FooterSettings.findOne({ key: "global" }).lean().exec(),
    Menu.findOne({ key: "primary" }).lean().exec(),
  ]);
  const links = site.socialLinks;
  const footerLinks = footer?.socialLinks ?? {};
  const defaultItems: MenuItemFields[] = [
    { label: "Home", labelBn: "প্রচ্ছদ", href: "/", order: 0, isVisible: true, isExternal: false, children: [] },
    { label: "Industry", labelBn: "শিল্প", href: "/industry", order: 1, isVisible: true, isExternal: false, children: [] },
    { label: "Sports", labelBn: "খেলা", href: "/sports", order: 2, isVisible: true, isExternal: false, children: [] },
    { label: "Markets", labelBn: "বাজার", href: "/markets", order: 3, isVisible: true, isExternal: false, children: [] },
  ];
  const normalizeMenuItem = (item: MenuItemFields): MenuItemFields => ({
    ...item,
    children: (item.children ?? []).map(normalizeMenuItem),
  });
  const primaryItems = menu?.items.map(normalizeMenuItem) ?? defaultItems;

  return (
    <section className="mx-auto w-full max-w-5xl space-y-8">
      <header>
        <p className="text-xs font-semibold tracking-[0.18em] text-primary">CMS CONFIGURATION</p>
        <h1 className="mt-2 text-3xl font-semibold">Website settings</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Configure public branding, SEO defaults, footer content, and the nested primary menu.
        </p>
      </header>

      <form action={saveWebsiteSettings} className="space-y-5 rounded border bg-card p-5 sm:p-7">
        <h2 className="text-xl font-semibold">Brand and contact</h2>
        <p className="text-sm text-muted-foreground">
          When configured, NEXT_PUBLIC_APP_NAME, NEXT_PUBLIC_APP_SHORT_NAME, and
          NEXT_PUBLIC_APP_LOGO in the root .env take priority over saved CMS branding.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">Website name (English)<input className={fieldClass} name="siteName" defaultValue={site.siteName} required maxLength={100} /></label>
          <label className="text-sm">Website name (Bengali)<input className={fieldClass} name="siteNameBn" defaultValue={site.siteNameBn} required maxLength={120} /></label>
          <label className="text-sm">Short name<input className={fieldClass} name="shortName" defaultValue={site.shortName} required maxLength={30} /></label>
          <label className="text-sm">Logo URL<input className={fieldClass} name="logoUrl" defaultValue={site.logoUrl} /></label>
          <label className="text-sm">Favicon URL<input className={fieldClass} name="faviconUrl" defaultValue={site.faviconUrl} /></label>
          <label className="text-sm">Contact email<input className={fieldClass} name="contactEmail" type="email" defaultValue={site.contactEmail} /></label>
          <label className="text-sm">Phone<input className={fieldClass} name="contactPhone" defaultValue={site.contactPhone} /></label>
          <label className="text-sm">Office hours<input className={fieldClass} name="officeHours" defaultValue={site.officeHours} /></label>
          <label className="text-sm">Map URL<input className={fieldClass} name="mapUrl" type="url" defaultValue={site.mapUrl} /></label>
          <label className="text-sm">Default language<select className={fieldClass} name="defaultLanguage" defaultValue={site.defaultLanguage}><option value="bn">Bengali</option><option value="en">English</option></select></label>
          <label className="text-sm">Default theme<select className={fieldClass} name="defaultTheme" defaultValue={site.defaultTheme}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
          <label className="text-sm">Theme color<input className={fieldClass} name="themeColor" type="color" defaultValue={site.themeColor} /></label>
          <label className="text-sm">Background color<input className={fieldClass} name="backgroundColor" type="color" defaultValue={site.backgroundColor} /></label>
        </div>
        <label className="block text-sm">Address<textarea className={textClass} name="contactAddress" rows={2} defaultValue={site.contactAddress} /></label>
        <label className="block text-sm">Description (English)<textarea className={textClass} name="description" rows={2} defaultValue={site.description} /></label>
        <label className="block text-sm">Description (Bengali)<textarea className={textClass} name="descriptionBn" rows={2} defaultValue={site.descriptionBn} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">Tagline (English)<input className={fieldClass} name="tagline" defaultValue={site.tagline} /></label>
          <label className="text-sm">Tagline (Bengali)<input className={fieldClass} name="taglineBn" defaultValue={site.taglineBn} /></label>
        </div>

        <h3 className="border-t pt-5 text-lg font-semibold">Social accounts</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {(["facebook", "youtube", "instagram", "x", "linkedin", "tiktok"] as const).map((social) => (
            <label className="text-sm capitalize" key={social}>{social}<input className={fieldClass} name={social} type="url" defaultValue={links[social] ?? ""} /></label>
          ))}
        </div>

        <h3 className="border-t pt-5 text-lg font-semibold">Default SEO</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">SEO title<input className={fieldClass} name="seoTitle" defaultValue={site.seoDefaults.title} maxLength={70} /></label>
          <label className="text-sm">Open Graph image URL<input className={fieldClass} name="seoOgImage" defaultValue={site.seoDefaults.ogImage} /></label>
        </div>
        <label className="block text-sm">SEO description<textarea className={textClass} name="seoDescription" rows={2} defaultValue={site.seoDefaults.description} maxLength={200} /></label>
        <label className="block text-sm">SEO keywords (comma separated)<input className={fieldClass} name="seoKeywords" defaultValue={site.seoDefaults.keywords.join(", ")} /></label>
        <button className="h-10 rounded bg-primary px-5 text-sm font-semibold text-primary-foreground" type="submit">Save website settings</button>
      </form>

      <form action={saveFooterSettings} className="space-y-5 rounded border bg-card p-5 sm:p-7">
        <h2 className="text-xl font-semibold">Footer and newsletter</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">Footer logo URL<input className={fieldClass} name="logoUrl" defaultValue={footer?.logoUrl ?? site.logoUrl} /></label>
          <label className="text-sm">Contact email<input className={fieldClass} name="email" type="email" defaultValue={footer?.email ?? site.contactEmail} /></label>
          <label className="text-sm">Phone<input className={fieldClass} name="phone" defaultValue={footer?.phone ?? site.contactPhone} /></label>
          <label className="text-sm">Address<input className={fieldClass} name="address" defaultValue={footer?.address ?? site.contactAddress} /></label>
        </div>
        <label className="block text-sm">Footer description (English)<textarea className={textClass} name="description" rows={2} defaultValue={footer?.description ?? site.description} /></label>
        <label className="block text-sm">Footer description (Bengali)<textarea className={textClass} name="descriptionBn" rows={2} defaultValue={footer?.descriptionBn ?? site.descriptionBn} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          {footerSocials.map((social) => (
            <label className="text-sm capitalize" key={`footer-${social}`}>{social}<input className={fieldClass} name={social} type="url" defaultValue={footerLinks[social] ?? links[social] ?? ""} /></label>
          ))}
          <label className="text-sm">Copyright (English)<input className={fieldClass} name="copyrightText" defaultValue={footer?.copyrightText ?? ""} /></label>
          <label className="text-sm">Copyright (Bengali)<input className={fieldClass} name="copyrightTextBn" defaultValue={footer?.copyrightTextBn ?? ""} /></label>
          <label className="text-sm">Developer credit (English)<input className={fieldClass} name="developerCredit" defaultValue={footer?.developerCredit ?? ""} /></label>
          <label className="text-sm">Developer credit (Bengali)<input className={fieldClass} name="developerCreditBn" defaultValue={footer?.developerCreditBn ?? ""} /></label>
        </div>
        <h3 className="border-t pt-5 text-lg font-semibold">Footer callout</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">Heading (English)<input className={fieldClass} name="calloutTitle" defaultValue={footer?.calloutTitle ?? ""} maxLength={180} /></label>
          <label className="text-sm">Heading (Bengali)<input className={fieldClass} name="calloutTitleBn" defaultValue={footer?.calloutTitleBn ?? ""} maxLength={200} /></label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">Description (English)<textarea className={textClass} name="calloutDescription" rows={3} defaultValue={footer?.calloutDescription ?? ""} maxLength={500} /></label>
          <label className="text-sm">Description (Bengali)<textarea className={textClass} name="calloutDescriptionBn" rows={3} defaultValue={footer?.calloutDescriptionBn ?? ""} maxLength={600} /></label>
        </div>
        <label className="block text-sm">Important pages (JSON array of {`{ label, labelBn, href }`})<textarea className={`${textClass} font-mono`} name="importantPages" rows={4} defaultValue={JSON.stringify(footer?.importantPages ?? [], null, 2)} /></label>
        <label className="block text-sm">Footer columns (JSON array of {`{ title, titleBn, links: [{ label, labelBn, href }] }`})<textarea className={`${textClass} font-mono`} name="columns" rows={8} defaultValue={JSON.stringify(footer?.columns ?? [], null, 2)} /></label>
        <label className="flex items-center gap-2 text-sm"><input name="newsletterEnabled" type="checkbox" defaultChecked={footer?.newsletterEnabled ?? false} />Show newsletter sign-up section</label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">Newsletter title<input className={fieldClass} name="newsletterTitle" defaultValue={footer?.newsletterTitle ?? ""} /></label>
          <label className="text-sm">Newsletter description<input className={fieldClass} name="newsletterDescription" defaultValue={footer?.newsletterDescription ?? ""} /></label>
        </div>
        <p className="text-xs text-muted-foreground">Category links are generated from active categories; the footer ad slot is managed at /admin/advertising.</p>
        <button className="h-10 rounded bg-primary px-5 text-sm font-semibold text-primary-foreground" type="submit">Save footer settings</button>
      </form>

      <form action={savePrimaryMenu} className="space-y-5 rounded border bg-card p-5 sm:p-7">
        <h2 className="text-xl font-semibold">Header and nested menu</h2>
        <label className="block text-sm">Menu title<input className={fieldClass} name="title" defaultValue={menu?.title ?? "Primary navigation"} /></label>
        <label className="flex items-center gap-2 text-sm"><input name="isActive" type="checkbox" defaultChecked={menu?.isActive ?? true} />Enable custom primary menu</label>
        <label className="block text-sm">Menu items (nested JSON; each item supports children, visibility, sorting, and external links)
          <textarea className={`${textClass} font-mono`} name="items" rows={12} defaultValue={JSON.stringify(primaryItems, null, 2)} />
        </label>
        <button className="h-10 rounded bg-primary px-5 text-sm font-semibold text-primary-foreground" type="submit">Save primary menu</button>
      </form>

      <form action={sendPublicAnnouncement} className="space-y-4 rounded border bg-card p-5 sm:p-7">
        <h2 className="text-xl font-semibold">Push announcement</h2>
        <p className="text-sm text-muted-foreground">Send an optional Web Push notice to devices subscribed to important announcements. VAPID credentials must be configured.</p>
        <label className="block text-sm">Title<input className={fieldClass} name="title" required maxLength={120} /></label>
        <label className="block text-sm">Message<input className={fieldClass} name="body" required maxLength={240} /></label>
        <label className="block text-sm">Internal path<input className={fieldClass} name="href" defaultValue="/" placeholder="/news/story-slug" /></label>
        <button className="h-10 rounded bg-primary px-5 text-sm font-semibold text-primary-foreground" type="submit">Send announcement</button>
      </form>
    </section>
  );
}
