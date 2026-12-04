import "server-only";

import { Types } from "mongoose";

import {
  campaignMatchesTarget,
  defaultAdvertisementPlacements,
} from "@/lib/advertisements/constants";
import { getServerEnv } from "@/lib/env";
import { connectToDatabase } from "@/lib/mongodb";
import { Advertisement } from "@/models/advertisement";
import { AdvertisementCampaign } from "@/models/advertisement-campaign";
import { AdvertisementEvent } from "@/models/advertisement-event";
import { AdvertisementPlacement } from "@/models/advertisement-placement";
import { Advertiser } from "@/models/advertiser";
import { WebsiteSettings } from "@/models/website-settings";
import {
  createAdvertisementEventKey,
  createAdvertisementTrackingToken,
  type AdvertisementTrackingPayload,
} from "@/lib/advertisements/tracking";

const trackingTokenLifetimeMs = 30 * 60 * 1000;

export interface AdvertisementSlotConfig {
  slotId: string;
  displayName: string;
  recommendedWidth: number;
  recommendedHeight: number;
  allowedTypes: string[];
  maxActiveAds: number;
  isActive: boolean;
}

export interface PublicAdvertisement {
  id: string;
  campaignId: string;
  title: string;
  description?: string;
  imageUrl?: string;
  altText?: string;
  type: string;
  isHouse: boolean;
  advertiserName?: string;
  impressionToken: string;
  clickUrl: string;
}

export interface LegacyPublicAdvertisement {
  _id: string;
  title: string;
  imageUrl?: string;
  targetUrl: string;
  placement: string;
  impressions: number;
  clicks: number;
}

export async function listAdvertisementPlacements(): Promise<
  AdvertisementSlotConfig[]
> {
  await connectToDatabase();
  const saved = await AdvertisementPlacement.find()
    .lean()
    .exec();
  const savedById = new Map(saved.map((slot) => [slot.slotId, slot]));
  const defaults: AdvertisementSlotConfig[] =
    defaultAdvertisementPlacements.map((slot) => ({
      ...slot,
      allowedTypes: [...slot.allowedTypes],
      isActive: true,
    }));
  const knownIds = new Set(defaults.map((slot) => slot.slotId));
  const merged = defaults.map((slot) => ({
    ...slot,
    ...(savedById.get(slot.slotId) ?? {}),
  }));
  for (const slot of saved) {
    if (!knownIds.has(slot.slotId)) merged.push(slot);
  }
  return merged;
}

export async function getAdvertisementPlacement(
  slotId: string,
): Promise<AdvertisementSlotConfig | null> {
  await connectToDatabase();
  const saved = await AdvertisementPlacement.findOne({ slotId })
    .lean()
    .exec();
  if (saved) return saved;
  const fallback = defaultAdvertisementPlacements.find(
    (slot) => slot.slotId === slotId,
  );
  return fallback ? { ...fallback, allowedTypes: [...fallback.allowedTypes], isActive: true } : null;
}

