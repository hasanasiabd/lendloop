import { v } from "convex/values";
import {
  internalAction,
  internalMutation,
  internalQuery,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { hmacSha256Hex } from "./lib/helpers";

/** Internal read used by the notify action (actions cannot query directly). */
export const getRequest = internalQuery({
  args: { requestId: v.id("requests") },
  handler: async (ctx, args) => {
    const req = await ctx.db.get(args.requestId);
    if (!req) return null;
    return {
      toolId: req.toolId,
      toolName: req.toolName,
      status: req.status,
    };
  },
});

/** Internal read for the n8n overdue endpoint (HTTP actions cannot query). */
export const listOverdue = internalQuery({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const loans = await ctx.db.query("loans").collect();
    return loans
      .filter((l) => !l.returnedAt && l.dueDate < now)
      .map((l) => ({
        loanId: l._id,
        toolName: l.toolName,
        borrowerId: l.borrowerId,
        dueDate: l.dueDate,
        daysOverdue: Math.floor((now - l.dueDate) / 86_400_000),
      }));
  },
});

/**
 * Internal write for the n8n reminder ack (HTTP actions cannot mutate).
 * Idempotent: the same reminderKey is recorded only once.
 */
export const ackReminder = internalMutation({
  args: {
    reminderKey: v.string(),
    loanId: v.id("loans"),
    sentAt: v.number(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_reminderKey", (q) =>
        q.eq("reminderKey", args.reminderKey),
      )
      .unique();
    if (existing) return { ok: true as const, duplicate: true as const };
    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("loan not found");
    await ctx.db.insert("automationEvents", {
      loanId: loan._id,
      type: "reminder_sent",
      message: `Overdue reminder sent for "${loan.toolName}"`,
      reminderKey: args.reminderKey,
      createdAt: args.sentAt,
    });
    return { ok: true as const, duplicate: false as const };
  },
});

/**
 * Convex -> n8n: POST a signed event to the Request Notification workflow.
 *
 * Payload is minimal on purpose (data minimization): only the request id,
 * tool id/name, status and timestamp. No emails, no names, no addresses.
 * The webhook URL and shared secret come from environment variables only.
 */
export const notifyRequestEvent = internalAction({
  args: {
    requestId: v.id("requests"),
    event: v.union(
      v.literal("request_created"),
      v.literal("request_approved"),
      v.literal("request_declined"),
      v.literal("loan_returned"),
    ),
  },
  handler: async (ctx, args) => {
    const webhookUrl = process.env.N8N_REQUEST_WEBHOOK_URL;
    const secret = process.env.N8N_WEBHOOK_SECRET;
    if (!webhookUrl || !secret) {
      // n8n not configured — record it visibly instead of failing silently.
      await ctx.runMutation(internal.requests.logEvent, {
        requestId: args.requestId,
        type: "notification_skipped",
        message: `n8n webhook not configured; event ${args.event} was not sent`,
      });
      return;
    }

    const req = await ctx.runQuery(internal.automation.getRequest, {
      requestId: args.requestId,
    });
    if (!req) return;

    const payload = {
      event: args.event,
      requestId: args.requestId,
      toolId: req.toolId,
      toolName: req.toolName,
      status: req.status,
      timestamp: Date.now(),
    };
    const body = JSON.stringify(payload);
    const signature = await hmacSha256Hex(secret, body);

    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-lendloop-signature": signature,
        },
        body,
      });
      if (!res.ok) {
        throw new Error(`n8n webhook returned ${res.status}`);
      }
      await ctx.runMutation(internal.requests.logEvent, {
        requestId: args.requestId,
        type: args.event,
        message: `Notification sent to n8n (${args.event})`,
      });
    } catch (err) {
      // Visible failure: the event is logged so a missed notification is
      // never silent, and the n8n error workflow can pick it up.
      await ctx.runMutation(internal.requests.logEvent, {
        requestId: args.requestId,
        type: "notification_failed",
        message: `Failed to notify n8n for ${args.event}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      });
    }
  },
});
