import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignInPage() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4 py-10">
      <Suspense fallback={<p className="text-zinc-500">Loading sign-in…</p>}>
        <SignIn />
      </Suspense>
    </main>
  );
}
