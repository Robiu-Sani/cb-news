import Link from "next/link";
import { Play, Settings2, Video } from "lucide-react";

import {
  addYouTubeChannel,
  addManualYouTubeVideo,
  deleteManualYouTubeVideo,
  deleteYouTubeChannel,
  setManualYouTubeVideoActive,
  setYouTubeVideoState,
  saveYouTubeSourceSettings,
  syncYouTubeNow,
  updateYouTubeChannel,
  updateYouTubeSyncSettings,
} from "@/app/admin/youtube-actions";
import { requirePermission } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { getServerEnv } from "@/lib/env";
import { YouTubeChannel } from "@/models/youtube-channel";
import { YouTubeSyncState } from "@/models/youtube-sync-state";
import { YouTubeVideo } from "@/models/youtube-video";
import { ManualYouTubeVideo } from "@/models/manual-youtube-video";

type VideoTab = "added" | "channel" | "settings";
const tabs: Array<{ id: VideoTab; label: string; description: string }> = [
  { id: "added", label: "Added videos", description: "Videos you selected manually" },
  { id: "channel", label: "Channel videos", description: "Videos fetched from YouTube" },
  { id: "settings", label: "Channel & API", description: "Channel ID, API key, and sync" },
];
const inputClass = "h-10 rounded-xl border bg-background px-3 text-sm";

