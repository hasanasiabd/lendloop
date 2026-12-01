import { v } from "convex/values";
import {
  internalMutation,
  mutation,
  query,
} from "./_generated/server";
import {
  getProfile,
  requireAdmin,
  requireIdentity,
} from "./lib/helpers";

/** My profile, or null when not signed in / not yet created. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    return await getProfile(ctx, identity.subject);
  },
});

/**
 * Create my profile on first sign-in (called from the client after Clerk
 * signs the user in). New users are role "user"; admins are promoted
 * separately (see setRole).
 */
export const ensureProfile = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await requireIdentity(ctx);
    const existing = await getProfile(ctx, identity.subject);
    if (existing) return existing._id;
    return await ctx.db.insert("users", {
      clerkId: identity.subject,
      email: identity.email,
      name: identity.name,
      role: "user",
      trustedLender: false,
      createdAt: Date.now(),
    });
  },
});

/** Admin: list every user (for the Trusted Lender controls). */
export const listAll = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("users").order("desc").take(200);
  },
});

/** Admin: mark a lender as a "Trusted Lender" (or remove the badge). */
export const setTrustedLender = mutation({
  args: { clerkId: v.string(), trusted: v.boolean() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const user = await getProfile(ctx, args.clerkId);
    if (!user) throw new Error("User not found");
    await ctx.db.patch(user._id, { trustedLender: args.trusted });
  },
});

/**
 * Promote a user to admin / demote back to user.
 * Internal on purpose: run it from the Convex CLI / dashboard, never from
 * the app UI — otherwise anyone could promote themselves.
 *   npx convex run users:setRole '{"clerkId": "user_...", "role": "admin"}'
 */
export const setRole = internalMutation({
  args: {
    clerkId: v.string(),
    role: v.union(v.literal("admin"), v.literal("user")),
  },
  handler: async (ctx, args) => {
    const user = await getProfile(ctx, args.clerkId);
    if (!user) throw new Error("User not found — sign in once first");
    await ctx.db.patch(user._id, { role: args.role });
  },
});
