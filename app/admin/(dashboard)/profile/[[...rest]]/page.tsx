import { UserProfile } from "@clerk/nextjs";

export default function AdminProfilePage() {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-12 pb-28">
      <UserProfile routing="path" path="/admin/profile" />
    </main>
  );
}
