"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import type { ExternalNewsProviderStatus } from "@/lib/external-news/service";
import type { ExternalNewsListItem } from "@/repositories/external-news";

interface Stats {
  totalStored: number;
  maximumStorage: number;
  remainingStorage: number;
  storageUsagePercentage: number;
  lastSuccessfulSync: string | null;
  todaysApiRequests: number;
  dailyRequestLimit: number;
  remainingApiRequests: number;
  nextScheduledSync: string | null;
  lastSyncStatus: string;
  lastApiError: string | null;
}

export function ExternalNewsManager({
  providers,
}: {
  providers: ExternalNewsProviderStatus[];
}) {
  const provider = providers[0];
  const [stats, setStats] = useState<Stats | null>(null);
  const [items, setItems] = useState<ExternalNewsListItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [source, setSource] = useState("");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refreshData = useCallback(async (requestPage = 1) => {
    const params = new URLSearchParams({
      page: String(requestPage),
      limit: "30",
      ...(search ? { search } : {}),
      ...(category ? { category } : {}),
      ...(source ? { source } : {}),
      ...(date ? { from: `${date}T00:00:00.000Z`, to: `${date}T23:59:59.999Z` } : {}),
    });
    const [statsResponse, listResponse] = await Promise.all([
      fetch("/api/public/external-news/stats", { cache: "no-store" }),
      fetch(`/api/public/external-news?${params}`, { cache: "no-store" }),
    ]);
    if (statsResponse.ok) setStats(await statsResponse.json());
    if (listResponse.ok) {
      const result = await listResponse.json() as {
        items: ExternalNewsListItem[];
        page: number;
        totalPages: number;
      };
      setItems(result.items);
      setPage(result.page);
      setTotalPages(result.totalPages);
    }
  }, [category, date, search, source]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshData(1);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshData]);

  async function sync(mode: "refresh" | "next" = "refresh") {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/admin/external-news", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const reason =
          payload && typeof payload === "object" && "error" in payload
            ? String(payload.error)
            : "Synchronization failed.";
        throw new Error(reason);
      }
      const result =
        payload && typeof payload === "object" && "result" in payload
          ? payload.result
          : null;
      const skipped =
        result && typeof result === "object" && "skipped" in result
          ? result.skipped
          : null;
      setMessage(
        skipped === "already-running"
          ? "Another synchronization is running; the cached news remains available."
          : skipped === "minimum-interval"
            ? "The latest cache is still within the configured refresh interval."
            : "External news synchronization completed.",
      );
      await refreshData(1);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Synchronization failed.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(articleId: string) {
    if (!window.confirm("Delete this cached external article?")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/admin/external-news?articleId=${encodeURIComponent(articleId)}`,
        { method: "DELETE" },
      );
      if (!response.ok) throw new Error("Unable to delete the cached article.");
      setMessage("Cached article deleted.");
      await refreshData(page);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to delete the article.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded border bg-card p-4"><p className="text-xs text-muted-foreground">Cached news</p><p className="mt-1 text-2xl font-bold">{stats?.totalStored ?? 0}</p></div>
        <div className="rounded border bg-card p-4"><p className="text-xs text-muted-foreground">Storage usage</p><p className="mt-1 text-2xl font-bold">{Math.round(stats?.storageUsagePercentage ?? 0)}%</p><p className="mt-1 text-xs text-muted-foreground">Max {stats?.maximumStorage ?? 2000}</p></div>
        <div className="rounded border bg-card p-4"><p className="text-xs text-muted-foreground">API requests today</p><p className="mt-1 text-2xl font-bold">{stats?.todaysApiRequests ?? 0}</p><p className="mt-1 text-xs text-muted-foreground">{stats?.remainingApiRequests ?? 190} remaining</p></div>
        <div className="rounded border bg-card p-4"><p className="text-xs text-muted-foreground">Last sync</p><p className="mt-1 text-sm font-semibold">{stats?.lastSuccessfulSync ? new Date(stats.lastSuccessfulSync).toLocaleString() : "Never"}</p><p className="mt-1 text-xs text-muted-foreground">{stats?.lastSyncStatus ?? "never"}{stats?.nextScheduledSync ? ` · next eligible ${new Date(stats.nextScheduledSync).toLocaleString()}` : ""}</p></div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded border bg-card p-4">
        <div>
          <p className="font-semibold">{provider?.name ?? "NewsData.io"}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {provider?.isConfigured ? "Configured" : "NEWSDATA_API_KEY is not configured"}
          </p>
        </div>
        <Button disabled={busy || !provider?.isConfigured} onClick={() => void sync("refresh")}>
          {busy ? "Syncing…" : "Sync Now"}
        </Button>
      </div>

      {stats?.lastApiError ? <p className="rounded border border-destructive/40 p-3 text-sm text-destructive">{stats.lastApiError}</p> : null}
      {message ? <p className="text-sm text-primary" role="status">{message}</p> : null}
      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <input className="h-10 rounded border bg-card px-3 text-sm" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search articles" />
        <input className="h-10 rounded border bg-card px-3 text-sm" maxLength={100} value={category} onChange={(event) => setCategory(event.target.value)} placeholder="Category" />
        <input className="h-10 rounded border bg-card px-3 text-sm" maxLength={160} value={source} onChange={(event) => setSource(event.target.value)} placeholder="Source" />
        <input aria-label="Published date filter" className="h-10 rounded border bg-card px-3 text-sm" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </div>

      <div className="overflow-x-auto rounded border">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="border-b bg-secondary/50">
            <tr><th className="p-3">Thumbnail</th><th className="p-3">Title</th><th className="p-3">Source</th><th className="p-3">Category</th><th className="p-3">Published</th><th className="p-3">Fetched</th><th className="p-3">Article ID</th><th className="p-3">Actions</th></tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr className="border-b last:border-0" key={item.articleId}>
                <td className="p-3">{item.imageUrl ? (
                  // Publisher image hosts are dynamic; keep these admin thumbnails unoptimized.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt="" className="h-12 w-16 rounded object-cover" src={item.imageUrl} />
                ) : "—"}</td>
                <td className="max-w-xs p-3 font-semibold">{item.title}</td>
                <td className="p-3">{item.sourceName ?? "—"}</td>
                <td className="p-3">{item.category.slice(0, 3).join(", ") || "—"}</td>
                <td className="p-3">{item.pubDate ? new Date(item.pubDate).toLocaleString() : "—"}</td>
                <td className="p-3">{new Date(item.fetchedAt).toLocaleString()}</td>
                <td className="max-w-[180px] truncate p-3">{item.articleId}</td>
                <td className="p-3">
                  <div className="flex gap-2">
                    <a className="text-primary underline" href={`/external-news/${encodeURIComponent(item.articleId)}`} target="_blank">View</a>
                    <button className="text-destructive" disabled={busy} onClick={() => void remove(item.articleId)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between">
        <Button variant="outline" disabled={busy || page <= 1} onClick={() => void refreshData(page - 1)}>Previous</Button>
        <span className="text-sm text-muted-foreground">Page {page} of {Math.max(1, totalPages)}</span>
        <Button variant="outline" disabled={busy || page >= totalPages} onClick={() => void refreshData(page + 1)}>Next</Button>
      </div>
    </div>
  );
}
