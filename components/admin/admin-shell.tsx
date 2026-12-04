"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Bell,
  LayoutDashboard,
  Newspaper,
  FolderTree,
  Users,
  Settings,
  Video,
  BarChart3,
  Menu,
  X,
  UserRound,
  Rss,
  Trophy,
  Factory,
  Megaphone,
  FileText,
  Mail,
} from "lucide-react";
import { hasPermission, type Permission, type UserRole } from "@/lib/permissions";
import { ThemeToggle } from "@/components/public/theme-toggle";
import { APP_SHORT_NAME } from "@/lib/branding";

const nav = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard },
  { label: "News", href: "/admin/news", icon: Newspaper },
  { label: "Categories", href: "/admin/categories", icon: FolderTree, permission: "category.manage" as const },
  { label: "Users", href: "/admin/users", icon: Users, permission: "user.manage" as const },
  { label: "Videos", href: "/admin/videos", icon: Video, permission: "youtube.manage" as const },
  { label: "Submissions", href: "/admin/submissions", icon: Newspaper, permission: "news.approve" as const },
  { label: "Activity", href: "/admin/activity", icon: BarChart3, adminOnly: true },
  { label: "Pages", href: "/admin/pages", icon: FileText, permission: "page.manage" as const },
  { label: "Contact messages", href: "/admin/contact-messages", icon: Mail, permission: "settings.manage" as const },
  { label: "External news", href: "/admin/external-news", icon: Rss, permission: "api.manage" as const },
  { label: "Industry", href: "/admin/industry", icon: Factory, permission: "category.manage" as const },
  { label: "Sports", href: "/admin/sports", icon: Trophy, permission: "market.manage" as const },
  { label: "Market APIs", href: "/admin/market-apis", icon: Settings, permission: "market.manage" as const },
  { label: "Advertisements", href: "/admin/advertising", icon: Megaphone, permission: "advertisement.manage" as const },
  { label: "Settings", href: "/admin/settings", icon: Settings, permission: "settings.manage" as const },
];

export function AdminShell({
  children,
  displayName,
  role,
}: {
  children: React.ReactNode;
  displayName: string;
  role: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <aside className={`${open ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 left-0 z-50 flex w-64 flex-col overflow-hidden border-r bg-card transition-transform lg:translate-x-0`}>
        <div className="flex h-16 shrink-0 items-center justify-between border-b px-5">
          <Link href="/admin" className="font-black">{APP_SHORT_NAME} <span className="text-primary">CMS</span></Link>
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close navigation" type="button"><X size={18} /></button>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto p-3">
          {nav.filter((item) => (!item.permission || hasPermission(role as UserRole, item.permission as Permission)) && (!item.adminOnly || role === "admin")).map(({ label, href, icon: Icon }) => {
            const active = pathname === href || (href !== "/admin" && pathname.startsWith(href));
            return (
              <Link key={href} href={href} onClick={() => setOpen(false)} className={`mb-1 flex items-center gap-3 rounded px-3 py-2.5 text-sm ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}>
                <Icon size={18} /><span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b bg-card/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button className="grid size-9 place-items-center rounded border lg:hidden" onClick={() => setOpen(true)} aria-label="Open navigation" type="button"><Menu size={18} /></button>
            <nav className="hidden text-sm text-muted-foreground sm:block" aria-label="Breadcrumb">
              <Link href="/admin">Admin</Link><span> / {pathname === "/admin" ? "Overview" : pathname.split("/").filter(Boolean).at(-1)}</span>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/admin/notifications" className="grid size-9 place-items-center rounded border" aria-label="Notifications"><Bell size={16} /></Link>
            <Link href="/admin/profile" className="flex items-center gap-2 rounded border px-2 py-1.5">
              <span className="grid size-7 place-items-center rounded bg-secondary"><UserRound size={15} /></span>
              <span className="hidden text-left sm:block"><strong className="block max-w-32 truncate text-xs">{displayName}</strong><span className="block text-[10px] text-muted-foreground">{role}</span></span>
            </Link>
          </div>
        </header>
        <main className="p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
