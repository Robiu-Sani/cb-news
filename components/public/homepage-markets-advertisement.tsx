import { AdvertisementCarousel } from "@/components/public/advertisement-carousel";
import { getPublicAdvertisements } from "@/lib/advertisements/service";

export async function HomepageMarketsAdvertisement() {
  let items: Awaited<ReturnType<typeof getPublicAdvertisements>>["items"] = [];
  try {
    const result = await getPublicAdvertisements({
      placement: "before-gold-dollar-carousel",
      pathname: "/",
    });
    items = result.items;
  } catch (error) {
    console.error("[advertisements] Unable to render pre-markets carousel", error);
  }

  return (
    <div className="my-8">
      <AdvertisementCarousel
        height={180}
        items={items}
        placement="before-gold-dollar-carousel"
        width={1180}
      />
    </div>
  );
}
