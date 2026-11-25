import Link from "next/link";

import {
  addYouTubeChannel,
  deleteYouTubeChannel,
  setYouTubeVideoState,
  syncYouTubeNow,
  updateYouTubeChannel,
  updateYouTubeSyncSettings,
} from "@/app/admin/youtube-actions";
import { requirePermission } from "@/lib/clerk";
import { connectToDatabase } from "@/lib/mongodb";
import { YouTubeChannel } from "@/models/youtube-channel";
import { YouTubeSyncState } from "@/models/youtube-sync-state";
import { YouTubeVideo } from "@/models/youtube-video";

export default async function AdminYouTubePage() {
  await requirePermission("youtube.manage");
  await connectToDatabase();
  const [state, channels, videos] = await Promise.all([
    YouTubeSyncState.findOne({ key: "youtube" }).lean().exec(),
    YouTubeChannel.find({ deletedAt: null })
      .sort({ priority: -1, createdAt: 1 })
      .lean()
      .exec(),
    YouTubeVideo.find({ deletedAt: null })
      .sort({ publishedAt: -1 })
      .limit(100)
      .populate("channel", "title youtubeChannelId")
      .lean()
      .exec(),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const requestsUsed = state?.quotaDay === today ? state.apiRequestsToday : 0;

  return (
    <section className="mx-auto w-full max-w-6xl">
      <header className="mb-6">
        <p className="text-xs font-semibold tracking-[0.18em] text-primary">
          VIDEO MANAGEMENT
        </p>
        <h1 className="mt-2 text-3xl font-semibold">YouTube channels</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          RSS discovers recent videos without consuming Data API quota. The API
          refreshes video metadata at most once per 25 days; stale metadata is
          hidden and cleared by day 30. Videos are embedded from YouTube and are
          never downloaded or rehosted. Keep public feeds limited to channels
          owned by the same content owner.
        </p>
      </header>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatusCard label="Daily API request budget" value={`${requestsUsed} / 9,000`} />
        <StatusCard label="Estimated remaining today" value={String(Math.max(0, 9000 - requestsUsed))} />
        <StatusCard label="Enabled channels" value={String(channels.filter((channel) => channel.isActive).length)} />
        <StatusCard label="Stored videos" value={String(videos.length)} />
        <StatusCard
          label="Last sync"
          value={state?.lastSyncedAt ? formatDate(state.lastSyncedAt) : "Never"}
        />
      </div>

      <section className="mb-6 rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold">Synchronization settings</h2>
        {state?.lastError ? (
          <p className="mt-2 text-sm text-red-700">Last error: {state.lastError}</p>
        ) : null}
        <form action={updateYouTubeSyncSettings} className="mt-4 flex flex-wrap items-end gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="enabled" defaultChecked={state?.enabled ?? true} />
            Automatic synchronization enabled
          </label>
          <label className="grid gap-1 text-sm">
            Sync interval (15–1440 minutes)
            <input
              className="rounded-md border bg-background px-3 py-2"
              name="syncIntervalMinutes"
              type="number"
              min={15}
              max={1440}
              defaultValue={state?.syncIntervalMinutes ?? 60}
              required
            />
          </label>
          <button className="rounded-md border px-4 py-2 text-sm">Save settings</button>
        </form>
        <form action={syncYouTubeNow} className="mt-4">
          <button className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
            Synchronize now
          </button>
        </form>
        <p className="mt-3 text-xs text-muted-foreground">
          Schedule <code>/api/cron/youtube</code> with{" "}
          <code>Authorization: Bearer CRON_SECRET</code>. The route enforces the
          configured interval and a MongoDB lock.
        </p>
      </section>

      <section className="mb-6 rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold">Add channel</h2>
        <form action={addYouTubeChannel} className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="YouTube channel ID (UC…)" name="youtubeChannelId" required />
          <Field label="Display name (optional)" name="title" />
          <Field label="Priority" name="priority" type="number" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="isActive" defaultChecked />
            Enable synchronization
          </label>
          <button className="w-fit rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
            Add channel
          </button>
        </form>
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-xl font-semibold">Configured channels</h2>
        {channels.length ? (
          <div className="space-y-4">
            {channels.map((channel) => (
              <article className="rounded-xl border bg-card p-5" key={channel._id.toString()}>
                <form action={updateYouTubeChannel.bind(null, channel._id.toString())} className="grid gap-3 sm:grid-cols-2">
                  <Field label="Channel title" name="title" defaultValue={channel.title} required />
                  <Field label="Bengali title" name="titleBn" defaultValue={channel.titleBn ?? ""} />
                  <Field label="Priority" name="priority" type="number" defaultValue={channel.priority} />
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="isActive" defaultChecked={channel.isActive} />
                    Enabled
                  </label>
                  <label className="grid gap-1 text-sm sm:col-span-2">
                    Description
                    <textarea
                      className="rounded-md border bg-background px-3 py-2"
                      name="description"
                      defaultValue={channel.description ?? ""}
                      maxLength={5000}
                      rows={2}
                    />
                  </label>
                  <button className="w-fit rounded-md border px-3 py-2 text-sm">Save channel</button>
                </form>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <span className="text-xs text-muted-foreground">
                    {channel.youtubeChannelId}
                    {channel.lastSyncedAt ? ` · synced ${formatDate(channel.lastSyncedAt)}` : " · never synced"}
                    {channel.lastError ? ` · error: ${channel.lastError}` : ""}
                  </span>
                  <form action={deleteYouTubeChannel.bind(null, channel._id.toString())}>
                    <button className="rounded-md border px-3 py-2 text-sm text-red-700">
                      Remove channel
                    </button>
                  </form>
                  <Link
                    className="rounded-md border px-3 py-2 text-sm"
                    href={`/videos?channel=${encodeURIComponent(channel.youtubeChannelId)}`}
                  >
                    View public videos
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border p-5 text-sm text-muted-foreground">
            No channels configured.
          </p>
        )}
      </section>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold">Recent videos</h2>
        {videos.length ? (
          <div className="mt-4 divide-y">
            {videos.map((video) => {
              const channel =
                video.channel && typeof video.channel === "object"
                  ? (video.channel as { title?: string })
                  : null;
              return (
                <article className="flex flex-wrap items-center justify-between gap-3 py-3" key={video._id.toString()}>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{video.titleBn ?? video.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {channel?.title ?? "Unknown channel"} · {video.youtubeVideoId}
                      {video.isAvailable === false ? " · unavailable" : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <form action={setYouTubeVideoState.bind(null, video._id.toString(), video.isFeatured ? "unfeatured" : "featured")}>
                      <button className="rounded-md border px-3 py-2 text-xs">
                        {video.isFeatured ? "Unfeature" : "Feature"}
                      </button>
                    </form>
                    <form action={setYouTubeVideoState.bind(null, video._id.toString(), video.isActive ? "inactive" : "active")}>
                      <button className="rounded-md border px-3 py-2 text-xs" disabled={!video.isActive && video.isAvailable === false}>
                        {video.isActive ? "Hide" : "Show"}
                      </button>
                    </form>
                    <Link className="rounded-md border px-3 py-2 text-xs" href={`/videos/${video.youtubeVideoId}`}>
                      Public page
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">No videos synchronized yet.</p>
        )}
      </section>
    </section>
  );
}

function StatusCard({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-xl border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-semibold">{value}</p>
    </article>
  );
}

function Field({
  label,
  name,
  defaultValue,
  type = "text",
  required = false,
}: {
  label: string;
  name: string;
  defaultValue?: string | number;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="grid gap-1 text-sm">
      {label}
      <input
        className="rounded-md border bg-background px-3 py-2"
        name={name}
        type={type}
        defaultValue={defaultValue}
        required={required}
      />
    </label>
  );
}

function formatDate(value: Date | string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));
}
