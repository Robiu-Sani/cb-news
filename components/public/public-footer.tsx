import Image from "next/image";
import Link from "next/link";
import {
  AtSign,
  BriefcaseBusiness,
  Camera,
  Link as LinkIcon,
  Music2,
  Play,
  UsersRound,
} from "lucide-react";
import { AdvertisementSlot } from "@/components/public/advertisement-slot";
import type { PublicWebsiteSettings } from "@/lib/cms/settings";
import type { FooterSettingsFields } from "@/models/footer-settings";
import { PushNotificationSettings } from "@/components/public/push-notification-settings";
import { PwaInstallButton } from "@/components/public/pwa-runtime";
import { APP_LOGO } from "@/lib/branding";

type FooterView = Pick<
  FooterSettingsFields,
  | "logoUrl"
  | "description"
  | "descriptionBn"
  | "address"
  | "phone"
  | "email"
  | "socialLinks"
  | "copyrightText"
  | "copyrightTextBn"
  | "developerCredit"
  | "developerCreditBn"
  | "importantPages"
  | "columns"
  | "newsletterEnabled"
  | "newsletterTitle"
  | "newsletterDescription"
  | "calloutTitle"
  | "calloutTitleBn"
  | "calloutDescription"
  | "calloutDescriptionBn"
>;

