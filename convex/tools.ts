import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./lib/helpers";
import { requireAdmin, requireProfile } from "./lib/helpers";

/**
 * Public listing: name + category ONLY. No owner details ever leave Convex
 * through this query — the public page is read-only by design.
 */
export const listAvailable = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_status", (q) => q.eq("status", "available"))
      .order("desc")
      .take(100);
    return tools.map((t) => ({ _id: t._id, name: t.name, category: t.category }));
  },
});

/** All tools with availability status (signed-in users only). */
export const listAll = query({
  args: { category: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const profile = await requireProfile(ctx);
    let tools = await ctx.db.query("tools").order("desc").take(200);
    if (args.category) {
      tools = tools.filter((t) => t.category === args.category);
    }
    return tools.map((t) => ({
      _id: t._id,
      name: t.name,
      category: t.category,
      condition: t.condition,
      description: t.description,
      status: t.status,
      isMine: t.ownerId === profile.clerkId,
      createdAt: t.createdAt,
    }));
  },
});

/** The caller's own listings. */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const profile = await requireProfile(ctx);
    return await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", profile.clerkId))
      .order("desc")
      .collect();
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category: v.string(),
    condition: v.string(),
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const profile = await requireProfile(ctx);
    if (!args.name.trim()) throw new Error("Tool name is required");
    if (!args.category.trim()) throw new Error("Category is required");
    return await ctx.db.insert("tools", {
      ownerId: profile.clerkId,
      name: args.name.trim(),
      category: args.category.trim(),
      condition: args.condition.trim(),
      description: args.description.trim(),
      status: "available",
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.optional(v.string()),
    category: v.optional(v.string()),
    condition: v.optional(v.string()),
    description: v.optional(v.string()),
    status: v.optional(
      v.union(
        v.literal("available"),
        v.literal("borrowed"),
        v.literal("unavailable"),
      ),
    ),
  },
  handler: async (ctx, args) => {
    const profile = await requireProfile(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error("Tool not found");
    // Owner only — admins use adminRemove for takedowns, not silent edits.
    if (tool.ownerId !== profile.clerkId) {
      throw new Error("You can only edit your own listings");
    }
    const patch: Record<string, unknown> = {};
    for (const key of ["name", "category", "condition", "description", "status"] as const) {
      if (args[key] !== undefined) patch[key] = args[key];
    }
    await ctx.db.patch(args.toolId, patch);
  },
});

/** Delete your own listing. Pending requests on it are cancelled. */
export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const profile = await requireProfile(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error("Tool not found");
    if (tool.ownerId !== profile.clerkId) {
      throw new Error("You can only delete your own listings");
    }
    await cancelPendingRequests(ctx, args.toolId);
    await ctx.db.delete(args.toolId);
  },
});

/** Admin: remove ANY listing. */
export const adminRemove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error("Tool not found");
    await cancelPendingRequests(ctx, args.toolId);
    await ctx.db.delete(args.toolId);
  },
});

async function cancelPendingRequests(
  ctx: MutationCtx,
  toolId: Id<"tools">,
) {
  const pending = await ctx.db
    .query("requests")
    .withIndex("by_tool", (q) => q.eq("toolId", toolId))
    .collect();
  for (const r of pending) {
    if (r.status === "pending") {
      await ctx.db.patch(r._id, { status: "cancelled" });
    }
  }
}