async function loadCampaignAds({
  isHouse,
  placement,
  pathname,
  categoryId,
  allowedTypes,
  now,
}: {
  isHouse: boolean;
  placement: string;
  pathname: string;
  categoryId?: string;
  allowedTypes: string[];
  now: Date;
}) {
  const campaigns = await AdvertisementCampaign.find({
    isHouse,
    status: "active",
    deletedAt: null,
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
      { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
    ],
  })
    .sort({ priority: -1, createdAt: -1 })
    .lean()
    .exec();
  if (!campaigns.length) return [];

  const campaignsById = new Map(
    campaigns.map((campaign) => [campaign._id.toString(), campaign]),
  );
  const advertisers = isHouse
    ? []
    : await Advertiser.find({
        _id: { $in: campaigns.map((campaign) => campaign.advertiser).filter(Boolean) },
        status: "active",
        deletedAt: null,
      })
        .select("businessName")
        .lean()
        .exec();
  const advertisersById = new Map(
    advertisers.map((advertiser) => [advertiser._id.toString(), advertiser]),
  );
  const validCampaigns = campaigns.filter((campaign) => {
    if (
      !campaignMatchesTarget(
        {
          targetPage: campaign.targetPage,
          targetPath: campaign.targetPath,
          targetCategory: campaign.targetCategory?.toString(),
        },
        pathname,
        categoryId,
      )
    ) {
      return false;
    }
    return (
      isHouse ||
      Boolean(
        campaign.advertiser &&
          advertisersById.has(campaign.advertiser.toString()),
      )
    );
  });
  if (!validCampaigns.length) return [];

  const activeAds = await Advertisement.find({
    campaign: { $in: validCampaigns.map((campaign) => campaign._id) },
    placement,
    deletedAt: null,
    $and: [
      {
        $or: [
          { status: "active" },
          {
            status: "scheduled",
            startsAt: { $lte: now },
            endsAt: { $gte: now },
          },
        ],
      },
      { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
      { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
    ],
  })
    .sort({ createdAt: -1 })
    .lean()
    .exec();

  const validCampaignIds = new Set(
    validCampaigns.map((campaign) => campaign._id.toString()),
  );
  const matchingAds = activeAds.flatMap((ad) => {
    if (!allowedTypes.includes(ad.type)) return [];
    const campaign = campaignsById.get(ad.campaign?.toString() ?? "");
    if (
      !campaign ||
      !validCampaignIds.has(campaign._id.toString()) ||
      campaign.isHouse !== (ad.type === "house")
    ) {
      return [];
    }
    const advertiser = campaign.advertiser
      ? advertisersById.get(campaign.advertiser.toString())
      : undefined;
    return [{ ad, campaign, advertiser }];
  });
  return matchingAds.sort(
    (left, right) =>
      right.campaign.priority - left.campaign.priority ||
      (right.ad.createdAt?.getTime() ?? 0) -
        (left.ad.createdAt?.getTime() ?? 0),
  );
}

export async function getPublicAdvertisements({
  placement,
  pathname,
  categoryId,
}: {
  placement: string;
  pathname: string;
  categoryId?: string;
}): Promise<{
  slot: AdvertisementSlotConfig | null;
  items: PublicAdvertisement[];
}> {
  await connectToDatabase();
  const [slot, settings] = await Promise.all([
    getAdvertisementPlacement(placement),
    WebsiteSettings.findOne({ key: "global" })
      .select("advertisementsEnabled")
      .lean()
      .exec(),
  ]);
  if (!slot || !slot.isActive || settings?.advertisementsEnabled === false) {
    return { slot, items: [] };
  }

  const now = new Date();
  const query = {
    placement,
    pathname,
    categoryId:
      categoryId && Types.ObjectId.isValid(categoryId) ? categoryId : undefined,
    allowedTypes: slot.allowedTypes,
    now,
  };
  let matches = await loadCampaignAds({ ...query, isHouse: false });
  const isHouse = matches.length === 0;
  if (isHouse) matches = await loadCampaignAds({ ...query, isHouse: true });

  if (!matches.length) return { slot, items: [] };
  const secret = getServerEnv().ADVERTISEMENT_TRACKING_SECRET;
  const items = matches.slice(0, slot.maxActiveAds).map(({ ad, campaign, advertiser }) => {
    const payload: AdvertisementTrackingPayload = {
      advertisementId: ad._id.toString(),
      campaignId: campaign._id.toString(),
      placement,
      pathname,
      categoryId:
        categoryId && Types.ObjectId.isValid(categoryId)
          ? categoryId
          : undefined,
      expiresAt: Date.now() + trackingTokenLifetimeMs,
    };
    const token = secret ? createAdvertisementTrackingToken(payload, secret) : "";
    return {
      id: ad._id.toString(),
      campaignId: campaign._id.toString(),
      title: ad.title,
      description: ad.description,
      imageUrl: ad.imageUrl,
      altText: ad.altText,
      type: ad.type,
      isHouse: campaign.isHouse,
      advertiserName: advertiser?.businessName,
      impressionToken: token,
      clickUrl: secret
        ? `/api/public/advertisements/click?token=${encodeURIComponent(token)}`
        : ad.targetUrl,
    };
  });
  return { slot, items };
}

export async function getLegacyPublicAdvertisements(
  placement: string,
): Promise<LegacyPublicAdvertisement[]> {
  await connectToDatabase();
  const settings = await WebsiteSettings.findOne({ key: "global" })
    .select("advertisementsEnabled")
    .lean()
    .exec();
  if (settings?.advertisementsEnabled === false) return [];

  const now = new Date();
  const advertisements = await Advertisement.find({
    placement,
    status: "active",
    deletedAt: null,
    $or: [
      { startsAt: { $lte: now }, endsAt: { $gte: now } },
      { startsAt: null, endsAt: null },
    ],
  })
    .sort({ createdAt: -1 })
    .limit(10)
    .lean()
    .exec();
  if (!advertisements.length) return [];

  const advertiserIds = advertisements
    .map((advertisement) => advertisement.advertiser)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const activeAdvertisers = await Advertiser.find({
    _id: { $in: advertiserIds },
    status: "active",
    deletedAt: null,
  })
    .select("_id")
    .lean()
    .exec();
  const activeIds = new Set(
    activeAdvertisers.map((advertiser) => advertiser._id.toString()),
  );
  return advertisements.flatMap((advertisement) => {
    let destination: URL;
    try {
      destination = new URL(advertisement.targetUrl);
    } catch {
      return [];
    }
    if (
      !advertisement.advertiser ||
      !activeIds.has(advertisement.advertiser.toString()) ||
      !["http:", "https:"].includes(destination.protocol)
    ) {
      return [];
    }
    return [
      {
        _id: advertisement._id.toString(),
        title: advertisement.title,
        imageUrl: advertisement.imageUrl,
        targetUrl: destination.toString(),
        placement: advertisement.placement,
        impressions: advertisement.impressions,
        clicks: advertisement.clicks,
      },
    ];
  });
}

export async function validateTrackedAdvertisement(
  payload: AdvertisementTrackingPayload,
) {
  await connectToDatabase();
  const now = new Date();
  const [advertisement, campaign] = await Promise.all([
    Advertisement.findOne({
      _id: payload.advertisementId,
      campaign: payload.campaignId,
      placement: payload.placement,
      deletedAt: null,
      $and: [
        {
          $or: [
            { status: "active" },
            {
              status: "scheduled",
              startsAt: { $lte: now },
              endsAt: { $gte: now },
            },
          ],
        },
        { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
        { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
      ],
    })
      .lean()
      .exec(),
    AdvertisementCampaign.findOne({
      _id: payload.campaignId,
      status: "active",
      deletedAt: null,
      $and: [
        { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
        { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
      ],
    })
      .lean()
      .exec(),
  ]);
  if (
    !advertisement ||
    !campaign ||
    campaign.isHouse !== (advertisement.type === "house") ||
    !campaignMatchesTarget(
      {
        targetPage: campaign.targetPage,
        targetPath: campaign.targetPath,
        targetCategory: campaign.targetCategory?.toString(),
      },
      payload.pathname,
      payload.categoryId,
    )
  ) {
    return null;
  }
  const [settings, placement] = await Promise.all([
    WebsiteSettings.findOne({ key: "global" })
      .select("advertisementsEnabled")
      .lean()
      .exec(),
    getAdvertisementPlacement(payload.placement),
  ]);
  if (
    settings?.advertisementsEnabled === false ||
    !placement?.isActive ||
    !placement.allowedTypes.includes(advertisement.type)
  ) {
    return null;
  }
  if (campaign.advertiser) {
    const advertiser = await Advertiser.findOne({
      _id: campaign.advertiser,
      status: "active",
      deletedAt: null,
    })
      .select("_id")
      .lean()
      .exec();
    if (!advertiser) return null;
  }
  let targetUrl: URL;
  try {
    targetUrl = new URL(advertisement.targetUrl);
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(targetUrl.protocol)) return null;
  return { advertisement, campaign, targetUrl };
}

export async function recordAdvertisementEvent(
  payload: AdvertisementTrackingPayload,
  type: "impression" | "click",
  visitorHash: string,
  secret: string,
): Promise<boolean> {
  const eventKey = createAdvertisementEventKey(
    secret,
    payload,
    type,
    visitorHash,
  );
  try {
    const result = await AdvertisementEvent.updateOne(
      { eventKey },
      {
        $setOnInsert: {
          eventKey,
          campaign: payload.campaignId,
          advertisement: payload.advertisementId,
          placement: payload.placement,
          type,
          occurredAt: new Date(),
        },
      },
      { upsert: true, runValidators: true },
    ).exec();
    return result.upsertedCount === 1;
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return false;
    }
    throw error;
  }
}
