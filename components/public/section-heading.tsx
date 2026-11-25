import Link from "next/link";

export function SectionHeading({ title, href }: { title: string; href?: string }) {
  return (
    <div className="mb-5 flex items-center justify-between border-b-2 border-primary">
      <h2 className="border-b-2 border-primary pb-2 pr-4 text-xl font-black">{title}</h2>
      {href ? <Link className="mb-1 text-xs font-bold text-muted-foreground hover:text-primary" href={href}>আরও</Link> : null}
    </div>
  );
}
