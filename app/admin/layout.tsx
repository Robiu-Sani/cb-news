import Link from "next/link";

export default function AdminRootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-screen bg-background">
      {children}
      <nav className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 gap-1 rounded-full border bg-card p-1 shadow-lg">
        <Link className="rounded-full px-4 py-2 text-sm hover:bg-secondary" href="/">Site</Link>
        <Link className="rounded-full px-4 py-2 text-sm hover:bg-secondary" href="/admin">Dashboard</Link>
        <Link className="rounded-full px-4 py-2 text-sm hover:bg-secondary" href="/admin/profile">Profile</Link>
      </nav>
    </div>
  );
}
