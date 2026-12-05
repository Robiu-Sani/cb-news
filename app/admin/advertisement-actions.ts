"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";

import { requirePermission } from "@/lib/auth";
import { advertisementTypes } from "@/lib/advertisements/constants";
import { getAdvertisementPlacement } from "@/lib/advertisements/service";
import { connectToDatabase } from "@/lib/mongodb";
import { ActivityLog } from "@/models/activity-log";
import { Advertisement } from "@/models/advertisement";
import { AdvertisementCampaign } from "@/models/advertisement-campaign";
import { AdvertisementPlacement } from "@/models/advertisement-placement";
import { Advertiser } from "@/models/advertiser";
import { Category } from "@/models/category";
import { WebsiteSettings } from "@/models/website-settings";

const objectIdSchema = z.string().refine(Types.ObjectId.isValid);
const optionalText = (max: number) =>
  z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    z.string().trim().max(max).optional(),
  );
const optionalDate = z.preprocess(
  (value) => {
    if (value === "" || value === null) return undefined;
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return new Date(`${value}T00:00:00+06:00`);
    }
    return value;
  },
  z.coerce.date().optional(),
);
const dhakaDateTime = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Enter a valid end time.");
function endOfDate(value?: Date): Date | undefined {
  if (!value) return undefined;
  return new Date(value.getTime() + 24 * 60 * 60 * 1000 - 1);
}
const optionalHttpUrl = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z
    .string()
    .url()
    .refine((value) => {
      const url = new URL(value);
      return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
    })
    .optional(),
);
const optionalHttpsUrl = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z
    .string()
    .url()
    .refine((value) => new URL(value).protocol === "https:")
    .optional(),
);

async function prepareAdminAction() {
  const { dbUser } = await requirePermission("advertisement.manage");
  await connectToDatabase();
  return dbUser;
}

async function recordAdminAction(
  dbUserId: Types.ObjectId,
  action: string,
  entityType: string,
  entityId: Types.ObjectId,
  summary: string,
) {
  await ActivityLog.create({
    actor: dbUserId,
    action,
    entityType,
    entityId,
    summary,
  });
}

function refreshAdvertisingPages() {
  revalidatePath("/admin/advertising");
  revalidatePath("/admin");
}

export async function saveAdvertiser(formData: FormData) {
  const dbUser = await prepareAdminAction();
  const input = z
    .object({
      id: z.preprocess((value) => (value === "" ? undefined : value), objectIdSchema.optional()),
      businessName: z.string().trim().min(2).max(160),
      contactName: z.string().trim().min(2).max(120),
      email: z.email().max(254).trim().toLowerCase(),
      phone: optionalText(40),
      website: optionalHttpUrl,
      logoUrl: optionalHttpsUrl,
      status: z.enum(["pending", "active", "inactive"]),
      notes: optionalText(2000),
    })
    .parse({
      id: formData.get("id"),
      businessName: formData.get("businessName"),
      contactName: formData.get("contactName"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      website: formData.get("website"),
      logoUrl: formData.get("logoUrl"),
      status: formData.get("status"),
      notes: formData.get("notes"),
    });

  const { id, ...advertiserFields } = input;
  const advertiser = id
    ? await Advertiser.findOne({ _id: id, deletedAt: null }).exec()
    : new Advertiser({ createdBy: dbUser._id });
  if (!advertiser) throw new Error("Advertiser not found.");
  Object.assign(advertiser, advertiserFields, { deletedAt: undefined });
  await advertiser.save();
  await recordAdminAction(
    dbUser._id,
    id ? "advertiser.update" : "advertiser.create",
    "Advertiser",
    advertiser._id,
    `${id ? "Updated" : "Created"} advertiser "${advertiser.businessName}".`,
  );
  refreshAdvertisingPages();
}

export async function safelyDeleteAdvertiser(formData: FormData) {
  const dbUser = await prepareAdminAction();
  const id = objectIdSchema.parse(formData.get("id"));
  const advertiser = await Advertiser.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: { status: "inactive", deletedAt: new Date() } },
    { returnDocument: "after" },
  ).exec();
  if (!advertiser) throw new Error("Advertiser not found.");
  await recordAdminAction(
    dbUser._id,
    "advertiser.archive",
    "Advertiser",
    advertiser._id,
    `Archived advertiser "${advertiser.businessName}"; campaign and analytics history was preserved.`,
  );
  refreshAdvertisingPages();
}

