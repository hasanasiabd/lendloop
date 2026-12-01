import { mutation } from "./_generated/server";
import { requireProfile } from "./lib/helpers";

const SAMPLE_TOOLS = [
  {
    name: "Cordless Drill",
    category: "power tools",
    condition: "Good",
    description: "18V cordless drill with two batteries and a bit set.",
  },
  {
    name: "Lawn Mower",
    category: "garden",
    condition: "Good",
    description: "Electric push mower, freshly serviced.",
  },
  {
    name: "Stand Mixer",
    category: "kitchen",
    condition: "Like new",
    description: "Countertop stand mixer with dough hook and whisk.",
  },
  {
    name: "4-Person Tent",
    category: "camping",
    condition: "Fair",
    description: "Four-person dome tent with rain fly. One pole repaired.",
  },
  {
    name: "Pressure Washer",
    category: "garden",
    condition: "Good",
    description: "Electric pressure washer, great for driveways and decks.",
  },
  {
    name: "Circular Saw",
    category: "power tools",
    condition: "Good",
    description: "7-1/4 inch circular saw with spare blade.",
  },
];

/**
 * Seed six sample tools owned by the caller. Only seeds when the caller
 * has no tools yet, so running it twice is safe.
 */
export const seed = mutation({
  args: {},
  handler: async (ctx) => {
    const profile = await requireProfile(ctx);
    const existing = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", profile.clerkId))
      .take(1);
    if (existing.length > 0) return { seeded: 0, note: "you already have tools" };
    for (const tool of SAMPLE_TOOLS) {
      await ctx.db.insert("tools", {
        ownerId: profile.clerkId,
        ...tool,
        status: "available",
        createdAt: Date.now(),
      });
    }
    return { seeded: SAMPLE_TOOLS.length };
  },
});
