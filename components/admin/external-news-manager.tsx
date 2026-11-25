"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import type { ExternalNewsProviderStatus } from "@/lib/external-news/service";

export function ExternalNewsManager({
  providers,
}: {
  providers: ExternalNewsProviderStatus[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submitAction(payload: Record<string, unknown>) {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/admin/external-news", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const reason =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "The request failed.";
        throw new Error(reason);
      }

      if (
        typeof result === "object" &&
        result !== null &&
        "result" in result &&
        typeof result.result === "object" &&
        result.result !== null &&
        "insertedCount" in result.result &&
        typeof result.result.insertedCount === "number"
      ) {
        setMessage(
          `Fetch complete: ${result.result.insertedCount} new articles saved.`,
        );
      } else {
        setMessage("Settings and cache updated.");
      }
      router.refresh();
    } catch (requestError) {
      router.refresh();
      setError(
        requestError instanceof Error
          ? requestError.message
          : "The request failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Provider requests run from this dashboard, the protected cron route,
          or a shared, throttled cache-miss fetch when a visitor asks for more.
          Normal page loads use cached articles only.
        </p>
        <Button
          disabled={busy}
          onClick={() => void submitAction({ action: "clear-expired" })}
          variant="outline"
        >
          Clear expired cache
        </Button>
      </div>

      {providers.map((provider) => (
        <article className="rounded-2xl border bg-card p-5 sm:p-6" key={provider.key}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold">{provider.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {provider.isConfigured
                  ? provider.enabled
                    ? "Enabled"
                    : "Disabled"
                  : "Not configured"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={busy || !provider.isConfigured || !provider.enabled}
                onClick={() =>
                  void submitAction({
                    action: "fetch",
                    provider: provider.key,
                  })
                }
                variant="outline"
              >
                Manual fetch
              </Button>
              <Button
                disabled={
                  busy ||
                  !provider.isConfigured ||
                  !provider.enabled ||
                  !provider.hasMore
                }
                onClick={() =>
                  void submitAction({
                    action: "next",
                    provider: provider.key,
                  })
                }
              >
                Fetch next 10
              </Button>
            </div>
          </div>

          <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg bg-secondary/60 p-3">
              <dt className="text-xs text-muted-foreground">Daily quota</dt>
              <dd className="mt-1 font-semibold">
                {provider.dailyQuota === null
                  ? "No provider credit limit"
                  : `${provider.dailyQuota} credits`}
              </dd>
            </div>
            <div className="rounded-lg bg-secondary/60 p-3">
              <dt className="text-xs text-muted-foreground">
                Requests / credits today
              </dt>
              <dd className="mt-1 font-semibold">
                {provider.requestsToday} requests ·{" "}
                {provider.creditsUsedToday} credits
              </dd>
            </div>
            <div className="rounded-lg bg-secondary/60 p-3">
              <dt className="text-xs text-muted-foreground">
                Estimated remaining
              </dt>
              <dd className="mt-1 font-semibold">
                {provider.remainingCredits === null
                  ? "Unlimited"
                  : `${provider.remainingCredits} credits`}
              </dd>
            </div>
            <div className="rounded-lg bg-secondary/60 p-3">
              <dt className="text-xs text-muted-foreground">Cached articles</dt>
              <dd className="mt-1 font-semibold">
                {provider.cachedArticleCount}
              </dd>
            </div>
            <div className="rounded-lg bg-secondary/60 p-3">
              <dt className="text-xs text-muted-foreground">Last fetch</dt>
              <dd className="mt-1 font-semibold">
                {provider.lastFetchedAt
                  ? new Date(provider.lastFetchedAt).toLocaleString()
                  : "Never"}
              </dd>
            </div>
            <div className="rounded-lg bg-secondary/60 p-3">
              <dt className="text-xs text-muted-foreground">
                Earliest cache expiry
              </dt>
              <dd className="mt-1 font-semibold">
                {provider.cacheExpiresAt
                  ? new Date(provider.cacheExpiresAt).toLocaleString()
                  : "No active cache"}
              </dd>
            </div>
            <div className="rounded-lg bg-secondary/60 p-3">
              <dt className="text-xs text-muted-foreground">Next page</dt>
              <dd className="mt-1 font-semibold">
                {provider.hasMore ? "Available" : "No more pages"}
              </dd>
            </div>
          </dl>

          {provider.lastError ? (
            <p className="mt-4 rounded-lg border border-destructive/40 p-3 text-sm text-destructive">
              Last error: {provider.lastError}
            </p>
          ) : null}

          <form
            className="mt-5 grid items-end gap-3 border-t pt-5 sm:grid-cols-2 lg:grid-cols-4"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const quotaValue = form.get("dailyQuota");
              void submitAction({
                action: "settings",
                provider: provider.key,
                settings: {
                  enabled: form.get("enabled") === "on",
                  dailyQuota:
                    provider.dailyQuota === null
                      ? null
                      : Number(quotaValue),
                  cacheTtlDays: Number(form.get("cacheTtlDays")),
                },
              });
            }}
          >
            <label className="flex h-10 items-center gap-2 text-sm">
              <input
                defaultChecked={provider.enabled}
                name="enabled"
                type="checkbox"
              />
              Provider enabled
            </label>
            {provider.dailyQuota !== null ? (
              <label className="grid gap-1 text-xs text-muted-foreground">
                Daily credit limit (max 200)
                <input
                  className="h-10 rounded-lg border bg-background px-3 text-sm text-foreground"
                  defaultValue={provider.dailyQuota}
                  max={200}
                  min={1}
                  name="dailyQuota"
                  required
                  type="number"
                />
              </label>
            ) : null}
            <label className="grid gap-1 text-xs text-muted-foreground">
              Cache TTL (3–7 days)
              <input
                className="h-10 rounded-lg border bg-background px-3 text-sm text-foreground"
                defaultValue={provider.cacheTtlDays}
                max={7}
                min={3}
                name="cacheTtlDays"
                required
                type="number"
              />
            </label>
            <Button disabled={busy} type="submit" variant="outline">
              Save provider settings
            </Button>
          </form>
        </article>
      ))}

      {message ? (
        <p className="text-sm text-primary" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
