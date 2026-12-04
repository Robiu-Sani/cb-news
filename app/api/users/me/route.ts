import { requireAuth } from "@/lib/auth";
import { apiErrorResponse } from "@/lib/api-error";
import { connection } from "next/server";

export async function GET() {
  await connection();
  try {
    const { dbUser } = await requireAuth();
    return Response.json({
      id: dbUser._id,
      email: dbUser.email,
      displayName: dbUser.displayName,
      username: dbUser.username,
      avatarUrl: dbUser.avatarUrl,
      role: dbUser.role,
      isActive: dbUser.isActive,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
