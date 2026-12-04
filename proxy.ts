import { NextResponse, type NextRequest } from "next/server";

export default function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isPublicAdminRoute =
    pathname === "/admin/login" || pathname === "/admin/sign-up";

  if (
    pathname.startsWith("/admin") &&
    !isPublicAdminRoute &&
    !request.cookies.has("cbnews_session")
  ) {
    const signInUrl = new URL("/admin/login", request.url);
    signInUrl.searchParams.set("redirect_url", request.url);
    return NextResponse.redirect(signInUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
