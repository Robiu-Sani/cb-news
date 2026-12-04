"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { X } from "lucide-react";

import { AdvertisementImpression } from "@/components/public/advertisement-impression";

interface DialogAdvertisement {
  id: string;
  title: string;
  imageUrl: string;
  altText?: string;
  clickUrl: string;
  impressionToken: string;
}

export function EntryAdvertisementDialog() {
  const pathname = usePathname();
  const [loadedAd, setLoadedAd] = useState<{
    pathname: string;
    item: DialogAdvertisement;
  } | null>(null);
  const [dismissedPath, setDismissedPath] = useState<string | null>(null);
  const advertisement =
    loadedAd?.pathname === pathname && dismissedPath !== pathname
      ? loadedAd.item
      : null;

  useEffect(() => {
    const controller = new AbortController();
    setLoadedAd(null);
    setDismissedPath(null);

    const query = new URLSearchParams({
      slot: "entry-dialog",
      path: pathname,
    });
    void fetch(`/api/public/advertisements?${query}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Advertisement request failed with status ${response.status}`);
        }
        return (await response.json()) as {
          items?: DialogAdvertisement[];
        };
      })
      .then((result) => {
        const item = result.items?.find((candidate) => Boolean(candidate.imageUrl));
        if (item) setLoadedAd({ pathname, item });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        console.error("[advertisements] Unable to load entry dialog", error);
      });

    return () => controller.abort();
  }, [pathname]);

  useEffect(() => {
    if (!advertisement) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDismissedPath(pathname);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [advertisement, pathname]);

  if (!advertisement) return null;

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) setDismissedPath(pathname);
      }}
    >
      <section
        aria-label="Advertisement"
        aria-modal="true"
        className="relative w-full max-w-[760px] overflow-hidden rounded-2xl bg-background shadow-2xl"
        role="dialog"
      >
        <button
          aria-label="Close advertisement"
          className="absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-black/70 text-white transition hover:bg-black"
          onClick={() => setDismissedPath(pathname)}
          type="button"
        >
          <X size={20} />
        </button>
        <a
          aria-label={advertisement.altText || advertisement.title}
          className="relative block h-[min(75vh,480px)] w-full bg-black"
          href={advertisement.clickUrl}
          rel="nofollow sponsored noreferrer"
          target="_blank"
        >
          <Image
            alt={advertisement.altText || advertisement.title}
            className="object-contain"
            fill
            priority
            sizes="(max-width: 760px) 100vw, 760px"
            src={advertisement.imageUrl}
            unoptimized
          />
        </a>
        <AdvertisementImpression token={advertisement.impressionToken} />
      </section>
    </div>
  );
}
