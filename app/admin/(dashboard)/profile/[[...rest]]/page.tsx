import { logoutAction } from "@/app/auth-actions";

export default function AdminProfilePage() {
  return (
    <main className="mx-auto grid min-h-[60vh] max-w-3xl place-items-center px-4 py-12 pb-28">
      <form action={logoutAction}>
        <button className="rounded border px-5 py-3" type="submit">Sign out</button>
      </form>
    </main>
  );
}
