import mongoose from "mongoose";

import { connectToDatabase } from "@/lib/mongodb";
import { Advertisement } from "@/models/advertisement";
import { AdvertisementCampaign } from "@/models/advertisement-campaign";
import { AdvertisementPlacement } from "@/models/advertisement-placement";

async function seedSitewideAdvertising() {
  await connectToDatabase();

  await AdvertisementPlacement.updateOne(
    { slotId: "sitewide-banner-carousel" },
    {
      $set: {
        slotId: "sitewide-banner-carousel",
        displayName: "All public pages banner carousel",
        recommendedWidth: 1180,
        recommendedHeight: 100,
        allowedTypes: ["banner", "homepage", "house"],
        maxActiveAds: 8,
        isActive: true,
      },
    },
    { upsert: true, runValidators: true },
  ).exec();

  const campaign = await AdvertisementCampaign.findOneAndUpdate(
    { name: "Sitewide Newsroom Promotions", isHouse: true, deletedAt: null },
    {
      $set: {
        name: "Sitewide Newsroom Promotions",
        description: "Starter carousel promotions shown across public pages.",
        isHouse: true,
        status: "active",
        priority: 10,
        targetPage: "all",
      },
      $setOnInsert: { startsAt: null, endsAt: null },
    },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  ).exec();
  if (!campaign) throw new Error("Could not create the sitewide house campaign.");

  const starterAds = [
    {
      title: "সর্বশেষ সংবাদ একসঙ্গে",
      description: "নিউজরুমের সর্বশেষ প্রতিবেদন পড়ুন",
      targetUrl: new URL("/latest", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").toString(),
      altText: "সর্বশেষ সংবাদ",
    },
    {
      title: "বাজারের নতুন খবর",
      description: "শেয়ারবাজার ও অর্থনীতির আপডেট দেখুন",
      targetUrl: new URL("/markets", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").toString(),
      altText: "বাজার সংবাদ",
    },
    {
      title: "নিউজরুমের ভিডিও দেখুন",
      description: "সাম্প্রতিক ভিডিও প্রতিবেদনগুলো দেখুন",
      targetUrl: new URL("/videos", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").toString(),
      altText: "ভিডিও সংবাদ",
    },
  ];

  for (const ad of starterAds) {
    await Advertisement.findOneAndUpdate(
      { campaign: campaign._id, placement: "sitewide-banner-carousel", title: ad.title },
      {
        $set: {
          ...ad,
          campaign: campaign._id,
          placement: "sitewide-banner-carousel",
          type: "house",
          status: "active",
          deletedAt: null,
        },
        $setOnInsert: { impressions: 0, clicks: 0 },
      },
      { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
    ).exec();
  }

  console.log("Sitewide carousel placement and three starter promotions are ready.");
}

seedSitewideAdvertising()
  .catch((error) => {
    console.error("Unable to seed sitewide advertising", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
