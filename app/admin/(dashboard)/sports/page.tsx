import Link from "next/link";

import {
  clearExpiredSportsCacheAction,
  saveManualSportsMatchAction,
  syncSportsAction,
  updateSportsProviderAction,
} from "@/app/admin/sports-actions";
import { requirePermission } from "@/lib/auth";
import {
  getPublicSportsMatches,
  getSportsProviderStatus,
} from "@/lib/sports/service";
import { SportsMatchSnapshot } from "@/models/sports-match-snapshot";
import { connectToDatabase } from "@/lib/mongodb";

function displayDate(value?: Date | string | null) {
  return value
    ? new Intl.DateTimeFormat("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Dhaka",
      }).format(new Date(value))
    : "Never";
}

export default async function AdminSportsPage() {
  await requirePermission("market.manage");
  const [status, matches] = await Promise.all([
    getSportsProviderStatus(),
    getPublicSportsMatches(),
  ]);
  await connectToDatabase();
  const history = await SportsMatchSnapshot.find()
    .sort({ capturedAt: -1, _id: -1 })
    .limit(30)
    .lean()
    .exec();

  return (
    <section className="mx-auto w-full max-w-6xl">
      <header className="mb-6">
        <p className="text-xs font-semibold tracking-[0.18em] text-primary">
          SPORTS MANAGEMENT
        </p>
        <h1 className="mt-2 text-3xl font-semibold">Sports</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Source-reported schedules, results and scores only. The free provider
          does not offer a dedicated live-score feed; the live label is shown
          only for a recent source-reported in-progress status.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground" href="/admin/news#new-story">Create sports news</Link>
          <Link className="rounded-lg border px-4 py-2 text-sm font-semibold" href="/sports">View public sports page</Link>
        </div>
      </header>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatusCard label="Provider" value={status.providerName} />
        <StatusCard
          label="Daily request budget"
          value={`${status.requestsToday} / ${status.dailyRequestLimit} used`}
        />
        <StatusCard label="Cached events" value={String(status.cachedMatchCount)} />
        <StatusCard label="Last successful sync" value={displayDate(status.lastFetchedAt)} />
      </div>

      <section className="mb-6 rounded border bg-card p-5">
        <h2 className="text-lg font-semibold">Provider settings</h2>
        {status.lastError ? (
          <p className="mt-2 text-sm text-red-700">Last error: {status.lastError}</p>
        ) : null}
        <p className="mt-1 text-sm text-muted-foreground">
          Cached provider data expires after seven days. Scheduled synchronization
          requires a cron caller using <code>CRON_SECRET</code> and{" "}
          <code>/api/cron/sports</code>.
        </p>
        <form action={updateSportsProviderAction} className="mt-4 flex flex-wrap items-end gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="enabled" defaultChecked={status.enabled} />
            Provider enabled
          </label>
          <label className="grid gap-1 text-sm">
            Sync interval (15–240 minutes)
            <input
              className="rounded border bg-background px-3 py-2"
              name="syncIntervalMinutes"
              type="number"
              min={15}
              max={240}
              step={15}
              defaultValue={status.syncIntervalMinutes}
              required
            />
          </label>
          <button className="rounded bg-primary px-4 py-2 text-sm text-primary-foreground">
            Save settings
          </button>
        </form>
        <div className="mt-4 flex flex-wrap gap-3">
          <form action={syncSportsAction}>
            <button className="rounded border px-4 py-2 text-sm">
              Fetch schedule now
            </button>
          </form>
          <form action={clearExpiredSportsCacheAction}>
            <button className="rounded border px-4 py-2 text-sm">
              Clear expired sports cache
            </button>
          </form>
        </div>
      </section>

      <section className="mb-6 rounded border bg-card p-5">
        <h2 className="text-lg font-semibold">Add a manual event</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Manual entries are clearly attributed and are never marked as live by
          the provider integration.
        </p>
        <form action={saveManualSportsMatchAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">
            Sport
            <select className="rounded border bg-background px-3 py-2" name="sport">
              <option value="cricket">Cricket</option>
              <option value="football">Football</option>
              <option value="tennis">Tennis</option>
              <option value="other">Other</option>
            </select>
          </label>
          <Field label="Event name" name="eventName" required />
          <Field label="Tournament / league" name="league" required />
          <Field label="Home / first team" name="homeTeam" required />
          <Field label="Away / second team" name="awayTeam" required />
          <Field label="Home / first team score" name="homeScore" />
          <Field label="Away / second team score" name="awayScore" />
          <Field label="Source-reported status" name="sourceStatus" />
          <Field label="Venue" name="venue" />
          <Field label="Source name" name="sourceName" required />
          <Field label="Source URL" name="sourceUrl" type="url" />
          <Field label="Start time" name="startsAt" type="datetime-local" required />
          <button className="w-fit rounded bg-primary px-4 py-2 text-sm text-primary-foreground">
            Add manual event
          </button>
        </form>
      </section>

      <section className="mb-6 rounded border bg-card p-5">
        <h2 className="text-lg font-semibold">Upcoming events and recent results</h2>
        {matches.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="p-2">Event</th>
                  <th className="p-2">Status / score</th>
                  <th className="p-2">Provider</th>
                  <th className="p-2">Updated</th>
                </tr>
              </thead>
              <tbody>
                {matches.map((match) => (
                  <tr key={`${match.provider}-${match.providerEventId}`} className="border-b">
                    <td className="p-2">
                      {match.eventName}
                      <span className="block text-xs text-muted-foreground">
                        {match.league} · {displayDate(match.startsAt)}
                      </span>
                    </td>
                    <td className="p-2">
                      {match.homeScore ?? "—"} – {match.awayScore ?? "—"}
                      <span className="block text-xs text-muted-foreground">
                        {match.sourceStatus ?? "Status not supplied"}
                      </span>
                    </td>
                    <td className="p-2">{match.sourceName}</td>
                    <td className="p-2">{displayDate(match.fetchedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            No current source or manually entered events.
          </p>
        )}
      </section>

      <section className="rounded border bg-card p-5">
        <h2 className="text-lg font-semibold">Score/status history</h2>
        {history.length ? (
          <ul className="mt-3 space-y-2 text-sm">
            {history.map((snapshot) => (
              <li
                key={snapshot._id.toString()}
                className="flex flex-wrap justify-between gap-2 border-t pt-2"
              >
                <span>
                  {snapshot.providerEventId}: {snapshot.homeScore ?? "—"} –{" "}
                  {snapshot.awayScore ?? "—"} · {snapshot.sourceStatus ?? "No status"}
                </span>
                <span className="text-muted-foreground">
                  {displayDate(snapshot.capturedAt)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">No score history yet.</p>
        )}
      </section>
    </section>
  );
}

function StatusCard({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-semibold">{value}</p>
    </article>
  );
}

function Field({
  label,
  name,
  type = "text",
  required = false,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="grid gap-1 text-sm">
      {label}
      <input
        className="rounded border bg-background px-3 py-2"
        name={name}
        type={type}
        required={required}
      />
    </label>
  );
}
