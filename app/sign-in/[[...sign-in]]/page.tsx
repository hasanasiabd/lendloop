import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";

/**
 * Checked here, not imported from providers.tsx: providers.tsx is a client
 * module, and a server component that imports a value from it gets a client
 * reference proxy (always truthy) instead of the real boolean.
 */
const HAS_CLERK = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
);

export default function SignInPage() {
  if (!HAS_CLERK) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10">
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Sign-in is not configured yet — add your Clerk keys to{" "}
          <code>.env.local</code> (see README).
        </p>
      </main>
    );
  }
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4 py-10">
      <Suspense fallback={<p className="text-zinc-500">Loading sign-in…</p>}>
        <SignIn />
      </Suspense>
    </main>
  );
}
