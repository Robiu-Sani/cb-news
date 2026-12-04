import { AdvertisementCarousel } from "@/components/public/advertisement-carousel";
import { getPublicAdvertisements } from "@/lib/advertisements/service";

export async function HomepageAdvertisement() {
  let items: Awaited<ReturnType<typeof getPublicAdvertisements>>["items"] = [];
  try {
    const result = await getPublicAdvertisements({
      placement: "homepage-banner-carousel",
      pathname: "/",
    });
    items = result.items;
  } catch (error) {
    console.error("[advertisements] Unable to render homepage carousel", error);
  }
  return <AdvertisementCarousel items={items} />;
}
