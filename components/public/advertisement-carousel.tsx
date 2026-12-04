"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import { AdvertisementImpression } from "@/components/public/advertisement-impression";

type CarouselAdvertisement = {
  id: string;
  title: string;
  description?: string;
  imageUrl?: string;
  altText?: string;
  advertiserName?: string;
  isHouse: boolean;
  clickUrl: string;
  impressionToken: string;
};

export function AdvertisementCarousel({
  items,
  width = 1180,
  height = 200,
  placement = "homepage-banner-carousel",
  emptyLabel = "",
}: {
  items: CarouselAdvertisement[];
  width?: number;
  height?: number;
  placement?: string;
  emptyLabel?: string;
}) {
  const imageItems = items.filter((item) => Boolean(item.imageUrl));
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (imageItems.length < 2) return;
    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % imageItems.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [imageItems.length]);

  if (!imageItems.length) {
    if (!emptyLabel) return null;
    return (
      <aside className="mx-auto my-8 flex w-full items-center justify-center rounded-xl border border-dashed bg-card px-4 text-center" style={{ maxWidth: width, height }}>
        <Link className="text-sm font-medium text-muted-foreground transition hover:text-primary" href="/advertisement-policy">
          {emptyLabel}
        </Link>
      </aside>
    );
  }

  const activeItem = imageItems[activeIndex] ?? imageItems[0];

  return (
    <aside
      aria-label={`${placement} advertisements`}
      className="mx-auto my-4 w-full"
      data-ad-placement={placement}
    >
      <div className="relative w-full overflow-hidden rounded-xl border bg-card" style={{ maxWidth: width, height }}>
        <a
          aria-label={`${activeItem.isHouse ? "Promotion" : "Advertisement"}: ${activeItem.title}`}
          className="absolute inset-0 flex items-center justify-center overflow-hidden"
          href={activeItem.clickUrl}
          rel="nofollow sponsored noreferrer"
          target="_blank"
        >
          {activeItem.imageUrl ? (
            <Image
              alt={activeItem.altText || activeItem.title}
              className="h-full w-full object-cover"
              height={height}
              src={activeItem.imageUrl}
              unoptimized
              width={width}
              priority
            />
          ) : (
            <span className="px-4 text-center font-semibold">{activeItem.title}</span>
          )}
          <span className="absolute right-2 top-2 rounded bg-background/90 px-2 py-1 text-[10px] font-semibold">
            {activeItem.isHouse ? "Promotion" : activeItem.advertiserName ?? "Advertisement"}
          </span>
        </a>
        <AdvertisementImpression key={activeItem.id} token={activeItem.impressionToken} />
        {imageItems.length > 1 ? (
          <div aria-label="Choose advertisement" className="absolute inset-x-0 bottom-2 z-10 flex justify-center gap-1.5">
            {imageItems.map((item, index) => (
              <button
                aria-label={`Show advertisement ${index + 1}: ${item.title}`}
                aria-pressed={index === activeIndex}
                className={`h-2 rounded-full transition-all ${index === activeIndex ? "w-6 bg-white shadow" : "w-2 bg-white/60 shadow hover:bg-white"}`}
                key={item.id}
                onClick={() => setActiveIndex(index)}
                type="button"
              />
            ))}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
