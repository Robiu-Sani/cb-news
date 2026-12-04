import { PublicFooter } from "@/components/public/public-footer";
import { PublicHeader } from "@/components/public/public-header";
import { SitewideAdvertisement } from "@/components/public/sitewide-advertisement";
import { EntryAdvertisementDialog } from "@/components/public/entry-advertisement-dialog";
import { listVisibleCategories } from "@/repositories/categories";
import { listNewsFlags } from "@/repositories/news";
import { connection } from "next/server";
import {
  fallbackWebsiteSettings,
  getPublicFooterSettings,
  getPublicPrimaryMenu,
  getPublicWebsiteSettings,
} from "@/lib/cms/settings";

export const instant = false;

export default async function PublicLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await connection();
  let categories: Awaited<ReturnType<typeof listVisibleCategories>> = [];
  let breaking: Awaited<ReturnType<typeof listNewsFlags>> = [];
  let settings = fallbackWebsiteSettings;
  let footer = null as Awaited<ReturnType<typeof getPublicFooterSettings>>;
  let menu = null as Awaited<ReturnType<typeof getPublicPrimaryMenu>>;
  try {
    [categories, breaking, settings, footer, menu] = await Promise.all([
      listVisibleCategories(),
      listNewsFlags({ isBreaking: true, limit: 5 }),
      getPublicWebsiteSettings(),
      getPublicFooterSettings(),
      getPublicPrimaryMenu(),
    ]);
  } catch (error) {
    console.error("[public] Unable to load public site navigation", error);
  }

  return (
    <>
      <PublicHeader
        categories={categories.map((category) => ({
          name: category.name,
          nameBn: category.nameBn,
          slug: category.slug,
          parentCategory: category.parentCategory?.toString() ?? null,
        }))}
        breaking={breaking.map((item) => ({
          titleBn: item.titleBn,
          title: item.title,
          slug: item.slug,
        }))}
        settings={settings}
        menu={menu}
      />
      <SitewideAdvertisement />
      <EntryAdvertisementDialog />
      <div className="mx-auto w-full max-w-[1440px]">{children}</div>
      <PublicFooter
        categories={categories.map((category) => ({
          name: category.name,
          nameBn: category.nameBn,
          slug: category.slug,
          parentCategory: category.parentCategory?.toString() ?? null,
        }))}
        settings={settings}
        footer={footer}
      />
    </>
  );
}
