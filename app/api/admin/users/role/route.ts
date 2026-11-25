import { z } from "zod";
import { connection } from "next/server";

import { apiErrorResponse } from "@/lib/api-error";
import { requireRole } from "@/lib/clerk";
import { connectToDatabase } from "@/lib/mongodb";
import { clerkClient } from "@clerk/nextjs/server";
import { User } from "@/models/user";

const roleSchema = z.enum([
  "super-admin",
  "admin",
  "editor",
  "reporter",
  "moderator",
  "advertiser",
  "contributor",
]);

const inputSchema = z.object({
  clerkId: z.string().trim().min(1),
  role: roleSchema,
});

export async function POST(request: Request) {
  await connection();
  try {
    await requireRole("super-admin");
    const input = inputSchema.parse(await request.json());
    await connectToDatabase();

    const target = await User.findOne({ clerkId: input.clerkId }).exec();
    if (!target) {
      return Response.json({ error: "User not found." }, { status: 404 });
    }

    if (target.role === "super-admin" && input.role !== "super-admin") {
      const superAdminCount = await User.countDocuments({
        role: "super-admin",
        isActive: true,
      });
      if (superAdminCount <= 1) {
        return Response.json(
          { error: "At least one active super-admin is required." },
          { status: 409 },
        );
      }
    }

    target.role = input.role;
    await target.save();

    const client = await clerkClient();
    const clerkUser = await client.users.getUser(input.clerkId);
    await client.users.updateUser(input.clerkId, {
      publicMetadata: {
        ...clerkUser.publicMetadata,
        role: input.role,
      },
    });

    return Response.json({ success: true, role: input.role });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