export default async function AdminYouTubePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requirePermission("youtube.manage");
  await connectToDatabase();
  const { tab: requestedTab } = await searchParams;
  const activeTab: VideoTab = requestedTab === "channel" || requestedTab === "settings" ? requestedTab : "added";
  const [state, channels, videos, manualVideos] = await Promise.all([
    YouTubeSyncState.findOne({ key: "youtube" }).select("+apiKey").lean().exec(),
    YouTubeChannel.find({ deletedAt: null }).sort({ priority: -1, createdAt: 1 }).lean().exec(),
    YouTubeVideo.find({ deletedAt: null }).sort({ publishedAt: -1 }).limit(200).populate("channel", "title youtubeChannelId").lean().exec(),
    ManualYouTubeVideo.find({ deletedAt: null }).sort({ publishedAt: -1 }).limit(500).lean().exec(),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const requestsUsed = state?.quotaDay === today ? state.apiRequestsToday : 0;
  const env = getServerEnv();

  return (
    <section className="mx-auto w-full max-w-7xl space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border bg-gradient-to-r from-red-500/10 via-card to-card p-6 sm:p-8">
        <div><p className="text-xs font-bold uppercase tracking-[.18em] text-red-600">Video studio</p><h1 className="mt-2 text-3xl font-black">YouTube videos</h1><p className="mt-2 max-w-2xl text-sm text-muted-foreground">Manage editorial picks, channel imports, and YouTube API settings in one place.</p></div>
        {activeTab === "added" ? <Link href="/admin/videos?tab=added#add-video" className="inline-flex h-11 items-center gap-2 rounded-xl bg-red-600 px-5 text-sm font-bold text-white shadow-sm hover:bg-red-700"><Video size={17} /> Add video</Link> : activeTab === "channel" ? <form action={syncYouTubeNow}><button className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground"><Play size={16} /> Sync channel</button></form> : null}
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Metric label="Manual videos" value={manualVideos.length} /><Metric label="Channel videos" value={videos.length} /><Metric label="Active channels" value={channels.filter((item) => item.isActive).length} /><Metric label="API requests today" value={`${requestsUsed} / 9,000`} /></div>

      <nav aria-label="Video management tabs" className="grid gap-2 rounded-2xl border bg-card p-2 sm:grid-cols-3">
        {tabs.map((tab) => <Link key={tab.id} href={`/admin/videos?tab=${tab.id}`} className={`rounded-xl px-4 py-3 transition ${activeTab === tab.id ? "bg-primary text-primary-foreground shadow-sm" : "hover:bg-secondary"}`}><span className="block text-sm font-bold">{tab.label}</span><span className={`mt-0.5 block text-xs ${activeTab === tab.id ? "text-primary-foreground/75" : "text-muted-foreground"}`}>{tab.description}</span></Link>)}
      </nav>

      {activeTab === "added" ? <>
        <section id="add-video" className="scroll-mt-6 rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
          <div className="mb-5"><p className="text-xs font-bold uppercase tracking-wider text-primary">Editorial picks</p><h2 className="mt-1 text-xl font-black">Add a YouTube video</h2><p className="mt-1 text-sm text-muted-foreground">Paste a YouTube URL or iframe. The dashboard safely extracts the video ID and embeds it from YouTube.</p></div>
          <form action={addManualYouTubeVideo} className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-semibold sm:col-span-2">YouTube URL or iframe<textarea className="min-h-24 rounded-xl border bg-background px-3 py-2 font-mono text-xs" name="videoInput" maxLength={4000} placeholder="https://www.youtube.com/watch?v=…" required /></label>
            <Field label="Video title" name="title" required /><Field label="Bangla title (optional)" name="titleBn" />
            <label className="grid gap-1.5 text-sm font-semibold sm:col-span-2">Description<textarea className="min-h-20 rounded-xl border bg-background px-3 py-2 text-sm" name="description" maxLength={5000} rows={3} /></label>
            <button className="w-fit rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground">Add to video library</button>
          </form>
        </section>
        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7"><div className="mb-4 flex items-end justify-between gap-3"><div><h2 className="text-xl font-black">Added videos</h2><p className="mt-1 text-sm text-muted-foreground">Manually selected videos shown alongside channel videos.</p></div><span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold">{manualVideos.length}</span></div>
          {manualVideos.length ? <div className="divide-y">{manualVideos.map((video) => <article key={video._id.toString()} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="flex min-w-0 items-center gap-3"><img alt="" className="aspect-video w-28 rounded-lg bg-secondary object-cover" src={video.thumbnailUrl} /><div className="min-w-0"><p className="truncate font-bold">{video.titleBn || video.title}</p><p className="text-xs text-muted-foreground">{video.youtubeVideoId} · {video.isActive ? "Visible" : "Hidden"}</p></div></div><div className="flex gap-2"><form action={setManualYouTubeVideoActive.bind(null, video._id.toString(), !video.isActive)}><button className="rounded-lg border px-3 py-2 text-xs font-bold">{video.isActive ? "Hide" : "Show"}</button></form><a className="rounded-lg border px-3 py-2 text-xs font-bold" href={`/videos/${video.youtubeVideoId}`} target="_blank" rel="noreferrer">Preview</a><form action={deleteManualYouTubeVideo.bind(null, video._id.toString())}><button className="rounded-lg border border-destructive/30 px-3 py-2 text-xs font-bold text-destructive">Remove</button></form></div></article>)}</div> : <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No manual videos yet. Add a YouTube video above.</p>}
        </section>
      </> : null}

      {activeTab === "channel" ? <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7"><div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-primary">Synced feed</p><h2 className="mt-1 text-xl font-black">YouTube channel videos</h2><p className="mt-1 text-sm text-muted-foreground">Feature or hide synchronized videos without removing them from the channel.</p></div><div className="text-right text-xs text-muted-foreground">Last sync<br /><strong className="text-foreground">{state?.lastSyncedAt ? formatDate(state.lastSyncedAt) : "Never"}</strong></div></div>
        {state?.lastError ? <p className="mb-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-700">Sync error: {state.lastError}</p> : null}
        {videos.length ? <div className="divide-y">{videos.map((video) => { const channel = video.channel && typeof video.channel === "object" ? video.channel as { title?: string; youtubeChannelId?: string } : null; return <article key={video._id.toString()} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="flex min-w-0 items-center gap-3"><img alt="" className="aspect-video w-28 rounded-lg bg-secondary object-cover" src={video.thumbnailUrl} /><div className="min-w-0"><p className="line-clamp-2 font-bold">{video.titleBn || video.title}</p><p className="mt-1 text-xs text-muted-foreground">{channel?.title ?? "Unknown channel"} · {video.youtubeVideoId}{video.isAvailable === false ? " · unavailable" : ""}</p></div></div><div className="flex flex-wrap gap-2"><form action={setYouTubeVideoState.bind(null, video._id.toString(), video.isFeatured ? "unfeatured" : "featured")}><button className="rounded-lg border px-3 py-2 text-xs font-bold">{video.isFeatured ? "Unfeature" : "Feature"}</button></form><form action={setYouTubeVideoState.bind(null, video._id.toString(), video.isActive ? "inactive" : "active")}><button className="rounded-lg border px-3 py-2 text-xs font-bold" disabled={!video.isActive && video.isAvailable === false}>{video.isActive ? "Hide" : "Show"}</button></form><Link className="rounded-lg border px-3 py-2 text-xs font-bold" href={`/videos/${video.youtubeVideoId}`}>Public page</Link></div></article>; })}</div> : <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No videos synchronized. Check channel settings and run a sync.</p>}
      </section> : null}

      {activeTab === "settings" ? <div className="space-y-5">
        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7"><div className="mb-5 flex items-start gap-3"><span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary"><Settings2 size={20} /></span><div><h2 className="text-xl font-black">Featured channel and API</h2><p className="mt-1 text-sm text-muted-foreground">The channel feeds the homepage marquee and all-videos page. API keys are stored server-side.</p></div></div><p className="mb-4 rounded-xl bg-secondary/60 p-3 text-xs text-muted-foreground">API key status: <strong className="text-foreground">{state?.apiKey || env.YOUTUBE_API_KEY ? "Configured" : "Not configured"}</strong>. RSS discovery can work without a key.</p>
          <form action={saveYouTubeSourceSettings} className="grid gap-4 sm:grid-cols-2"><Field label="YOUTUBE_CHANNEL_ID" name="channelId" defaultValue={state?.featuredChannelId ?? env.YOUTUBE_CHANNEL_ID ?? ""} required /><label className="grid gap-1.5 text-sm font-semibold">YOUTUBE_API_KEY<input autoComplete="new-password" className={inputClass} name="apiKey" placeholder="Paste a key to add or replace" type="password" /></label><label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="clearApiKey" />Remove the saved API key</label><button className="w-fit rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground sm:col-span-2">Save channel and API settings</button></form>
        </section>
        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7"><div className="mb-4"><h2 className="text-xl font-black">Synchronization</h2><p className="mt-1 text-sm text-muted-foreground">Refresh schedules and control the automatic sync interval.</p></div>{state?.lastError ? <p className="mb-3 text-sm text-red-700">Last error: {state.lastError}</p> : null}<form action={updateYouTubeSyncSettings} className="flex flex-wrap items-end gap-4"><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={state?.enabled ?? true} />Automatic sync enabled</label><label className="grid gap-1 text-sm">Interval in minutes<input className={inputClass} name="syncIntervalMinutes" type="number" min={15} max={1440} defaultValue={state?.syncIntervalMinutes ?? 60} required /></label><button className="h-10 rounded-xl border px-4 text-sm font-bold">Save sync settings</button></form><p className="mt-4 text-xs text-muted-foreground">Schedule <code>/api/cron/youtube</code> with <code>Authorization: Bearer CRON_SECRET</code>.</p></section>
        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7"><h2 className="text-xl font-black">Add another channel</h2><form action={addYouTubeChannel} className="mt-4 grid gap-4 sm:grid-cols-2"><Field label="Channel ID (UC…)" name="youtubeChannelId" required /><Field label="Display name (optional)" name="title" /><Field label="Priority" name="priority" type="number" defaultValue={0} /><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked />Enable channel sync</label><button className="w-fit rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground">Add channel</button></form></section>
        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7"><h2 className="text-xl font-black">Configured channels</h2>{channels.length ? <div className="mt-4 space-y-4">{channels.map((channel) => <article key={channel._id.toString()} className="rounded-xl border p-4"><form action={updateYouTubeChannel.bind(null, channel._id.toString())} className="grid gap-3 sm:grid-cols-2"><Field label="Channel title" name="title" defaultValue={channel.title} required /><Field label="Bangla title" name="titleBn" defaultValue={channel.titleBn ?? ""} /><Field label="Priority" name="priority" type="number" defaultValue={channel.priority} /><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={channel.isActive} />Enabled</label><label className="grid gap-1 text-sm sm:col-span-2">Description<textarea className="rounded-xl border bg-background px-3 py-2 text-sm" name="description" defaultValue={channel.description ?? ""} rows={2} maxLength={5000} /></label><button className="w-fit rounded-xl border px-4 py-2 text-sm font-bold">Save channel</button></form><div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3"><span className="text-xs text-muted-foreground">{channel.youtubeChannelId} · {channel.lastSyncedAt ? `synced ${formatDate(channel.lastSyncedAt)}` : "not synced"}{channel.lastError ? ` · ${channel.lastError}` : ""}</span><div className="flex gap-2"><Link className="rounded-lg border px-3 py-2 text-xs font-bold" href={`/videos?channel=${encodeURIComponent(channel.youtubeChannelId)}`}>Public videos</Link><form action={deleteYouTubeChannel.bind(null, channel._id.toString())}><button className="rounded-lg border border-destructive/30 px-3 py-2 text-xs font-bold text-destructive">Remove channel</button></form></div></div></article>)}</div> : <p className="mt-3 text-sm text-muted-foreground">No channels configured.</p>}</section>
      </div> : null}
    </section>
  );
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return <article className="rounded-2xl border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-black">{value}</p></article>;
}

function Field({ label, name, defaultValue, type = "text", required = false }: { label: string; name: string; defaultValue?: string | number; type?: string; required?: boolean }) {
  return <label className="grid gap-1.5 text-sm font-semibold">{label}<input className={inputClass} name={name} type={type} defaultValue={defaultValue} required={required} /></label>;
}

function formatDate(value: Date | string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(value));
}
