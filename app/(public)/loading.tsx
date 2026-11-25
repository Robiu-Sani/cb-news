export default function PublicLoading() {
  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6">
      <div className="h-8 w-48 animate-pulse rounded bg-secondary" />
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div className="overflow-hidden rounded-xl border" key={index}>
            <div className="aspect-[16/10] animate-pulse bg-secondary" />
            <div className="space-y-3 p-4">
              <div className="h-4 w-20 animate-pulse rounded bg-secondary" />
              <div className="h-5 w-full animate-pulse rounded bg-secondary" />
              <div className="h-5 w-3/4 animate-pulse rounded bg-secondary" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
