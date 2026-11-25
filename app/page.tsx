import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Blocks,
  Database,
  FileText,
  Fingerprint,
  Image,
  Radio,
  ShieldCheck,
} from "lucide-react";

const foundation = [
  {
    icon: Database,
    name: "MongoDB",
    description: "Reusable Mongoose connection and typed article model.",
    state: "Ready to configure",
  },
  {
    icon: Fingerprint,
    name: "Clerk",
    description: "Central authentication and role checks for server code.",
    state: "Ready to configure",
  },
  {
    icon: Image,
    name: "Cloudinary",
    description: "Server-side media integration, kept out of the browser.",
    state: "Ready to configure",
  },
  {
    icon: Radio,
    name: "Editorial data",
    description: "Environment slots for news, video, and market providers.",
    state: "Not connected",
  },
];

const architecture = [
  {
    number: "01",
    title: "One application",
    description:
      "Reader experiences, newsroom tools, and API routes share one Next.js App Router project.",
    icon: Blocks,
  },
  {
    number: "02",
    title: "Server-first foundations",
    description:
      "Secrets and provider clients stay on the server; request data is validated at the boundary.",
    icon: ShieldCheck,
  },
  {
    number: "03",
    title: "Built to grow",
    description:
      "Reusable UI primitives, typed models, and shared configuration make the next phase easier.",
    icon: FileText,
  },
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-6 sm:px-10 lg:px-14">
        <Link
          href="/"
          className="flex items-center gap-3"
          aria-label="Code Biruni home"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-primary text-sm font-bold tracking-tight text-primary-foreground">
            CB
          </span>
          <span className="text-sm font-semibold tracking-[0.12em]">
            CODE BIRUNI
          </span>
        </Link>
        <a
          href="#foundation"
          className="hidden items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground sm:flex"
        >
          Project foundation <ArrowDownRight aria-hidden="true" size={16} />
        </a>
        <span className="rounded-full border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
          PHASE 01
        </span>
      </header>

      <section className="mx-auto grid w-full max-w-7xl items-center gap-14 px-6 pb-24 pt-12 sm:px-10 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20 lg:px-14 lg:pb-32 lg:pt-24">
        <div className="relative z-10">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border bg-card px-3.5 py-2 text-xs font-medium text-muted-foreground shadow-sm">
            <span className="size-1.5 rounded-full bg-primary" />
            A newsroom, built for what comes next
          </div>
          <h1 className="max-w-3xl text-5xl font-semibold leading-[1.05] tracking-[-0.055em] sm:text-6xl lg:text-7xl">
            Stories start with a{" "}
            <span className="font-serif font-normal italic text-primary">
              stronger
            </span>{" "}
            foundation.
          </h1>
          <p className="mt-7 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
            Code Biruni is a single, full-stack newsroom taking shape. The
            application foundation is in place; editorial data and external
            services will appear when they are genuinely connected.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <a
              href="#foundation"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition-transform hover:-translate-y-0.5"
            >
              Explore the foundation
              <ArrowRight aria-hidden="true" size={16} />
            </a>
            <a
              href="#architecture"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border bg-card px-5 text-sm font-semibold transition-colors hover:bg-secondary"
            >
              How it is built
              <ArrowDownRight aria-hidden="true" size={16} />
            </a>
          </div>
          <div className="mt-12 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex -space-x-2">
              <span className="grid size-8 place-items-center rounded-full border-2 border-background bg-secondary text-[10px] font-bold text-foreground">
                N
              </span>
              <span className="grid size-8 place-items-center rounded-full border-2 border-background bg-primary/15 text-[10px] font-bold text-primary">
                JS
              </span>
              <span className="grid size-8 place-items-center rounded-full border-2 border-background bg-secondary text-[10px] font-bold text-foreground">
                DB
              </span>
            </span>
            <span>Next.js · TypeScript · MongoDB</span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-xl lg:ml-auto">
          <div
            aria-hidden="true"
            className="absolute -right-14 -top-14 size-56 rounded-full bg-primary/10 blur-3xl"
          />
          <div className="relative rotate-1 rounded-[2rem] border bg-card p-3 shadow-[0_35px_100px_-45px_rgba(47,45,38,0.35)]">
            <div className="overflow-hidden rounded-[1.4rem] border bg-background">
              <div className="flex items-center justify-between border-b px-5 py-4">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-primary" />
                  <span className="text-[11px] font-semibold tracking-[0.16em]">
                    THE NEWSROOM
                  </span>
                </div>
                <span className="text-[10px] tracking-wide text-muted-foreground">
                  FOUNDATION / 001
                </span>
              </div>
              <div className="p-6 sm:p-8">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold tracking-[0.18em] text-primary">
                    THE FIRST EDITION
                  </span>
                  <span className="rounded-full bg-secondary px-2.5 py-1 text-[10px] text-muted-foreground">
                    IN PROGRESS
                  </span>
                </div>
                <h2 className="mt-9 max-w-sm font-serif text-4xl leading-[1.08] tracking-[-0.04em] sm:text-5xl">
                  A clearer view of the stories ahead.
                </h2>
                <p className="mt-4 max-w-sm text-sm leading-6 text-muted-foreground">
                  Thoughtful reporting begins with a dependable place to
                  publish, organize, and discover it.
                </p>
                <div className="mt-9 flex items-end justify-between border-t pt-5">
                  <div>
                    <p className="text-[10px] font-semibold tracking-[0.16em] text-muted-foreground">
                      BUILT WITH INTENTION
                    </p>
                    <p className="mt-1 text-sm font-medium">
                      One newsroom. One project.
                    </p>
                  </div>
                  <span className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground">
                    <ArrowUpRight aria-hidden="true" size={18} />
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-3 border-t">
                {[
                  ["APP", "Next.js"],
                  ["DATA", "MongoDB"],
                  ["DESIGN", "shadcn/ui"],
                ].map(([label, value]) => (
                  <div
                    className="border-r px-4 py-4 last:border-r-0 sm:px-6"
                    key={label}
                  >
                    <p className="text-[9px] font-semibold tracking-[0.15em] text-muted-foreground">
                      {label}
                    </p>
                    <p className="mt-1 text-xs font-medium">{value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="absolute -bottom-7 -left-7 hidden rounded-2xl border bg-card px-4 py-3 shadow-lg sm:block">
            <p className="text-[10px] font-semibold tracking-[0.12em] text-muted-foreground">
              CONNECTED SERVICES
            </p>
            <p className="mt-1 text-sm font-semibold">Configure when ready</p>
          </div>
        </div>
      </section>

      <section
        className="border-y bg-card/60"
        id="foundation"
        aria-labelledby="foundation-heading"
      >
        <div className="mx-auto max-w-7xl px-6 py-20 sm:px-10 lg:px-14 lg:py-24">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-primary">
                THE FOUNDATION
              </p>
              <h2
                className="mt-3 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl"
                id="foundation-heading"
              >
                Ready for the newsroom.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-muted-foreground">
              Integrations are prepared in code, not represented as connected.
              Add credentials locally to enable each service.
            </p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {foundation.map(({ icon: Icon, name, description, state }) => (
              <article
                className="group rounded-2xl border bg-card p-5 transition-transform hover:-translate-y-1"
                key={name}
              >
                <div className="flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-xl bg-secondary text-foreground">
                    <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
                  </span>
                  <span className="text-[10px] font-medium text-muted-foreground">
                    {state}
                  </span>
                </div>
                <h3 className="mt-6 text-base font-semibold">{name}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        className="mx-auto max-w-7xl px-6 py-20 sm:px-10 lg:px-14 lg:py-24"
        id="architecture"
        aria-labelledby="architecture-heading"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.18em] text-primary">
            MADE TO WORK TOGETHER
          </p>
          <h2
            className="mt-3 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl"
            id="architecture-heading"
          >
            A considered start.
          </h2>
          <p className="mt-4 text-sm leading-6 text-muted-foreground sm:text-base">
            A strong product is more than its first screen. The project is
            structured to keep the reader experience clear and the application
            reliable as it grows.
          </p>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {architecture.map(({ number, title, description, icon: Icon }) => (
            <article
              className="rounded-2xl border bg-card p-6 sm:p-7"
              key={number}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-widest text-primary">
                  {number}
                </span>
                <Icon
                  aria-hidden="true"
                  className="text-muted-foreground"
                  size={19}
                  strokeWidth={1.7}
                />
              </div>
              <h3 className="mt-8 text-lg font-semibold tracking-tight">
                {title}
              </h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {description}
              </p>
            </article>
          ))}
        </div>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-6 py-7 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-10 lg:px-14">
          <span>CODE BIRUNI NEWS PORTAL</span>
          <span>Phase 01 · Project foundation</span>
        </div>
      </footer>
    </main>
  );
}
