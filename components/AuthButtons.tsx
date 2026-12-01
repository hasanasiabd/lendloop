"use client";

import { SignInButton, SignedIn, SignedOut, UserButton } from "@clerk/nextjs";
import { HAS_CLERK } from "../app/providers";

/** Header auth area. Degrades to a setup hint when Clerk is not configured. */
export function AuthButtons() {
  if (!HAS_CLERK) {
    return (
      <span
        className="rounded-full border border-zinc-300 px-3 py-1.5 text-sm text-zinc-500"
        title="Add Clerk keys to .env.local to enable sign-in (see README)"
      >
        Sign-in not configured yet
      </span>
    );
  }
  return (
    <>
      <SignedOut>
        <SignInButton mode="modal">
          <button className="cursor-pointer rounded-full bg-emerald-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-700">
            Sign in
          </button>
        </SignInButton>
      </SignedOut>
      <SignedIn>
        <UserButton />
      </SignedIn>
    </>
  );
}
