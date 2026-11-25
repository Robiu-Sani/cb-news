import { SignIn } from "@clerk/nextjs";

export default function AdminLoginPage() {
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-md">
        <SignIn routing="path" path="/admin/login" signUpUrl="/admin/sign-up" forceRedirectUrl="/admin" />
      </div>
    </main>
  );
}
