export const advertisementTypes = [
  "banner",
  "homepage",
  "header",
  "sidebar",
  "category",
  "in-content",
  "news-detail",
  "footer",
  "sponsored-content",
  "house",
] as const;

export type AdvertisementType = (typeof advertisementTypes)[number];

export const defaultAdvertisementPlacements = [
  {
    slotId: "header-top",
    displayName: "Header top",
    recommendedWidth: 970,
    recommendedHeight: 90,
    allowedTypes: ["banner", "header", "house"],
    maxActiveAds: 1,
  },
  {
    slotId: "sitewide-banner-carousel",
    displayName: "All public pages banner carousel",
    recommendedWidth: 1180,
    recommendedHeight: 100,
    allowedTypes: ["banner", "homepage", "house"],
    maxActiveAds: 8,
  },
  {
    slotId: "homepage-banner-carousel",
    displayName: "Homepage feature carousel",
    recommendedWidth: 1180,
    recommendedHeight: 200,
    allowedTypes: ["banner", "homepage", "house"],
    maxActiveAds: 8,
  },
  {
    slotId: "before-gold-dollar-carousel",
    displayName: "Before gold and dollar section",
    recommendedWidth: 1180,
    recommendedHeight: 180,
    allowedTypes: ["banner", "homepage", "house"],
    maxActiveAds: 8,
  },
  {
    slotId: "entry-dialog",
    displayName: "Entry image dialog",
    recommendedWidth: 760,
    recommendedHeight: 480,
    allowedTypes: ["banner", "homepage", "house"],
    maxActiveAds: 1,
  },
  {
    slotId: "external-news-banner-carousel",
    displayName: "External news banner carousel",
    recommendedWidth: 500,
    recommendedHeight: 100,
    allowedTypes: ["banner", "homepage", "house"],
    maxActiveAds: 8,
  },
  {
    slotId: "homepage-hero-sidebar",
    displayName: "Homepage hero sidebar",
    recommendedWidth: 300,
    recommendedHeight: 250,
    allowedTypes: ["homepage", "sidebar", "banner", "house"],
    maxActiveAds: 1,
  },
  {
    slotId: "after-lead-news",
    displayName: "After lead news",
    recommendedWidth: 970,
    recommendedHeight: 90,
    allowedTypes: ["banner", "homepage", "house"],
    maxActiveAds: 1,
  },
  {
    slotId: "between-home-sections",
    displayName: "Between homepage sections",
    recommendedWidth: 970,
    recommendedHeight: 250,
    allowedTypes: ["banner", "homepage", "sponsored-content", "house"],
    maxActiveAds: 1,
  },
  {
    slotId: "category-top",
    displayName: "Category top",
    recommendedWidth: 970,
    recommendedHeight: 90,
    allowedTypes: ["banner", "category", "house"],
    maxActiveAds: 1,
  },
  {
    slotId: "category-sidebar",
    displayName: "Category sidebar",
    recommendedWidth: 300,
    recommendedHeight: 600,
    allowedTypes: ["sidebar", "category", "banner", "house"],
    maxActiveAds: 1,
  },
  {
    slotId: "news-detail-top",
    displayName: "News detail top",
    recommendedWidth: 970,
    recommendedHeight: 90,
    allowedTypes: ["banner", "news-detail", "house"],
    maxActiveAds: 1,
  },
  {
    slotId: "news-content-middle",
    displayName: "News content middle",
    recommendedWidth: 728,
    recommendedHeight: 90,
    allowedTypes: ["in-content", "sponsored-content", "banner", "house"],
    maxActiveAds: 1,
  },
  {
    slotId: "news-detail-bottom",
    displayName: "News detail bottom",
    recommendedWidth: 970,
    recommendedHeight: 250,
    allowedTypes: ["news-detail", "sponsored-content", "banner", "house"],
    maxActiveAds: 1,
  },
  {
    slotId: "footer",
    displayName: "Footer",
    recommendedWidth: 970,
    recommendedHeight: 90,
    allowedTypes: ["footer", "banner", "house"],
    maxActiveAds: 1,
  },
] satisfies Array<{
  slotId: string;
  displayName: string;
  recommendedWidth: number;
  recommendedHeight: number;
  allowedTypes: readonly AdvertisementType[];
  maxActiveAds: number;
}>;

export function calculateAdvertisementCtr(clicks: number, impressions: number) {
  return impressions > 0 ? (clicks / impressions) * 100 : 0;
}

export function campaignMatchesTarget(
  campaign: {
    targetPage: string;
    targetPath?: string;
    targetCategory?: string;
  },
  pathname: string,
  categoryId?: string,
): boolean {
  if (campaign.targetPage === "custom") {
    return Boolean(
      campaign.targetPath &&
        (pathname === campaign.targetPath ||
          pathname.startsWith(`${campaign.targetPath}/`)),
    );
  }
  if (campaign.targetPage === "home") return pathname === "/";
  if (campaign.targetPage === "category") {
    return (
      pathname.startsWith("/category/") &&
      (!campaign.targetCategory || campaign.targetCategory === categoryId)
    );
  }
  if (campaign.targetPage === "news-detail") {
    return pathname.startsWith("/news/");
  }
  return campaign.targetPage === "all";
}
