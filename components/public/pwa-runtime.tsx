"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, Download } from "lucide-react";

import { APP_LOGO, APP_NAME, APP_SHORT_NAME } from "@/lib/branding";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const installRequestEvent = "pwa-install-request";
const installUnavailableEvent = "pwa-install-unavailable";
const installErrorEvent = "pwa-install-error";
const installResultEvent = "pwa-install-result";

export function PwaRuntime() {
  const [online, setOnline] = useState(true);
  const [lastOnline, setLastOnline] = useState("");
  const [hasUpdate, setHasUpdate] = useState(false);
  const [cachedAt, setCachedAt] = useState("");
  const [registration, setRegistration] =
    useState<ServiceWorkerRegistration | null>(null);
  const shouldReload = useRef(false);
  const installPrompt = useRef<InstallPromptEvent | null>(null);

  const install = useCallback(async () => {
    const prompt = installPrompt.current;
    if (!prompt) {
      window.dispatchEvent(new Event(installUnavailableEvent));
      return;
    }
    try {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      window.dispatchEvent(new CustomEvent(installResultEvent, { detail: outcome }));
    } catch (error) {
      console.error("[pwa] App install prompt failed", error);
      window.dispatchEvent(new Event(installErrorEvent));
    } finally {
      installPrompt.current = null;
    }
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("code-biruni-last-online") ?? "";
      queueMicrotask(() => setLastOnline(saved));
    } catch (error) {
      console.warn("[pwa] Unable to read the last-online timestamp", error);
    }
    if (!navigator.onLine) {
      queueMicrotask(() => setOnline(false));
    }
    const updateOnline = () => {
      setOnline(true);
      const now = new Date().toISOString();
      setLastOnline(now);
      try {
        localStorage.setItem("code-biruni-last-online", now);
      } catch (error) {
        console.warn("[pwa] Unable to save the last-online timestamp", error);
      }
    };
    const updateOffline = () => setOnline(false);
    const onInstallPrompt = (event: Event) => {
      event.preventDefault();
      installPrompt.current = event as InstallPromptEvent;
    };
    const onInstallRequest = () => {
      void install();
    };
    const onServiceWorkerMessage = (event: MessageEvent) => {
      if (
        event.data?.type === "PWA_CACHE_TIMESTAMP" &&
        typeof event.data.timestamp === "string"
      ) {
        setCachedAt(event.data.timestamp);
      }
    };
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOffline);
    window.addEventListener("beforeinstallprompt", onInstallPrompt);
    window.addEventListener(installRequestEvent, onInstallRequest);
    navigator.serviceWorker?.addEventListener("message", onServiceWorkerMessage);

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      const onControllerChange = () => {
        if (shouldReload.current) window.location.reload();
      };
      navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
      const workerUrl = new URL("/sw.js", window.location.origin);
      workerUrl.searchParams.set("appName", APP_NAME);
      if (APP_LOGO) workerUrl.searchParams.set("appLogo", APP_LOGO);
      navigator.serviceWorker
        .register(workerUrl, { scope: "/" })
        .then((serviceWorkerRegistration) => {
          setRegistration(serviceWorkerRegistration);
          setHasUpdate(Boolean(serviceWorkerRegistration.waiting));
          serviceWorkerRegistration.addEventListener("updatefound", () => {
            const worker = serviceWorkerRegistration.installing;
            if (!worker) return;
            worker.addEventListener("statechange", () => {
              if (
                worker.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                setHasUpdate(true);
              }
            });
          });
        })
        .catch((error: unknown) => {
          console.error("[pwa] Service worker registration failed", error);
        });
      return () => {
        window.removeEventListener("online", updateOnline);
        window.removeEventListener("offline", updateOffline);
        window.removeEventListener("beforeinstallprompt", onInstallPrompt);
        window.removeEventListener(installRequestEvent, onInstallRequest);
        navigator.serviceWorker.removeEventListener("message", onServiceWorkerMessage);
        navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      };
    }

    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOffline);
      window.removeEventListener("beforeinstallprompt", onInstallPrompt);
      window.removeEventListener(installRequestEvent, onInstallRequest);
      navigator.serviceWorker?.removeEventListener("message", onServiceWorkerMessage);
    };
  }, [install]);

  function update() {
    const waiting = registration?.waiting;
    if (!waiting) {
      setHasUpdate(false);
      return;
    }
    waiting.postMessage({ type: "SKIP_WAITING" });
    shouldReload.current = true;
    setHasUpdate(false);
  }

  return (
    <>
      {!online ? (
        <div className="fixed bottom-3 left-3 z-[100] max-w-[calc(100vw-1.5rem)] rounded border bg-card p-3 text-xs shadow-lg" role="status">
          <strong className="block">Offline · cached pages only</strong>
          <span className="text-muted-foreground">
            {cachedAt
              ? `This page cached: ${new Date(cachedAt).toLocaleString()}`
              : `Last online: ${lastOnline ? new Date(lastOnline).toLocaleString() : "not recorded"}`}
          </span>
        </div>
      ) : null}
      {hasUpdate ? (
        <button className="fixed bottom-3 right-3 z-[100] rounded bg-foreground px-4 py-2 text-sm font-semibold text-background shadow-lg" onClick={update} type="button">
          Update available
        </button>
      ) : null}
    </>
  );
}

