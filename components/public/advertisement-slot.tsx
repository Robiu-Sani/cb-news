import Image from "next/image";

import { AdvertisementImpression } from "@/components/public/advertisement-impression";
import { getPublicAdvertisements } from "@/lib/advertisements/service";
import { APP_NAME } from "@/lib/branding";

export async function AdvertisementSlot({
  placement,
  pathname,
  categoryId,
  className = "",
}: {
  placement: string;
  pathname: string;
  categoryId?: string;
  className?: string;
}) {
  let result: Awaited<ReturnType<typeof getPublicAdvertisements>>;
  try {
    result = await getPublicAdvertisements({ placement, pathname, categoryId });
  } catch (error) {
    console.error(`[advertisements] Unable to render placement "${placement}"`, error);
    return null;
  }
  const slot = result.slot;
  if (!slot || result.items.length === 0) return null;

  return (
    <aside
      aria-label={slot.displayName}
      className={`mx-auto w-full ${className}`}
      data-ad-placement={placement}
    >
      <div
        className="grid gap-3"
        style={{
          gridTemplateColumns: `repeat(${Math.min(result.items.length, slot.maxActiveAds)}, minmax(0, 1fr))`,
        }}
      >
        {result.items.map((item) => (
          <div
            className="relative mx-auto w-full max-w-full overflow-hidden rounded border bg-card"
            key={item.id}
            style={{
              aspectRatio: `${slot.recommendedWidth} / ${slot.recommendedHeight}`,
              maxHeight: `${slot.recommendedHeight}px`,
            }}
          >
            <a
              aria-label={`${item.isHouse ? `${APP_NAME} promotion` : "Advertisement"}: ${item.title}`}
              className="absolute inset-0 flex h-full w-full flex-col overflow-hidden"
              href={item.clickUrl}
              rel="nofollow sponsored noreferrer"
              target="_blank"
            >
              {item.imageUrl ? (
                <Image
                  alt={item.altText || item.title}
                  className="h-full w-full object-cover"
                  height={slot.recommendedHeight}
                  src={item.imageUrl}
                  unoptimized
                  width={slot.recommendedWidth}
                />
              ) : (
                <div className="grid h-full place-items-center px-5 py-4 text-center">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-primary">
                      {item.isHouse ? APP_NAME : "বিজ্ঞাপন"}
                    </p>
                    <h2 className="mt-2 line-clamp-2 font-bold">{item.title}</h2>
                    {item.description ? (
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                        {item.description}
                      </p>
                    ) : null}
                  </div>
                </div>
              )}
              {item.imageUrl && item.description ? (
                <span className="absolute inset-x-0 bottom-0 line-clamp-2 bg-black/70 px-3 py-2 text-sm text-white">
                  {item.description}
                </span>
              ) : null}
              <span className="absolute right-2 top-2 rounded bg-background/90 px-2 py-1 text-[10px] font-semibold text-foreground">
                {item.isHouse
                  ? APP_NAME
                  : item.type === "sponsored-content"
                    ? `স্পন্সরড · ${item.advertiserName ?? "বিজ্ঞাপন"}`
                    : item.advertiserName ?? "বিজ্ঞাপন"}
              </span>
            </a>
            <AdvertisementImpression token={item.impressionToken} />
          </div>
        ))}
      </div>
    </aside>
  );
}
