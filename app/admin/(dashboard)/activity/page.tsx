import { Activity, Clock3, ShieldCheck, UsersRound } from "lucide-react";

import { requireRole } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { ActivityLog } from "@/models/activity-log";
import { User } from "@/models/user";

export default async function AdminActivityPage() {
  await requireRole("admin");
  await connectToDatabase();
  const events = await ActivityLog.find().sort({ createdAt: -1, _id: -1 }).limit(200).lean().exec();
  const actorIds = events.flatMap((event) => event.actor ? [event.actor] : []);
  const actors = actorIds.length ? await User.find({ _id: { $in: actorIds } }).select("displayName email").lean().exec() : [];
  const actorsById = new Map(actors.map((actor) => [actor._id.toString(), actor]));
  const todayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
  const todayCount = events.filter((event) => event.createdAt && new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(event.createdAt) === todayKey).length;
  const distinctActors = new Set(actorIds.map((actor) => actor.toString())).size;

  return (
    <section className="mx-auto w-full max-w-6xl space-y-7">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-7 text-white shadow-xl sm:p-9">
        <div className="absolute -right-12 -top-24 size-72 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Security & accountability</p><h1 className="mt-3 text-3xl font-black sm:text-4xl">Activity log</h1><p className="mt-2 max-w-xl text-sm leading-6 text-white/65">A chronological record of administrative changes and publishing actions.</p></div><span className="grid size-14 place-items-center rounded-2xl border border-white/10 bg-white/10"><Activity size={24} /></span></div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3"><Metric icon={<Activity size={18} />} label="Recent events" value={events.length} /><Metric icon={<Clock3 size={18} />} label="Events today" value={todayCount} /><Metric icon={<UsersRound size={18} />} label="Contributors in log" value={distinctActors} /></div>

      <section><div className="mb-4 flex items-end justify-between"><div><h2 className="text-xl font-black">Recent timeline</h2><p className="mt-1 text-sm text-muted-foreground">Showing the latest {events.length} recorded events.</p></div><span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-700"><ShieldCheck size={14} /> Audit trail</span></div>
        {events.length ? <ol className="relative space-y-3 before:absolute before:bottom-5 before:left-[19px] before:top-5 before:w-px before:bg-border">{events.map((event) => {
          const actor = event.actor ? actorsById.get(event.actor.toString()) : null;
          return <li key={event._id.toString()} className="relative grid gap-3 rounded-2xl border bg-card p-4 pl-14 shadow-sm sm:grid-cols-[minmax(0,1fr)_180px] sm:items-center sm:p-5 sm:pl-16">
            <span className="absolute left-3 top-5 z-10 grid size-8 place-items-center rounded-xl bg-primary/10 text-primary"><Activity size={15} /></span>
            <div className="min-w-0"><p className="font-bold leading-6">{event.summary}</p><div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className="rounded-md bg-secondary px-2 py-1 font-semibold text-foreground">{event.action}</span><span>{event.entityType}</span><span>by {actor?.displayName ?? "System"}{actor?.email ? ` · ${actor.email}` : ""}</span></div></div>
            <time className="text-xs text-muted-foreground sm:text-right" dateTime={event.createdAt?.toISOString()}>{event.createdAt ? formatDate(event.createdAt) : "Unknown time"}</time>
          </li>;
        })}</ol> : <div className="rounded-2xl border border-dashed bg-card p-12 text-center"><Activity className="mx-auto text-muted-foreground" size={30} /><p className="mt-3 font-bold">No activity recorded</p><p className="mt-1 text-sm text-muted-foreground">Administrative actions will appear here.</p></div>}
      </section>
    </section>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return <article className="flex items-center gap-3 rounded-2xl border bg-card p-4"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">{icon}</span><div><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-black">{value.toLocaleString("en-US")}</p></div></article>;
}

function formatDate(value: Date | string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(value));
}
