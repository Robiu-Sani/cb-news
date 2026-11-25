import { requireAuth } from "@/lib/clerk";
import { apiErrorResponse } from "@/lib/api-error";
import { connection } from "next/server";

export async function GET() {
  await connection();
  try {
    const { dbUser, clerkUser } = await requireAuth();
    return Response.json({
      id: dbUser._id,
      clerkId: dbUser.clerkId,
      email: dbUser.email,
      displayName: dbUser.displayName,
      username: dbUser.username,
      avatarUrl: dbUser.avatarUrl,
      role: dbUser.role,
      isActive: dbUser.isActive,
      clerkImageUrl: clerkUser.imageUrl,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
