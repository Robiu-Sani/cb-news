import Link from "next/link";
import {
  ArrowUpRight,
  BellRing,
  ChartNoAxesCombined,
  Eye,
  FilePlus2,
  FolderTree,
  Megaphone,
  Newspaper,
  Radio,
  ShieldCheck,
  UsersRound,
  Video,
} from "lucide-react";

import { getAdminOverview } from "@/repositories/admin";
import { requirePermission } from "@/lib/auth";

export default async function AdminDashboardPage() {
  const { dbUser } = await requirePermission("dashboard.access");
  const overview = await getAdminOverview();
  const stats = overview.statistics;
  const maxTrend = Math.max(...overview.trend.map((item) => item.count), 1);
  const maxCategory = Math.max(...overview.categoryDistribution.map((item) => item.count), 1);

  return (
    <section className="mx-auto w-full max-w-7xl space-y-7">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-6 text-white shadow-xl sm:p-8">
        <div className="absolute -right-16 -top-24 size-80 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="absolute bottom-[-90px] right-28 size-52 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-cyan-300">Control room</p>
            <h1 className="mt-3 text-3xl font-black sm:text-4xl">Good to see you, {dbUser.displayName}</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-white/65">Complete newsroom health, audience activity, publishing status, and review work in one place.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/advertising" className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 text-sm font-bold text-white transition hover:bg-white/20">
              <Megaphone size={17} /> Advertisements
            </Link>
            <Link href="/admin/news/create" className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-slate-950 shadow-lg transition hover:-translate-y-0.5">
              <FilePlus2 size={17} /> Create story
            </Link>
          </div>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total stories" value={stats.totalNews} icon={<Newspaper size={20} />} href="/admin/news" tone="blue" />
        <MetricCard label="Published" value={stats.publishedNews} icon={<Radio size={20} />} href="/admin/news" tone="green" />
        <MetricCard label="Drafts" value={stats.drafts} icon={<FolderTree size={20} />} href="/admin/news" tone="amber" />
        <MetricCard label="Total views" value={stats.totalViews} icon={<Eye size={20} />} href="/admin/news" tone="violet" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <SmallMetric label="Accounts" value={stats.totalUsers} icon={<UsersRound size={16} />} />
        <SmallMetric label="Submissions" value={stats.pendingSubmissions} icon={<BellRing size={16} />} accent />
        <SmallMetric label="External news" value={stats.externalNews} icon={<ChartNoAxesCombined size={16} />} />
        <SmallMetric label="Videos" value={stats.videos} icon={<Video size={16} />} />
        <SmallMetric label="Active ads" value={stats.activeAdvertisements} icon={<Megaphone size={16} />} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,.75fr)]">
        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between">
            <div><p className="text-xs font-bold uppercase tracking-[.16em] text-primary">Publishing</p><h2 className="mt-1 text-xl font-black">7-day activity</h2></div>
            <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-700">{overview.trend.reduce((sum, item) => sum + item.count, 0)} published</span>
          </div>
          <div className="mt-7 flex h-52 items-end gap-2 sm:gap-4">
            {overview.trend.map((item) => (
              <div className="flex h-full flex-1 flex-col justify-end gap-2 text-center" key={item.date.toISOString()}>
                <span className="text-xs font-bold text-muted-foreground">{item.count}</span>
                <div className="relative flex-1 rounded-t-lg bg-secondary">
                  <div className="absolute inset-x-0 bottom-0 rounded-t-lg bg-gradient-to-t from-primary to-cyan-400" style={{ height: `${Math.max((item.count / maxTrend) * 100, item.count ? 8 : 2)}%` }} />
                </div>
                <span className="text-[10px] font-bold uppercase text-muted-foreground">{new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "Asia/Dhaka" }).format(item.date)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-primary">Audience</p>
          <h2 className="mt-1 text-xl font-black">Top categories</h2>
          {overview.categoryDistribution.length ? (
            <div className="mt-5 space-y-4">
              {overview.categoryDistribution.map((category) => (
                <div key={category.name}>
                  <div className="mb-1.5 flex items-end justify-between gap-3"><span className="truncate text-sm font-bold">{category.name}</span><span className="text-xs text-muted-foreground">{category.count} stories</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary" style={{ width: `${(category.count / maxCategory) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          ) : <EmptyMini text="No published category data yet" />}
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,.75fr)]">
        <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="flex items-center justify-between border-b p-5"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-primary">Newsroom</p><h2 className="mt-1 text-xl font-black">Recent stories</h2></div><Link className="text-xs font-bold text-primary" href="/admin/news">View all</Link></div>
          {overview.latestNews.length ? <div>{overview.latestNews.map((story) => (
            <Link key={story._id.toString()} href={`/admin/news/${story._id.toString()}`} className="grid gap-3 border-b p-4 last:border-0 hover:bg-secondary/40 sm:grid-cols-[minmax(0,1fr)_100px_90px] sm:items-center">
              <div className="min-w-0"><p className="truncate font-bold">{story.titleBn || story.title}</p><p className="mt-1 text-xs text-muted-foreground">{story.publishedAt ? formatDate(story.publishedAt) : "Created " + formatDate(story.createdAt)}</p></div>
              <Status status={story.status} />
              <span className="inline-flex items-center justify-end gap-1 text-xs font-bold text-muted-foreground"><Eye size={14} /> {story.views.toLocaleString("en-US")}</span>
            </Link>
          ))}</div> : <EmptyMini text="No stories created yet" />}
        </section>

        <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="flex items-center justify-between border-b p-5"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-primary">Workflow</p><h2 className="mt-1 text-xl font-black">Review queue</h2></div><Link className="text-xs font-bold text-primary" href="/admin/submissions">Open</Link></div>
          {overview.latestSubmissions.length ? <div>{overview.latestSubmissions.map((submission) => (
            <Link key={submission._id.toString()} href="/admin/submissions" className="block border-b p-4 last:border-0 hover:bg-secondary/40">
              <div className="flex items-start justify-between gap-3"><p className="line-clamp-2 text-sm font-bold">{submission.titleBn || submission.title}</p><Status status={submission.status} /></div>
              <p className="mt-2 text-xs text-muted-foreground">{submission.submitterName} · {formatDate(submission.createdAt)}</p>
            </Link>
          ))}</div> : <EmptyMini text="No submissions waiting" />}
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="flex items-center justify-between border-b p-5"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-primary">Accountability</p><h2 className="mt-1 text-xl font-black">Recent administration</h2></div><Link className="text-xs font-bold text-primary" href="/admin/activity">Full activity</Link></div>
        {overview.latestActivity.length ? <div className="divide-y">{overview.latestActivity.map((event) => (
          <div key={event._id.toString()} className="grid gap-2 p-4 sm:grid-cols-[36px_minmax(0,1fr)_180px] sm:items-center">
            <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary"><ShieldCheck size={16} /></span>
            <div className="min-w-0"><p className="truncate text-sm font-bold">{event.summary}</p><p className="mt-1 text-xs text-muted-foreground">{event.action} · {event.entityType}</p></div>
            <time className="text-xs text-muted-foreground sm:text-right" dateTime={event.createdAt?.toISOString()}>{event.createdAt ? formatDate(event.createdAt) : "Unknown time"}</time>
          </div>
        ))}</div> : <EmptyMini text="No administrative activity yet" />}
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <QuickLink href="/admin/news/create" icon={<FilePlus2 size={18} />} title="Create story" detail="Start a new article" />
        <QuickLink href="/admin/advertising" icon={<Megaphone size={18} />} title="Manage advertisements" detail="Add and manage ads by placement" />
        <QuickLink href="/admin/submissions" icon={<BellRing size={18} />} title="Review submissions" detail={`${stats.pendingSubmissions} pending`} />
        <QuickLink href="/admin/users" icon={<UsersRound size={18} />} title="Manage users" detail="Roles and access" />
        <QuickLink href="/admin/settings" icon={<ShieldCheck size={18} />} title="Portal settings" detail="Brand and configuration" />
      </section>
    </section>
  );
}

function MetricCard({ label, value, icon, href, tone }: { label: string; value: number; icon: React.ReactNode; href: string; tone: "blue" | "green" | "amber" | "violet" }) {
  const tones = { blue: "bg-blue-500/10 text-blue-700", green: "bg-emerald-500/10 text-emerald-700", amber: "bg-amber-500/10 text-amber-700", violet: "bg-violet-500/10 text-violet-700" };
  return <Link href={href} className="group flex items-center gap-4 rounded-2xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><span className={`grid size-12 place-items-center rounded-2xl ${tones[tone]}`}>{icon}</span><div className="min-w-0"><p className="text-xs font-semibold text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-black">{value.toLocaleString("en-US")}</p></div><ArrowUpRight className="ml-auto text-muted-foreground opacity-0 transition group-hover:opacity-100" size={17} /></Link>;
}

function SmallMetric({ label, value, icon, accent = false }: { label: string; value: number; icon: React.ReactNode; accent?: boolean }) {
  return <article className={`flex items-center gap-3 rounded-2xl border p-4 ${accent ? "border-primary/30 bg-primary/5" : "bg-card"}`}><span className="grid size-8 place-items-center rounded-lg bg-secondary text-muted-foreground">{icon}</span><div><p className="text-[11px] text-muted-foreground">{label}</p><p className="font-black">{value.toLocaleString("en-US")}</p></div></article>;
}

function Status({ status }: { status: string }) {
  const tone = status === "published" ? "bg-emerald-500/10 text-emerald-700" : status === "pending" || status === "draft" ? "bg-amber-500/10 text-amber-700" : "bg-secondary text-muted-foreground";
  return <span className={`w-fit rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${tone}`}>{status}</span>;
}

function QuickLink({ href, icon, title, detail }: { href: string; icon: React.ReactNode; title: string; detail: string }) {
  return <Link href={href} className="group flex items-center gap-3 rounded-2xl border bg-card p-4 transition hover:border-primary/40 hover:bg-primary/5"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">{icon}</span><div className="min-w-0"><p className="text-sm font-bold">{title}</p><p className="mt-0.5 text-xs text-muted-foreground">{detail}</p></div><ArrowUpRight className="ml-auto text-muted-foreground" size={16} /></Link>;
}

function EmptyMini({ text }: { text: string }) {
  return <div className="grid min-h-32 place-items-center p-8 text-center text-sm text-muted-foreground">{text}</div>;
}

function formatDate(value: Date | string | undefined) {
  if (!value) return "Unknown";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(value));
}