export async function saveAdvertisementCampaign(formData: FormData) {
  const dbUser = await prepareAdminAction();
  const input = z
    .object({
      id: z.preprocess((value) => (value === "" ? undefined : value), objectIdSchema.optional()),
      advertiserId: z.preprocess((value) => (value === "" ? undefined : value), objectIdSchema.optional()),
      name: z.string().trim().min(2).max(160),
      description: optionalText(1000),
      status: z.enum(["draft", "active", "paused"]),
      startsAt: optionalDate,
      endsAt: optionalDate,
      priority: z.coerce.number().int().min(0).max(1000),
      targetPage: z.enum(["all", "home", "category", "news-detail", "custom"]),
      targetPath: optionalText(300),
      targetCategory: z.preprocess((value) => (value === "" ? undefined : value), objectIdSchema.optional()),
    })
    .parse({
      id: formData.get("id"),
      advertiserId: formData.get("isHouse") === "on" ? "" : formData.get("advertiserId"),
      name: formData.get("name"),
      description: formData.get("description"),
      status: formData.get("status"),
      startsAt: formData.get("startsAt"),
      endsAt: formData.get("endsAt"),
      priority: formData.get("priority"),
      targetPage: formData.get("targetPage"),
      targetPath: formData.get("targetPath"),
      targetCategory: formData.get("targetCategory"),
    });
  const isHouse = formData.get("isHouse") === "on";
  if (!isHouse && !input.advertiserId) {
    throw new Error("Choose an advertiser for a customer campaign.");
  }
  const campaignEndDate = endOfDate(input.endsAt);
  if (input.startsAt && campaignEndDate && campaignEndDate <= input.startsAt) {
    throw new Error("Campaign end date must be after its start date.");
  }
  if (input.targetPage === "custom" && !input.targetPath?.startsWith("/")) {
    throw new Error("Custom target paths must begin with a single slash.");
  }
  if (input.targetPath?.startsWith("//")) {
    throw new Error("Custom target paths cannot be protocol-relative.");
  }
  if (input.targetCategory && input.targetPage !== "category") {
    throw new Error("Choose the category target page before selecting a category.");
  }
  if (input.targetPage === "category" && input.targetCategory) {
    const categoryExists = await Category.exists({
      _id: input.targetCategory,
      isActive: true,
      isVisible: true,
      deletedAt: null,
    });
    if (!categoryExists) throw new Error("Target category was not found.");
  }
  if (input.advertiserId) {
    const advertiserIsActive = await Advertiser.exists({
      _id: input.advertiserId,
      status: "active",
      deletedAt: null,
    });
    if (!advertiserIsActive) {
      throw new Error("Customer campaigns require an active advertiser.");
    }
  }

  const campaign = input.id
    ? await AdvertisementCampaign.findOne({ _id: input.id, deletedAt: null }).exec()
    : new AdvertisementCampaign({ createdBy: dbUser._id });
  if (!campaign) throw new Error("Campaign not found.");
  Object.assign(campaign, {
    name: input.name,
    description: input.description,
    status: input.status,
    startsAt: input.startsAt,
    endsAt: campaignEndDate,
    priority: input.priority,
    targetPage: input.targetPage,
    targetPath: input.targetPath,
    advertiser: input.advertiserId ? new Types.ObjectId(input.advertiserId) : undefined,
    isHouse,
    targetCategory: input.targetCategory
      ? new Types.ObjectId(input.targetCategory)
      : undefined,
  });
  await campaign.save();
  await recordAdminAction(
    dbUser._id,
    input.id ? "advertisement.campaign.update" : "advertisement.campaign.create",
    "AdvertisementCampaign",
    campaign._id,
    `${input.id ? "Updated" : "Created"} ${isHouse ? "house" : "customer"} campaign "${campaign.name}".`,
  );
  refreshAdvertisingPages();
}

export async function saveAdvertisementPlacement(formData: FormData) {
  const dbUser = await prepareAdminAction();
  const input = z
    .object({
      slotId: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80),
      displayName: z.string().trim().min(2).max(120),
      recommendedWidth: z.coerce.number().int().min(1).max(4096),
      recommendedHeight: z.coerce.number().int().min(1).max(4096),
      allowedTypes: z.array(z.enum(advertisementTypes)).min(1),
      maxActiveAds: z.coerce.number().int().min(1).max(10),
      isActive: z.boolean(),
    })
    .parse({
      slotId: formData.get("slotId"),
      displayName: formData.get("displayName"),
      recommendedWidth: formData.get("recommendedWidth"),
      recommendedHeight: formData.get("recommendedHeight"),
      allowedTypes: formData.getAll("allowedTypes"),
      maxActiveAds: formData.get("maxActiveAds"),
      isActive: formData.get("isActive") === "on",
    });
  const slot = await AdvertisementPlacement.findOneAndUpdate(
    { slotId: input.slotId },
    { $set: input },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  ).exec();
  await recordAdminAction(
    dbUser._id,
    "advertisement.placement.update",
    "AdvertisementPlacement",
    slot._id,
    `Updated advertisement placement "${slot.slotId}".`,
  );
  refreshAdvertisingPages();
}

