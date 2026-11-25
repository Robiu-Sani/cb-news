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
  Moon,
  Sun,
  UserRound,
  Rss,
  Trophy,
  Factory,
  CandlestickChart,
} from "lucide-react";
import { hasPermission, type Permission, type UserRole } from "@/lib/permissions";

const nav = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard },
  { label: "News", href: "/admin/news", icon: Newspaper },
  { label: "Categories", href: "/admin/categories", icon: FolderTree },
  { label: "Users", href: "/admin/users", icon: Users },
  { label: "Videos", href: "/admin/videos", icon: Video, permission: "youtube.manage" as const },
  { label: "Submissions", href: "/admin/submissions", icon: Newspaper, permission: "news.approve" as const },
  { label: "Activity", href: "/admin/activity", icon: BarChart3 },
  { label: "Settings", href: "/admin/settings", icon: Settings },
  { label: "External news", href: "/admin/external-news", icon: Rss, permission: "api.manage" as const },
  { label: "Industry", href: "/admin/industry", icon: Factory, permission: "category.manage" as const },
  { label: "Sports", href: "/admin/sports", icon: Trophy, permission: "market.manage" as const },
  { label: "Gold prices", href: "/admin/gold", icon: CandlestickChart, permission: "market.manage" as const },
  { label: "Exchange rates", href: "/admin/exchange-rates", icon: BarChart3, permission: "market.manage" as const },
  { label: "Stock market", href: "/admin/stock-market", icon: BarChart3, permission: "market.manage" as const },
  { label: "Market APIs", href: "/admin/market-apis", icon: Settings, permission: "market.manage" as const },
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
  const [dark, setDark] = useState(false);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
  }

  return (
    <div className="min-h-screen bg-background">
      <aside className={`${open ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 left-0 z-50 w-64 border-r bg-card transition-transform lg:translate-x-0`}>
        <div className="flex h-16 items-center justify-between border-b px-5">
          <Link href="/admin" className="font-black">CODE BIRUNI <span className="text-primary">CMS</span></Link>
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close navigation" type="button"><X size={18} /></button>
        </div>
        <nav className="p-3">
          {nav.filter((item) => !item.permission || hasPermission(role as UserRole, item.permission as Permission)).map(({ label, href, icon: Icon }) => {
            const active = pathname === href || (href !== "/admin" && pathname.startsWith(href));
            return (
              <Link key={href} href={href} onClick={() => setOpen(false)} className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}>
                <Icon size={18} /><span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b bg-card/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button className="grid size-9 place-items-center rounded-lg border lg:hidden" onClick={() => setOpen(true)} aria-label="Open navigation" type="button"><Menu size={18} /></button>
            <nav className="hidden text-sm text-muted-foreground sm:block" aria-label="Breadcrumb">
              <Link href="/admin">Admin</Link><span> / {pathname === "/admin" ? "Overview" : pathname.split("/").filter(Boolean).at(-1)}</span>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={toggleTheme} className="grid size-9 place-items-center rounded-lg border" type="button" aria-label="Switch theme">{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
            <Link href="/admin/notifications" className="grid size-9 place-items-center rounded-lg border" aria-label="Notifications"><Bell size={16} /></Link>
            <Link href="/admin/profile" className="flex items-center gap-2 rounded-lg border px-2 py-1.5">
              <span className="grid size-7 place-items-center rounded-md bg-secondary"><UserRound size={15} /></span>
              <span className="hidden text-left sm:block"><strong className="block max-w-32 truncate text-xs">{displayName}</strong><span className="block text-[10px] text-muted-foreground">{role}</span></span>
            </Link>
          </div>
        </header>
        <main className="p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