export function PublicFooter({
  settings,
  footer,
  categories,
}: {
  settings: PublicWebsiteSettings;
  footer: FooterView | null;
  categories: Array<{ name: string; nameBn: string; slug: string; parentCategory?: unknown }>;
}) {
  const useBengali = settings.defaultLanguage === "bn";
  const columns = footer?.columns.length ? footer.columns : defaultColumns;
  const importantPages = footer?.importantPages.length
    ? footer.importantPages
    : [
        { label: "Privacy policy", labelBn: "গোপনীয়তা নীতি", href: "/privacy-policy" },
        { label: "Terms", labelBn: "শর্তাবলি", href: "/terms" },
        { label: "Editorial policy", labelBn: "সম্পাদকীয় নীতিমালা", href: "/editorial-policy" },
        { label: "Advertisement policy", labelBn: "বিজ্ঞাপন নীতিমালা", href: "/advertisement-policy" },
        { label: "Submission policy", labelBn: "সংবাদ পাঠানোর নীতিমালা", href: "/submission-policy" },
      ];
  const socialLinks = { ...settings.socialLinks, ...(footer?.socialLinks ?? {}) };
  const calloutTitle = useBengali
    ? footer?.calloutTitleBn || footer?.calloutTitle || "\u09a8\u09bf\u09b0\u09cd\u09ad\u09b0\u09af\u09cb\u0997\u09cd\u09af \u09b8\u0982\u09ac\u09be\u09a6\u09c7\u09b0 \u09b8\u09be\u09a5\u09c7 \u09a5\u09be\u0995\u09c1\u09a8"
    : footer?.calloutTitle || footer?.calloutTitleBn || "Stay connected to the stories that matter";
  const calloutDescription = useBengali
    ? footer?.calloutDescriptionBn || footer?.calloutDescription || "\u09b8\u09b0\u09cd\u09ac\u09b6\u09c7\u09b7 \u09aa\u09cd\u09b0\u09a4\u09bf\u09ac\u09c7\u09a6\u09a8 \u09aa\u09dc\u09c1\u09a8 \u098f\u09ac\u0982 \u09a8\u09bf\u099c\u09c7\u09b0 \u0996\u09ac\u09b0 \u09a8\u09bf\u0989\u099c\u09b0\u09c1\u09ae\u09c7 \u09aa\u09be\u09a0\u09be\u09a8"
    : footer?.calloutDescription || footer?.calloutDescriptionBn || "Read the latest reports and send your news to the newsroom.";
  const topCategories = categories
    .filter((item) => !item.parentCategory)
    .slice(0, 12);

  return (
    <footer className="mt-20 border-t bg-gradient-to-b from-card to-secondary/60">
      <div className="mx-auto max-w-[1360px] px-4 pt-8 sm:px-6">
        <AdvertisementSlot
          pathname="/__global-ad-slot"
          placement="footer"
        />
      </div>
      <div className="mx-auto max-w-[1360px] px-4 pb-14 sm:px-6 sm:pb-20">
        <section className="mb-12 overflow-hidden rounded-[2rem] bg-primary px-6 py-9 text-primary-foreground shadow-xl sm:px-10 sm:py-12">
          <p className="text-xs font-black uppercase tracking-[.2em] opacity-75">NEWSROOM</p>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-black leading-tight sm:text-4xl">
                {calloutTitle}
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 opacity-80">
                {calloutDescription}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link className="rounded-full bg-background px-5 py-3 text-sm font-bold text-foreground transition hover:opacity-90" href="/latest">
                {useBengali ? "\u09b8\u09b0\u09cd\u09ac\u09b6\u09c7\u09b7 \u09b8\u0982\u09ac\u09be\u09a6" : "Latest news"}
              </Link>
              <Link className="rounded-full border border-primary-foreground/40 px-5 py-3 text-sm font-bold transition hover:bg-primary-foreground/10" href="/submit-news">
                {useBengali ? "\u09b8\u0982\u09ac\u09be\u09a6 \u09aa\u09be\u09a0\u09be\u09a8" : "Submit a story"}
              </Link>
            </div>
          </div>
        </section>
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr]">
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <Image
                src={APP_LOGO || footer?.logoUrl || settings.logoUrl || "/logo.png"}
                alt=""
                width={48}
                height={48}
                className="size-12 rounded object-cover ring-1 ring-border"
              />
              <div className="min-w-0">
                <p className="truncate font-serif text-lg font-bold">
                  {useBengali ? settings.siteNameBn : settings.siteName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {useBengali ? settings.taglineBn || settings.tagline : settings.tagline || settings.taglineBn}
                </p>
              </div>
            </div>
            <p className="text-sm leading-6 text-muted-foreground">
              {useBengali
                ? footer?.descriptionBn || settings.descriptionBn
                : footer?.description || settings.description}
            </p>
            {footer?.address || settings.contactAddress ? <p className="text-xs text-muted-foreground">{footer?.address || settings.contactAddress}</p> : null}
            {footer?.phone || settings.contactPhone ? <p className="text-xs text-muted-foreground">{footer?.phone || settings.contactPhone}</p> : null}
            {footer?.email || settings.contactEmail ? <a className="text-xs text-primary underline" href={`mailto:${footer?.email || settings.contactEmail}`}>{footer?.email || settings.contactEmail}</a> : null}
            {Object.entries(socialLinks ?? {}).some((entry) => typeof entry[1] === "string" && Boolean(entry[1])) ? (
              <div>
                <p className="mb-2 text-xs font-semibold">
                  {useBengali ? "সামাজিক মাধ্যমে" : "Follow us"}
                </p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(socialLinks ?? {})
                    .filter((entry): entry is [string, string] => typeof entry[1] === "string" && Boolean(entry[1]))
                    .map(([name, href]) => (
                      <a
                        aria-label={name}
                        className="grid size-10 place-items-center rounded border bg-background text-muted-foreground shadow-sm transition hover:-translate-y-0.5 hover:border-primary hover:bg-primary hover:text-primary-foreground"
                        href={href}
                        key={name}
                        rel="noopener noreferrer"
                        target="_blank"
                        title={name}
                      >
                        <SocialIcon name={name} />
                      </a>
                    ))}
                </div>
              </div>
            ) : null}
            <PwaInstallButton language={useBengali ? "bn" : "en"} />
            <PushNotificationSettings publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />
          </div>
          {columns.map((column) => (
            <div key={`${column.title}-${column.titleBn}`}>
              <p className="font-bold">{useBengali ? column.titleBn || column.title : column.title}</p>
              <div className="mt-4 flex flex-col gap-3 text-sm text-muted-foreground">
                {column.links.map((item) => <FooterLink href={item.href} label={useBengali ? item.labelBn || item.label : item.label} key={`${item.href}-${item.label}`} />)}
              </div>
            </div>
          ))}
          <div>
            <p className="font-bold">{useBengali ? "গুরুত্বপূর্ণ পৃষ্ঠা" : "Useful information"}</p>
            <div className="mt-4 flex flex-col gap-3 text-sm text-muted-foreground">
              {importantPages.map((item) => <FooterLink href={item.href} label={useBengali ? item.labelBn || item.label : item.label} key={`${item.href}-${item.label}`} />)}
            </div>
            {footer?.newsletterEnabled ? (
              <section className="mt-6 border-t pt-4">
                <h2 className="font-bold">{footer.newsletterTitle || (useBengali ? "নিউজলেটার" : "Newsletter")}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{footer.newsletterDescription}</p>
              </section>
            ) : null}
          </div>
        </div>
        {topCategories.length ? (
          <section className="mt-12 border-t pt-8">
            <h2 className="text-sm font-bold">
              {useBengali ? "জনপ্রিয় বিভাগ" : "Explore categories"}
            </h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {topCategories.map((category) => (
                <Link
                  className="rounded border bg-background px-3 py-1.5 text-xs text-muted-foreground transition hover:border-primary hover:text-primary"
                  href={`/category/${category.slug}`}
                  key={category.slug}
                >
                  {useBengali ? category.nameBn : category.name}
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </div>
      <div className="border-t bg-secondary/50 px-4 py-6 text-center text-xs text-muted-foreground">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <span>
            {useBengali
              ? footer?.copyrightTextBn || `© ${new Date().getFullYear()} ${settings.siteNameBn}`
              : footer?.copyrightText || `© ${new Date().getFullYear()} ${settings.siteName}`}
          </span>
          {footer?.developerCreditBn || footer?.developerCredit ? (
            <span>{useBengali ? footer.developerCreditBn || footer.developerCredit : footer.developerCredit || footer.developerCreditBn}</span>
          ) : null}
        </div>
      </div>
    </footer>
  );
}

const defaultColumns = [
  {
    title: "Discover",
    titleBn: "খুঁজে দেখুন",
    links: [
      { label: "Latest news", labelBn: "সর্বশেষ সংবাদ", href: "/latest" },
      { label: "Trending", labelBn: "জনপ্রিয়", href: "/trending" },
      { label: "Industry", labelBn: "শিল্প", href: "/industry" },
      { label: "Sports", labelBn: "খেলা", href: "/sports" },
      { label: "Markets", labelBn: "বাজার", href: "/markets" },
      { label: "Videos", labelBn: "ভিডিও", href: "/videos" },
      { label: "Finance news", labelBn: "\u0985\u09b0\u09cd\u09a5\u09a8\u09c0\u09a4\u09bf", href: "/finance" },
      { label: "External news", labelBn: "\u09ac\u09bf\u09b6\u09cd\u09ac \u09b8\u0982\u09ac\u09be\u09a6", href: "/external-news" },
    ],
  },
  {
    title: "Get involved",
    titleBn: "যুক্ত থাকুন",
    links: [
      { label: "Submit news", labelBn: "সংবাদ পাঠান", href: "/submit-news" },
      { label: "About us", labelBn: "আমাদের সম্পর্কে", href: "/about" },
      { label: "Contact", labelBn: "যোগাযোগ", href: "/contact" },
      { label: "Editorial policy", labelBn: "সম্পাদকীয় নীতিমালা", href: "/editorial-policy" },
      { label: "Advertise", labelBn: "বিজ্ঞাপন", href: "/advertisement-policy" },
    ],
  },
];

function SocialIcon({ name }: { name: string }) {
  const normalized = name.toLowerCase();
  if (normalized === "facebook") return <UsersRound aria-hidden="true" size={18} />;
  if (normalized === "youtube") return <Play aria-hidden="true" size={18} />;
  if (normalized === "instagram") return <Camera aria-hidden="true" size={18} />;
  if (normalized === "linkedin") return <BriefcaseBusiness aria-hidden="true" size={18} />;
  if (normalized === "x" || normalized === "twitter") return <AtSign aria-hidden="true" size={18} />;
  if (normalized === "tiktok") return <Music2 aria-hidden="true" size={18} />;
  const marks: Record<string, string> = {
    whatsapp: "WA",
    telegram: "TG",
    pinterest: "P",
    snapchat: "SC",
    threads: "@",
    reddit: "R",
    discord: "DC",
    twitch: "TW",
    github: "GH",
    bluesky: "BS",
    mastodon: "M",
    medium: "M",
  };
  if (marks[normalized]) {
    return <span aria-hidden="true" className="text-xs font-black leading-none">{marks[normalized]}</span>;
  }
  return <LinkIcon aria-hidden="true" size={18} />;
}

function FooterLink({ href, label }: { href: string; label: string }) {
  return /^https?:\/\//i.test(href) ? (
    <a href={href} target="_blank" rel="noopener noreferrer">{label}</a>
  ) : (
    <Link href={href}>{label}</Link>
  );
}
