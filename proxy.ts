import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

const clerkIsConfigured = Boolean(
  process.env.CLERK_SECRET_KEY &&
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
);
const handleClerk = clerkIsConfigured
  ? clerkMiddleware(async (auth, request) => {
      const pathname = request.nextUrl.pathname;
      const isPublicAdminRoute =
        pathname === "/admin/login" || pathname === "/admin/sign-up";

      if (pathname.startsWith("/admin") && !isPublicAdminRoute) {
        const { userId } = await auth();
        if (!userId) {
          const signInUrl = new URL("/admin/login", request.url);
          signInUrl.searchParams.set("redirect_url", request.url);
          return NextResponse.redirect(signInUrl);
        }
      }

      return NextResponse.next();
    })
  : undefined;

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  if (!handleClerk) {
    return NextResponse.next();
  }

  return handleClerk(request, event);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
