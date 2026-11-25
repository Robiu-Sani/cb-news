import "server-only";

import { Types } from "mongoose";

import { connectToDatabase } from "@/lib/mongodb";
import { Notification } from "@/models/notification";
import { User } from "@/models/user";
import type { UserRole } from "@/lib/permissions";

export async function notifySubmissionRoles(
  roles: UserRole[],
  submissionId: Types.ObjectId,
  title: string,
  message: string,
) {
  await connectToDatabase();
  const users = await User.find({ role: { $in: roles }, isActive: true })
    .select("_id")
    .lean()
    .exec();
  if (!users.length) return;
  await Notification.insertMany(
    users.map((user) => ({
      user: user._id,
      type: "submission-update" as const,
      title,
      message,
      href: `/admin/submissions?id=${submissionId.toString()}`,
      metadata: { submissionId: submissionId.toString() },
    })),
  );
}
