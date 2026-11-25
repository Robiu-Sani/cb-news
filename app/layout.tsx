import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { Toaster } from "sonner";

import { QueryProvider } from "@/providers/query-provider";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Code Biruni | News, clearly.",
    template: "%s | Code Biruni",
  },
  description:
    "Code Biruni is a full-stack newsroom foundation for reporting on the stories that matter.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const clerkIsConfigured = Boolean(
    process.env.CLERK_SECRET_KEY &&
      process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
  );

  const content = (
    <>
      {children}
      <Toaster position="top-right" theme="system" />
    </>
  );

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <QueryProvider>
          {clerkIsConfigured ? (
            <ClerkProvider>{content}</ClerkProvider>
          ) : (
            content
          )}
        </QueryProvider>
      </body>
    </html>
  );
}
