import { v } from "convex/values";
import { query } from "./_generated/server";
import { requireAdmin, requireProfile } from "./lib/helpers";

/** Admin: every loan in the system. */
export const listAll = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("loans").order("desc").take(200);
  },
});

/** Loans I borrow or lend. */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const profile = await requireProfile(ctx);
    const asBorrower = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", profile.clerkId))
      .order("desc")
      .collect();
    const asLender = await ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", profile.clerkId))
      .order("desc")
      .collect();
    const seen = new Set<string>();
    return [...asBorrower, ...asLender].filter((l) => {
      const key = l._id.toString();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  },
});

/**
 * Bonus: recent automation activity for one loan, e.g. "Reminder sent".
 * Shown on the loan card in the dashboard.
 */
export const recentActivity = query({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const profile = await requireProfile(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("Loan not found");
    if (
      loan.borrowerId !== profile.clerkId &&
      loan.lenderId !== profile.clerkId &&
      profile.role !== "admin"
    ) {
      throw new Error("You cannot view this loan");
    }
    return await ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", args.loanId))
      .order("desc")
      .take(10);
  },
});
