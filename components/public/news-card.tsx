import Image from "next/image";
import Link from "next/link";

type NewsCardItem = {
  _id?: unknown;
  title: string;
  titleBn?: string;
  slug: string;
  description?: string;
  featuredImage?: string;
  publishedAt?: Date | string;
  views?: number;
  category?: unknown;
};

export function NewsCard({
  item,
  featured = false,
}: {
  item: NewsCardItem;
  featured?: boolean;
}) {
  const title = item.titleBn ?? item.title;
  const category =
    item.category && typeof item.category === "object"
      ? (item.category as { nameBn?: string; name?: string; slug?: string })
      : null;
  const date = item.publishedAt
    ? new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.publishedAt))
    : "";

  return (
    <article className={featured ? "group" : "group grid grid-cols-[112px_1fr] gap-3 border-b pb-4 sm:grid-cols-[150px_1fr]"}>
      {item.featuredImage ? (
        <Link href={`/news/${item.slug}`} className={featured ? "relative block aspect-[16/10] overflow-hidden rounded-lg" : "relative block aspect-[4/3] overflow-hidden rounded-lg"}>
          <Image src={item.featuredImage} alt="" fill sizes={featured ? "(max-width: 768px) 100vw, 50vw" : "(max-width: 768px) 112px, 150px"} className="object-cover transition-transform duration-300 group-hover:scale-[1.02]" />
        </Link>
      ) : (
        <Link href={`/news/${item.slug}`} className={featured ? "grid aspect-[16/10] place-items-center rounded-lg bg-secondary text-sm text-muted-foreground" : "grid aspect-[4/3] place-items-center rounded-lg bg-secondary text-xs text-muted-foreground"}>
          ছবি নেই
        </Link>
      )}
      <div className={featured ? "mt-4" : "min-w-0"}>
        {category ? (
          <Link href={`/category/${category.slug}`} className="text-xs font-bold text-primary">
            {category.nameBn ?? category.name}
          </Link>
        ) : null}
        <h2 className={featured ? "mt-2 text-2xl font-black leading-tight sm:text-3xl" : "mt-1 text-base font-bold leading-[1.35] sm:text-lg"}>
          <Link className="hover:text-primary" href={`/news/${item.slug}`}>{title}</Link>
        </h2>
        {featured && item.description ? <p className="mt-3 line-clamp-2 text-sm leading-6 text-muted-foreground">{item.description}</p> : null}
        <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
          {date ? <time>{date}</time> : null}
          {typeof item.views === "number" ? <span>· {item.views.toLocaleString("bn-BD")} বার পঠিত</span> : null}
        </div>
      </div>
    </article>
  );
}
