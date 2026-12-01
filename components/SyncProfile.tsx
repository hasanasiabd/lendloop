"use client";

import { useUser } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import { useEffect, useRef } from "react";
import { api } from "../convex/_generated/api";
import { HAS_CLERK } from "../app/providers";

/**
 * Creates the Convex profile (role "user") the first time a Clerk user
 * signs in. Renders nothing. Only active when Clerk is configured.
 */
export function SyncProfile() {
  if (!HAS_CLERK) return null;
  return <SyncProfileInner />;
}

function SyncProfileInner() {
  const { user, isLoaded } = useUser();
  const ensureProfile = useMutation(api.users.ensureProfile);
  const done = useRef(false);

  useEffect(() => {
    if (isLoaded && user && !done.current) {
      done.current = true;
      ensureProfile({}).catch(() => {
        done.current = false;
      });
    }
  }, [isLoaded, user, ensureProfile]);

  return null;
}
