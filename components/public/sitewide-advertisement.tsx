import { AdvertisementCarousel } from "@/components/public/advertisement-carousel";
import { getPublicAdvertisements } from "@/lib/advertisements/service";

export async function SitewideAdvertisement() {
  let items: Awaited<ReturnType<typeof getPublicAdvertisements>>["items"] = [];
  try {
    const result = await getPublicAdvertisements({
      placement: "sitewide-banner-carousel",
      pathname: "/",
    });
    items = result.items;
  } catch (error) {
    console.error("[advertisements] Unable to render sitewide banner carousel", error);
  }

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 sm:px-6">
      <AdvertisementCarousel
        height={100}
        items={items}
        placement="sitewide-banner-carousel"
        width={1180}
      />
    </div>
  );
}
