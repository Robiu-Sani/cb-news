"use client";

import { useState } from "react";

type SocialPlatform = "facebook" | "instagram" | "linkedin" | "x";

function SocialIcon({ platform }: { platform: SocialPlatform | "share" }) {
  if (platform === "facebook") {
    return (
      <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24">
        <path fill="currentColor" d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V10H7.3v3h2.8v8h3.4Z" />
      </svg>
    );
  }
  if (platform === "instagram") {
    return (
      <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24">
        <rect height="16" rx="4.5" stroke="currentColor" strokeWidth="1.8" width="16" x="4" y="4" />
        <circle cx="12" cy="12" r="3.7" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="17.5" cy="6.8" fill="currentColor" r="1" />
      </svg>
    );
  }
  if (platform === "linkedin") {
    return (
      <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24">
        <path fill="currentColor" d="M6.5 8.2a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6ZM5 9.5h3v9H5v-9Zm5 0h2.9v1.2h.1c.4-.7 1.4-1.5 2.9-1.5 3.1 0 3.7 2 3.7 4.5v4.8h-3v-4.3c0-1 0-2.3-1.5-2.3s-1.8 1.1-1.8 2.2v4.4h-3v-9Z" />
      </svg>
    );
  }
  if (platform === "x") {
    return (
      <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24">
        <path fill="currentColor" d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.8 5.7 22H2.5l7.3-8.4L1.8 2h6.5l4.5 6.7L18.9 2Zm-1.1 18h1.7L7.2 3.9H5.4L17.8 20Z" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24">
      <circle cx="18" cy="5" r="3" stroke="currentColor" strokeWidth="2" />
      <circle cx="6" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
      <circle cx="18" cy="19" r="3" stroke="currentColor" strokeWidth="2" />
      <path d="m8.7 10.6 6.6-4.2m-6.6 7 6.6 4.2" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function ShareNewsButton({ title }: { title: string }) {
  const [message, setMessage] = useState("");

  async function share() {
    setMessage("");
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setMessage("সংবাদের লিংক কপি হয়েছে।");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setMessage("শেয়ার করা যায়নি। লিংকটি ব্রাউজার থেকে কপি করুন।");
    }
  }

  async function shareTo(platform: SocialPlatform) {
    const url = window.location.href;
    const encodedUrl = encodeURIComponent(url);
    const encodedTitle = encodeURIComponent(title);
    const shareUrls: Record<Exclude<SocialPlatform, "instagram">, string> = {
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      x: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`,
    };

    setMessage("");
    if (platform === "instagram") {
      window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
      try {
        await navigator.clipboard.writeText(url);
        setMessage("লিংক কপি হয়েছে। Instagram-এ পেস্ট করে শেয়ার করুন।");
      } catch {
        setMessage("লিংক কপি করা যায়নি। Instagram-এ গিয়ে লিংকটি কপি করুন।");
      }
      return;
    }

    window.open(shareUrls[platform], "_blank", "noopener,noreferrer");
  }

  return (
    <div className="inline-flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="সামাজিক মাধ্যমে শেয়ার করুন">
        {(["facebook", "instagram", "linkedin", "x"] as const).map((platform) => (
          <button
            aria-label={`${platform} এ শেয়ার করুন`}
            className="grid h-10 w-10 place-items-center rounded border border-blue-200 text-blue-700 transition-colors hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950"
            key={platform}
            onClick={() => void shareTo(platform)}
            title={`${platform} এ শেয়ার করুন`}
            type="button"
          >
            <SocialIcon platform={platform} />
          </button>
        ))}
        <button
          className="inline-flex h-10 items-center gap-2 rounded border border-blue-200 px-4 text-sm font-bold text-blue-700 transition-colors hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950"
          onClick={() => void share()}
          type="button"
        >
          <SocialIcon platform="share" />
          শেয়ার
        </button>
      </div>
      {message ? <span className="text-xs text-muted-foreground" role="status">{message}</span> : null}
    </div>
  );
}