export async function saveAdvertisement(formData: FormData) {
  const dbUser = await prepareAdminAction();
  const input = z
    .object({
      id: z.preprocess((value) => (value === "" ? undefined : value), objectIdSchema.optional()),
      campaignId: z.preprocess((value) => value === "" || value === null ? undefined : value, objectIdSchema.optional()),
      title: z.string().trim().min(2).max(160),
      altText: optionalText(180),
      imageUrl: z.string().url().refine((value) => new URL(value).protocol === "https:"),
      targetUrl: z
        .string()
        .trim()
        .url()
        .refine((value) => {
          const url = new URL(value);
          return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
        }),
      placement: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80),
      endsAt: dhakaDateTime,
      status: z.enum(["active", "paused"]),
    })
    .parse({
      id: formData.get("id"),
      campaignId: formData.get("campaignId"),
      title: formData.get("title"),
      altText: formData.get("altText"),
      imageUrl: formData.get("imageUrl"),
      targetUrl: formData.get("targetUrl"),
      placement: formData.get("placement"),
      endsAt: formData.get("endsAt"),
      status: formData.get("status"),
    });
  const { id, campaignId, endsAt: endTime, ...advertisementFields } = input;
  const endsAt = new Date(`${endTime}:00+06:00`);
  if (endsAt <= new Date()) {
    throw new Error("Advertisement end time must be in the future.");
  }
  const campaign = campaignId
    ? await AdvertisementCampaign.findOne({ _id: campaignId, deletedAt: null }).exec()
    : await AdvertisementCampaign.findOneAndUpdate(
        { name: "Quick banner promotions", isHouse: true, deletedAt: null },
        {
          $setOnInsert: {
            description: "Image advertisements created from the quick-ad form.",
            isHouse: true,
            status: "active",
            priority: 0,
            targetPage: "all",
          },
        },
        { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
      ).exec();
  const placement = await getAdvertisementPlacement(input.placement);
  if (!campaign) throw new Error("Campaign not found.");
  if (!placement?.isActive) {
    throw new Error("Choose an active advertisement placement.");
  }
  const creativeType = campaign.isHouse ? "house" : "banner";
  if (!placement.allowedTypes.includes(creativeType)) {
    throw new Error("This advertisement type is not allowed in the selected placement.");
  }
  const advertisement = id
    ? await Advertisement.findOne({ _id: id, deletedAt: null }).exec()
    : new Advertisement({ createdBy: dbUser._id });
  if (!advertisement) throw new Error("Advertisement not found.");
  Object.assign(advertisement, {
    ...advertisementFields,
    type: creativeType,
    description: undefined,
    altText: input.altText || input.title,
    startsAt: new Date(),
    endsAt,
    campaign: campaign._id,
    advertiser: campaign.advertiser,
  });
  await advertisement.save();
  await recordAdminAction(
    dbUser._id,
    id ? "advertisement.creative.update" : "advertisement.creative.create",
    "Advertisement",
    advertisement._id,
    `${id ? "Updated" : "Created"} advertisement "${advertisement.title}".`,
  );
  refreshAdvertisingPages();
}

export async function setAdvertisementsEnabled(formData: FormData) {
  const dbUser = await prepareAdminAction();
  const enabled = formData.get("enabled") === "on";
  const settings = await WebsiteSettings.findOneAndUpdate(
    { key: "global" },
    {
      $set: { advertisementsEnabled: enabled, updatedBy: dbUser._id },
      $setOnInsert: { key: "global" },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  ).exec();
  if (!settings) throw new Error("Unable to update advertisement settings.");
  await recordAdminAction(
    dbUser._id,
    "advertisement.settings.update",
    "WebsiteSettings",
    settings._id,
    `${enabled ? "Enabled" : "Disabled"} public advertisement display.`,
  );
  refreshAdvertisingPages();
}

export async function archiveAdvertisement(formData: FormData) {
  const dbUser = await prepareAdminAction();
  const id = objectIdSchema.parse(formData.get("id"));
  const advertisement = await Advertisement.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: { status: "paused", deletedAt: new Date() } },
    { returnDocument: "after" },
  ).exec();
  if (!advertisement) throw new Error("Advertisement not found.");
  await recordAdminAction(
    dbUser._id,
    "advertisement.creative.archive",
    "Advertisement",
    advertisement._id,
    `Archived advertisement "${advertisement.title}".`,
  );
  refreshAdvertisingPages();
}
