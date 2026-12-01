import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/**
 * LendLoop data model.
 *
 * Data minimization notes:
 * - Public tool listings expose name + category ONLY (see tools.listAvailable).
 * - No email addresses are stored in request/loan/automation payloads sent to n8n.
 * - automationEvents records activity (e.g. reminders) without personal data.
 */
export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    role: v.union(v.literal("admin"), v.literal("user")),
    trustedLender: v.boolean(),
    createdAt: v.number(),
  }).index("by_clerkId", ["clerkId"]),

  tools: defineTable({
    ownerId: v.string(), // Clerk user id of the lender
    name: v.string(),
    category: v.string(),
    condition: v.string(),
    description: v.string(),
    status: v.union(
      v.literal("available"),
      v.literal("borrowed"),
      v.literal("unavailable"),
    ),
    createdAt: v.number(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_status", ["status"]),

  requests: defineTable({
    toolId: v.id("tools"),
    toolName: v.string(), // denormalized so history survives tool deletion
    borrowerId: v.string(),
    lenderId: v.string(),
    startDate: v.number(), // ms epoch
    endDate: v.number(), // ms epoch
    status: v.union(
      v.literal("pending"),
      v.literal("approved"),
      v.literal("declined"),
      v.literal("returned"),
      v.literal("cancelled"),
    ),
    createdAt: v.number(),
  })
    .index("by_borrower", ["borrowerId"])
    .index("by_lender", ["lenderId"])
    .index("by_tool", ["toolId"]),

  loans: defineTable({
    requestId: v.id("requests"),
    toolId: v.id("tools"),
    toolName: v.string(),
    borrowerId: v.string(),
    lenderId: v.string(),
    dueDate: v.number(), // ms epoch (= request endDate)
    returnedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_borrower", ["borrowerId"])
    .index("by_lender", ["lenderId"]),

  automationEvents: defineTable({
    loanId: v.optional(v.id("loans")),
    requestId: v.optional(v.id("requests")),
    type: v.string(), // request_created | request_approved | request_declined | loan_returned | reminder_sent | notification_failed | notification_skipped
    message: v.string(),
    reminderKey: v.optional(v.string()), // idempotency key for reminder write-backs
    createdAt: v.number(),
  })
    .index("by_loan", ["loanId"])
    .index("by_request", ["requestId"])
    .index("by_reminderKey", ["reminderKey"]),
});
