import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { hmacSha256Hex, signaturesEqual } from "./lib/helpers";

const http = httpRouter();

function getSecret(): string | null {
  return process.env.N8N_WEBHOOK_SECRET ?? null;
}

/**
 * GET /api/n8n/overdue — used by the n8n "Overdue Reminders" workflow.
 * Signed request: header x-lendloop-signature = HMAC-SHA256 hex of the
 * empty string, keyed by N8N_WEBHOOK_SECRET. Returns overdue loans with
 * only the fields n8n needs (no emails, no personal data).
 */
export const overdue = httpAction(async (ctx, request) => {
  const secret = getSecret();
  if (!secret) {
    return new Response(
      JSON.stringify({ error: "n8n integration not configured" }),
      { status: 503, headers: { "content-type": "application/json" } },
    );
  }
  const signature = request.headers.get("x-lendloop-signature") ?? "";
  const expected = await hmacSha256Hex(secret, "");
  if (!signaturesEqual(signature, expected)) {
    return new Response(JSON.stringify({ error: "invalid signature" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }
  const loans = await ctx.runQuery(internal.automation.listOverdue, {});
  return new Response(JSON.stringify({ loans }), {
    headers: { "content-type": "application/json" },
  });
});

/**
 * POST /api/n8n/reminder-ack — n8n writes back after sending a reminder.
 * Signed request: header x-lendloop-signature = HMAC-SHA256 hex of the raw
 * JSON body. Idempotent: the same reminderKey is recorded only once, so
 * retries never create duplicate reminder records.
 */
export const reminderAck = httpAction(async (ctx, request) => {
  const secret = getSecret();
  if (!secret) {
    return new Response(
      JSON.stringify({ error: "n8n integration not configured" }),
      { status: 503, headers: { "content-type": "application/json" } },
    );
  }
  const rawBody = await request.text();
  const signature = request.headers.get("x-lendloop-signature") ?? "";
  const expected = await hmacSha256Hex(secret, rawBody);
  if (!signaturesEqual(signature, expected)) {
    return new Response(JSON.stringify({ error: "invalid signature" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }
  let body: { reminderKey?: unknown; loanId?: unknown; sentAt?: unknown };
  try {
    body = JSON.parse(rawBody) as typeof body;
  } catch {
    return new Response(JSON.stringify({ error: "invalid JSON" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }
  if (typeof body.reminderKey !== "string" || typeof body.loanId !== "string") {
    return new Response(
      JSON.stringify({ error: "reminderKey and loanId are required" }),
      { status: 400, headers: { "content-type": "application/json" } },
    );
  }
  try {
    const result = await ctx.runMutation(internal.automation.ackReminder, {
      reminderKey: body.reminderKey,
      // Validated as a loans id by the mutation's argument validator.
      loanId: body.loanId as never,
      sentAt:
        typeof body.sentAt === "number" ? body.sentAt : Date.now(),
    });
    return new Response(JSON.stringify(result), {
      headers: { "content-type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "failed";
    const status = message.includes("loan not found") ? 404 : 500;
    return new Response(JSON.stringify({ error: message }), {
      status,
      headers: { "content-type": "application/json" },
    });
  }
});

http.route({
  path: "/api/n8n/overdue",
  method: "GET",
  handler: overdue,
});

http.route({
  path: "/api/n8n/reminder-ack",
  method: "POST",
  handler: reminderAck,
});

export default http;
