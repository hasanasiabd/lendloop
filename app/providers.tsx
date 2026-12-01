"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexReactClient, ConvexProvider } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import type { ReactNode } from "react";

/** True once Clerk keys are present in the environment. */
export const HAS_CLERK = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
);

/** True once the Convex URL is present in the environment. */
export const HAS_CONVEX = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

const convex = new ConvexReactClient(
  process.env.NEXT_PUBLIC_CONVEX_URL ?? "https://placeholder.convex.cloud",
);

/**
 * Wires Clerk + Convex together. When Clerk keys are missing (before the
 * owner sets up their free Clerk account) the app still renders with a
 * plain Convex provider so the public page can build and load — sign-in
 * buttons render a setup hint instead of Clerk components.
 */
export function Providers({ children }: { children: ReactNode }) {
  if (!HAS_CLERK) {
    return <ConvexProvider client={convex}>{children}</ConvexProvider>;
  }
  return (
    <ClerkProvider>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        {children}
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
