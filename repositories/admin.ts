import "server-only";

import { connectToDatabase } from "@/lib/mongodb";
import { News } from "@/models/news";
import { User } from "@/models/user";
import { UserSubmission } from "@/models/user-submission";
import { Advertisement } from "@/models/advertisement";
import { YouTubeVideo } from "@/models/youtube-video";
import { ApiUsage } from "@/models/api-usage";
import { ActivityLog } from "@/models/activity-log";
import { Category } from "@/models/category";

export async function getAdminStatistics() {
  await connectToDatabase();
  const now = new Date();
  const [
    totalNews,
    publishedNews,
    drafts,
    pendingSubmissions,
    views,
    totalUsers,
    externalNews,
    activeAdvertisements,
    videos,
    apiUsage,
  ] = await Promise.all([
    News.countDocuments({ deletedAt: null }),
    News.countDocuments({ status: "published", deletedAt: null }),
    News.countDocuments({ status: "draft", deletedAt: null }),
    UserSubmission.countDocuments({ status: "pending", deletedAt: null }),
    News.aggregate<{ total: number }>([
      { $match: { deletedAt: null } },
      { $group: { _id: null, total: { $sum: "$views" } } },
    ]),
    User.countDocuments({ deletedAt: null }),
    News.countDocuments({ sourceType: "external", deletedAt: null }),
    Advertisement.countDocuments({
      status: "active",
      deletedAt: null,
      $or: [
        { startsAt: { $lte: now }, endsAt: { $gte: now } },
        { startsAt: null, endsAt: null },
      ],
    }),
    YouTubeVideo.countDocuments({ isActive: true, deletedAt: null }),
    ApiUsage.aggregate<{ requests: number }>([
      { $group: { _id: null, requests: { $sum: "$requests" } } },
    ]),
  ]);

  return {
    totalNews,
    publishedNews,
    drafts,
    pendingSubmissions,
    totalViews: views[0]?.total ?? 0,
    totalUsers,
    externalNews,
    activeAdvertisements,
    videos,
    apiConsumption: apiUsage[0]?.requests ?? 0,
  };
}

export async function getAdminOverview() {
  await connectToDatabase();
  const now = new Date();
  const sevenDaysAgo = new Date(now);
  sevenDaysAgo.setHours(0, 0, 0, 0);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

  const [
    statistics,
    latestNews,
    latestSubmissions,
    latestActivity,
    categoryDistribution,
    publishingTrend,
  ] = await Promise.all([
    getAdminStatistics(),
    News.find({ deletedAt: null })
      .select("title titleBn slug status publishedAt createdAt views featuredImage category author")
      .populate("category", "name nameBn slug")
      .populate("author", "displayName")
      .sort({ createdAt: -1, _id: -1 })
      .limit(6)
      .lean()
      .exec(),
    UserSubmission.find({ deletedAt: null })
      .select("title titleBn submitterName status createdAt featuredImage category")
      .populate("category", "name nameBn")
      .sort({ createdAt: -1, _id: -1 })
      .limit(5)
      .lean()
      .exec(),
    ActivityLog.find()
      .select("action entityType summary createdAt actor")
      .sort({ createdAt: -1, _id: -1 })
      .limit(6)
      .lean()
      .exec(),
    News.aggregate<{ _id: unknown; count: number; views: number }>([
      { $match: { deletedAt: null, status: "published" } },
      { $group: { _id: "$category", count: { $sum: 1 }, views: { $sum: "$views" } } },
      { $sort: { count: -1 } },
      { $limit: 6 },
    ]),
    News.aggregate<{ _id: string; count: number }>([
      {
        $match: {
          deletedAt: null,
          status: "published",
          publishedAt: { $gte: sevenDaysAgo },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$publishedAt",
              timezone: "Asia/Dhaka",
            },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const categoryIds = categoryDistribution.map((entry) => entry._id);
  const categories = categoryIds.length
    ? await Category.find({ _id: { $in: categoryIds }, deletedAt: null })
        .select("name nameBn")
        .lean()
        .exec()
    : [];
  const categoryNames = new Map(
    categories.map((category) => [
      category._id.toString(),
      category.nameBn || category.name,
    ]),
  );

  const trendMap = new Map(publishingTrend.map((entry) => [entry._id, entry.count]));
  const trend = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(sevenDaysAgo);
    date.setDate(sevenDaysAgo.getDate() + index);
    const key = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .format(date)
      .replace(/\//g, "-");
    return {
      date,
      count: trendMap.get(key) ?? 0,
    };
  });

  return {
    statistics,
    latestNews,
    latestSubmissions,
    latestActivity,
    categoryDistribution: categoryDistribution.map((entry) => ({
      name: categoryNames.get(String(entry._id)) ?? "Uncategorized",
      count: entry.count,
      views: entry.views,
    })),
    trend,
  };
}
