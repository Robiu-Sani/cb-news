import "server-only";

import { connectToDatabase } from "@/lib/mongodb";
import { News } from "@/models/news";
import { User } from "@/models/user";
import { UserSubmission } from "@/models/user-submission";
import { Advertisement } from "@/models/advertisement";
import { YouTubeVideo } from "@/models/youtube-video";
import { ApiUsage } from "@/models/api-usage";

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