export function PwaInstallButton({ language }: { language: "bn" | "en" }) {
  const [status, setStatus] = useState("");
  const isBengali = language === "bn";

  useEffect(() => {
    const showUnavailable = () =>
      setStatus(
        isBengali
          ? "ব্রাউজার মেনু থেকে “Install app” বা “Add to Home Screen” নির্বাচন করুন।"
          : "Use your browser menu and choose Install app or Add to Home Screen.",
      );
    const showError = () =>
      setStatus(
        isBengali
          ? "এখন ইনস্টল করা যাচ্ছে না। ব্রাউজার মেনু থেকে চেষ্টা করুন।"
          : "Installation is unavailable right now. Try from your browser menu.",
      );
    const showResult = (event: Event) => {
      const outcome = (event as CustomEvent<"accepted" | "dismissed">).detail;
      setStatus(
        outcome === "accepted"
          ? isBengali
            ? "ইনস্টল অনুরোধ গ্রহণ করা হয়েছে।"
            : "Your install request was accepted."
          : isBengali
            ? "ইনস্টল বাতিল করা হয়েছে।"
            : "Installation was dismissed.",
      );
    };
    window.addEventListener(installUnavailableEvent, showUnavailable);
    window.addEventListener(installErrorEvent, showError);
    window.addEventListener(installResultEvent, showResult);
    return () => {
      window.removeEventListener(installUnavailableEvent, showUnavailable);
      window.removeEventListener(installErrorEvent, showError);
      window.removeEventListener(installResultEvent, showResult);
    };
  }, [isBengali]);

  return (
    <div className="space-y-2">
      <button
        className="group flex w-full max-w-sm items-center gap-3 rounded bg-gradient-to-r from-primary to-primary/80 p-3 text-left text-primary-foreground shadow-lg shadow-primary/20 transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        onClick={() => {
          setStatus("");
          window.dispatchEvent(new Event(installRequestEvent));
        }}
        type="button"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded bg-white/15 ring-1 ring-white/20">
          <Download aria-hidden="true" size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block text-sm font-bold">
            {isBengali
              ? `${APP_SHORT_NAME} অ্যাপ ইনস্টল করুন`
              : `Install ${APP_SHORT_NAME}`}
          </strong>
          <span className="mt-0.5 block text-xs text-primary-foreground/80">
            {isBengali
              ? "দ্রুত ও সহজে খবর পড়ুন"
              : "Get quicker access to the latest news"}
          </span>
        </span>
        <ArrowUpRight
          aria-hidden="true"
          className="shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
          size={18}
        />
      </button>
      {status ? (
        <p aria-live="polite" className="max-w-sm text-xs text-muted-foreground" role="status">
          {status}
        </p>
      ) : null}
    </div>
  );
}
