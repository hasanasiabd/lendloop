import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { requireProfile } from "./lib/helpers";

/** Request to borrow a tool for a date range. */
export const create = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.number(),
    endDate: v.number(),
  },
  handler: async (ctx, args) => {
    const profile = await requireProfile(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error("Tool not found");
    if (tool.status !== "available") {
      throw new Error("This tool is not available to borrow right now");
    }
    if (tool.ownerId === profile.clerkId) {
      throw new Error("You cannot borrow your own tool");
    }
    if (!(args.endDate > args.startDate)) {
      throw new Error("End date must be after start date");
    }
    const existing = await ctx.db
      .query("requests")
      .withIndex("by_tool", (q) => q.eq("toolId", args.toolId))
      .collect();
    if (
      existing.some(
        (r) => r.borrowerId === profile.clerkId && r.status === "pending",
      )
    ) {
      throw new Error("You already have a pending request for this tool");
    }
    const requestId = await ctx.db.insert("requests", {
      toolId: args.toolId,
      toolName: tool.name,
      borrowerId: profile.clerkId,
      lenderId: tool.ownerId,
      startDate: args.startDate,
      endDate: args.endDate,
      status: "pending",
      createdAt: Date.now(),
    });
    await ctx.scheduler.runAfter(0, internal.automation.notifyRequestEvent, {
      requestId,
      event: "request_created",
    });
    return requestId;
  },
});

/** Lender approves a request on their own tool -> creates the loan. */
export const approve = mutation({
  args: { requestId: v.id("requests") },
  handler: async (ctx, args) => {
    const profile = await requireProfile(ctx);
    const req = await ctx.db.get(args.requestId);
    if (!req) throw new Error("Request not found");
    if (req.status !== "pending") throw new Error("Request is not pending");
    if (req.lenderId !== profile.clerkId && profile.role !== "admin") {
      throw new Error("Only the lender can approve this request");
    }
    const tool = await ctx.db.get(req.toolId);
    if (!tool) throw new Error("Tool no longer exists");
    if (tool.status !== "available") {
      throw new Error("Tool is no longer available");
    }
    await ctx.db.patch(args.requestId, { status: "approved" });
    await ctx.db.patch(req.toolId, { status: "borrowed" });
    await ctx.db.insert("loans", {
      requestId: args.requestId,
      toolId: req.toolId,
      toolName: req.toolName,
      borrowerId: req.borrowerId,
      lenderId: req.lenderId,
      dueDate: req.endDate,
      createdAt: Date.now(),
    });
    await ctx.scheduler.runAfter(0, internal.automation.notifyRequestEvent, {
      requestId: args.requestId,
      event: "request_approved",
    });
  },
});

/** Lender declines a request on their own tool. */
export const decline = mutation({
  args: { requestId: v.id("requests") },
  handler: async (ctx, args) => {
    const profile = await requireProfile(ctx);
    const req = await ctx.db.get(args.requestId);
    if (!req) throw new Error("Request not found");
    if (req.status !== "pending") throw new Error("Request is not pending");
    if (req.lenderId !== profile.clerkId && profile.role !== "admin") {
      throw new Error("Only the lender can decline this request");
    }
    await ctx.db.patch(args.requestId, { status: "declined" });
    await ctx.scheduler.runAfter(0, internal.automation.notifyRequestEvent, {
      requestId: args.requestId,
      event: "request_declined",
    });
  },
});

/** Borrower cancels their own pending request. */
export const cancel = mutation({
  args: { requestId: v.id("requests") },
  handler: async (ctx, args) => {
    const profile = await requireProfile(ctx);
    const req = await ctx.db.get(args.requestId);
    if (!req) throw new Error("Request not found");
    if (req.borrowerId !== profile.clerkId) {
      throw new Error("You can only cancel your own requests");
    }
    if (req.status !== "pending") throw new Error("Request is not pending");
    await ctx.db.patch(args.requestId, { status: "cancelled" });
  },
});

/** Borrower or lender marks an approved loan as returned. */
export const markReturned = mutation({
  args: { requestId: v.id("requests") },
  handler: async (ctx, args) => {
    const profile = await requireProfile(ctx);
    const req = await ctx.db.get(args.requestId);
    if (!req) throw new Error("Request not found");
    if (req.status !== "approved") throw new Error("Loan is not active");
    if (
      req.borrowerId !== profile.clerkId &&
      req.lenderId !== profile.clerkId &&
      profile.role !== "admin"
    ) {
      throw new Error("Only the borrower or lender can mark this returned");
    }
    await ctx.db.patch(args.requestId, { status: "returned" });
    const loan = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", req.borrowerId))
      .collect();
    const match = loan.find((l) => l.requestId === args.requestId);
    if (match) {
      await ctx.db.patch(match._id, { returnedAt: Date.now() });
    }
    const tool = await ctx.db.get(req.toolId);
    if (tool) await ctx.db.patch(req.toolId, { status: "available" });
    await ctx.scheduler.runAfter(0, internal.automation.notifyRequestEvent, {
      requestId: args.requestId,
      event: "loan_returned",
    });
  },
});

/** Requests I made as a borrower. */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const profile = await requireProfile(ctx);
    return await ctx.db
      .query("requests")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", profile.clerkId))
      .order("desc")
      .collect();
  },
});

/** Requests on my tools (as a lender). */
export const listIncoming = query({
  args: {},
  handler: async (ctx) => {
    const profile = await requireProfile(ctx);
    return await ctx.db
      .query("requests")
      .withIndex("by_lender", (q) => q.eq("lenderId", profile.clerkId))
      .order("desc")
      .collect();
  },
});

/** Internal helper: log an automation event (used by the notify action). */
export const logEvent = internalMutation({
  args: {
    loanId: v.optional(v.id("loans")),
    requestId: v.optional(v.id("requests")),
    type: v.string(),
    message: v.string(),
    reminderKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("automationEvents", {
      loanId: args.loanId,
      requestId: args.requestId,
      type: args.type,
      message: args.message,
      reminderKey: args.reminderKey,
      createdAt: Date.now(),
    });
  },
});
