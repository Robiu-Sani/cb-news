"use client";

import { useEffect, useState } from "react";

const topics = [
  { id: "breaking-news", label: "Breaking news" },
  { id: "sports-alerts", label: "Sports alerts" },
  { id: "new-videos", label: "New videos" },
  { id: "announcements", label: "Important announcements" },
] as const;

function decodeApplicationKey(value: string) {
  const padded = value + "=".repeat((4 - (value.length % 4)) % 4);
  const decoded = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
}

export function PushNotificationSettings({ publicKey }: { publicKey: string }) {
  const [selected, setSelected] = useState<string[]>(["breaking-news"]);
  const [subscribed, setSubscribed] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .getRegistration()
      .then(async (registration) => {
        if (registration) {
          setSubscribed(Boolean(await registration.pushManager.getSubscription()));
        }
      })
      .catch((error: unknown) => {
        console.error("[push] Unable to inspect notification subscription", error);
      });
  }, []);

  if (
    !publicKey ||
    typeof Notification === "undefined" ||
    typeof window === "undefined" ||
    !("PushManager" in window)
  ) {
    return null;
  }

  async function manageSubscription() {
    setBusy(true);
    setMessage("");
    try {
      if (!selected.length) throw new Error("Choose at least one notification topic.");
      if (!("serviceWorker" in navigator)) {
        throw new Error("This browser does not support service workers.");
      }
      if (subscribed) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (!registration) throw new Error("Push service worker is not available.");
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          const response = await fetch("/api/public/push-subscriptions", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: subscription.endpoint }),
          });
          if (!response.ok) throw new Error("Unable to remove the server subscription.");
          await subscription.unsubscribe();
        }
        setSubscribed(false);
        setMessage("Notifications are disabled for this device.");
        return;
      }
      if (Notification.permission === "denied") {
        throw new Error("Notifications are blocked in browser settings.");
      }
      const permission =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();
      if (permission !== "granted") {
        setMessage("Notification permission was not granted.");
        return;
      }
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) throw new Error("Reload after the site service worker is installed.");
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeApplicationKey(publicKey),
      });
      const response = await fetch("/api/public/push-subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: subscription.toJSON(),
          topics: selected,
        }),
      });
      if (!response.ok) {
        await subscription.unsubscribe();
        throw new Error("Unable to save this device's notification preferences.");
      }
      setSubscribed(true);
      setMessage("Notification preferences saved for this device.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update notifications.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-5 border-t pt-4">
      <h2 className="font-bold">News alerts</h2>
      <div className="mt-2 grid gap-2 text-xs text-muted-foreground">
        {topics.map((topic) => (
          <label className="flex items-center gap-2" key={topic.id}>
            <input
              checked={selected.includes(topic.id)}
              disabled={subscribed || busy}
              onChange={(event) => {
                const checked = event.currentTarget.checked;
                setSelected((current) =>
                  checked
                    ? [...current, topic.id]
                    : current.filter((value) => value !== topic.id),
                );
              }}
              type="checkbox"
            />
            {topic.label}
          </label>
        ))}
      </div>
      <button
        className="mt-3 rounded border px-3 py-2 text-xs font-semibold"
        disabled={busy}
        onClick={manageSubscription}
        type="button"
      >
        {busy ? "Saving…" : subscribed ? "Disable notifications" : "Enable notifications"}
      </button>
      <p className="mt-2 text-xs" aria-live="polite">{message}</p>
    </section>
  );
}
