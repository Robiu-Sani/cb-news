import { z } from "zod";
import { connection } from "next/server";

import { apiErrorResponse } from "@/lib/api-error";
import { requireRole } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/user";

const inputSchema = z.object({
  userId: z.string().regex(/^[a-f\d]{24}$/i),
  role: z.enum(["admin", "user"]),
});

export async function POST(request: Request) {
  await connection();
  try {
    await requireRole("admin");
    const input = inputSchema.parse(await request.json());
    await connectToDatabase();

    const target = await User.findOne({
      _id: input.userId,
      passwordHash: { $exists: true },
    }).exec();
    if (!target) {
      return Response.json({ error: "User not found." }, { status: 404 });
    }

    if (target.role === "admin" && input.role !== "admin") {
      const activeAdmins = await User.countDocuments({
        role: "admin",
        isActive: true,
      });
      if (activeAdmins <= 1) {
        return Response.json(
          { error: "At least one active administrator is required." },
          { status: 409 },
        );
      }
    }
    target.role = input.role;
    await target.save();
    return Response.json({ success: true, role: input.role });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
