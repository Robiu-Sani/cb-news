import "server-only";

import { auth, currentUser } from "@clerk/nextjs/server";

import { ApiError } from "@/lib/api-error";
import { getServerEnv } from "@/lib/env";

export async function requireUser() {
  const { CLERK_SECRET_KEY, NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY } =
    getServerEnv();

  if (!CLERK_SECRET_KEY || !NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    throw new Error(
      "Clerk authentication requires both CLERK_SECRET_KEY and NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.",
    );
  }

  const { userId } = await auth();
  if (!userId) {
    throw new ApiError("Authentication required.", 401);
  }

  const user = await currentUser();
  if (!user) {
    throw new ApiError("Authentication required.", 401);
  }

  return user;
}

export async function requireAdmin() {
  const user = await requireUser();

  if (user.publicMetadata.role !== "admin") {
    throw new ApiError("Administrator access required.", 403);
  }

  return user;
}
