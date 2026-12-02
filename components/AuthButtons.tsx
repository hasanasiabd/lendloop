"use client";

import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import { HAS_CLERK } from "../app/providers";

/**
 * Header auth area. Degrades to a setup hint when Clerk is not configured.
 * The "onAccent" variant is for use on the emerald hero panel, where an
 * emerald button would be invisible — it renders white with emerald text.
 */
export function AuthButtons({
  variant = "default",
}: {
  variant?: "default" | "onAccent";
}) {
  if (!HAS_CLERK) {
    return (
      <span
        className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400"
        title="Add Clerk keys to .env.local to enable sign-in (see README)"
      >
        Sign-in not configured yet
      </span>
    );
  }
  return (
    <>
      <Show when="signed-out">
        <SignInButton mode="modal">
          <button
            className={
              variant === "onAccent"
                ? "cursor-pointer rounded-lg bg-white px-4 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
                : "cursor-pointer rounded-lg bg-emerald-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-800"
            }
          >
            Sign in
          </button>
        </SignInButton>
      </Show>
      <Show when="signed-in">
        <UserButton />
      </Show>
    </>
  );
}
