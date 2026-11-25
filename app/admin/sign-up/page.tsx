import { SignUp } from "@clerk/nextjs";

export default function AdminSignUpPage() {
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-md">
        <SignUp routing="path" path="/admin/sign-up" signInUrl="/admin/login" forceRedirectUrl="/admin" />
      </div>
    </main>
  );
}
