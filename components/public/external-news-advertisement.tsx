import { AdvertisementCarousel } from "@/components/public/advertisement-carousel";
import { getPublicAdvertisements } from "@/lib/advertisements/service";

export async function ExternalNewsAdvertisement() {
  let items: Awaited<ReturnType<typeof getPublicAdvertisements>>["items"] = [];
  try {
    const result = await getPublicAdvertisements({
      placement: "external-news-banner-carousel",
      pathname: "/external-news",
    });
    items = result.items;
  } catch (error) {
    console.error("[advertisements] Unable to render external news carousel", error);
  }
  return (
    <AdvertisementCarousel
      emptyLabel=""
      height={100}
      items={items}
      placement="external-news-banner-carousel"
      width={500}
    />
  );
}
