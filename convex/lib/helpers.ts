import type {
  GenericMutationCtx,
  GenericQueryCtx,
} from "convex/server";
import type { DataModel } from "../_generated/dataModel";

/** Typed Convex contexts for helpers (convex/server exports Generic*Ctx). */
export type QueryCtx = GenericQueryCtx<DataModel>;
export type MutationCtx = GenericMutationCtx<DataModel>;

/** HMAC-SHA256 hex digest using Web Crypto (available in Convex actions). */
export async function hmacSha256Hex(
  secret: string,
  message: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(message),
  );
  return [...new Uint8Array(sig)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Constant-time-ish string comparison for signatures (avoids early exit). */
export function signaturesEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export type Profile = {
  _id: string;
  clerkId: string;
  role: "admin" | "user";
  trustedLender: boolean;
};

/** Throws when there is no signed-in Convex identity. */
export async function requireIdentity(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Not signed in");
  return identity;
}

/** Returns the caller's profile, or null when they have never signed in. */
export async function getProfile(
  ctx: QueryCtx | MutationCtx,
  clerkId: string,
) {
  return await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.eq("clerkId", clerkId))
    .unique();
}

/** Throws unless the caller has a profile (created on first sign-in). */
export async function requireProfile(ctx: QueryCtx | MutationCtx) {
  const identity = await requireIdentity(ctx);
  const profile = await getProfile(ctx, identity.subject);
  if (!profile) {
    throw new Error(
      "Profile not found — sign in once so users.ensureProfile can create it",
    );
  }
  return profile;
}

/** Throws unless the caller is an admin. RBAC is enforced here, in Convex. */
export async function requireAdmin(ctx: QueryCtx | MutationCtx) {
  const profile = await requireProfile(ctx);
  if (profile.role !== "admin") throw new Error("Admin only");
  return profile;
}
