"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import type { FormEvent } from "react";
import { api } from "../../convex/_generated/api";
import type { Doc, Id } from "../../convex/_generated/dataModel";
import { CATEGORIES, CONDITIONS, formatDate, timeAgo } from "../../lib/constants";
import { HAS_CLERK } from "../providers";


type Tab = "browse" | "mine" | "requests" | "incoming" | "loans" | "admin";

const TABS: { id: Tab; label: string }[] = [
  { id: "browse", label: "All tools" },
  { id: "mine", label: "My listings" },
  { id: "requests", label: "My requests" },
  { id: "incoming", label: "Incoming requests" },
  { id: "loans", label: "My loans" },
  { id: "admin", label: "Admin" },
];

export default function DashboardPage() {
  const me = useQuery(api.users.me);
  const [tab, setTab] = useState<Tab>("browse");
  const [notice, setNotice] = useState("");
  const seed = useMutation(api.seed.seed);

  if (!HAS_CLERK) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Sign-in is not configured yet — add your Clerk keys to{" "}
          <code>.env.local</code> (see README) and sign in to use the
          dashboard.
        </p>
      </div>
    );
  }
  if (me === undefined) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <p className="text-zinc-500 dark:text-zinc-400">Loading…</p>
      </div>
    );
  }
  if (me === null) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <h1 className="text-2xl font-medium">Dashboard</h1>
        <p className="mt-4 text-zinc-600 dark:text-zinc-400">
          Please sign in to lend or borrow tools.
        </p>
        <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Already signed in but still seeing this? Convex does not know your
          Clerk login yet — run `npx convex env set
          CLERK_JWT_ISSUER_DOMAIN https://&lt;your-frontend-api-url&gt;`
          (see README step 2), make sure `convex/auth.config.ts` exists,
          then sign out and sign in again.
        </p>
      </div>
    );
  }

  const isAdmin = me.role === "admin";

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium">Dashboard</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Signed in as {me.name ?? me.email ?? "neighbor"}
            {isAdmin ? " · Admin" : ""}
            {me.trustedLender ? " · Trusted Lender" : ""}
          </p>
        </div>
        <button
          onClick={async () => {
            try {
              const res = await seed({});
              setNotice(
                res.seeded > 0
                  ? `Added ${res.seeded} sample tools to your listings.`
                  : "You already have tools — nothing seeded.",
              );
            } catch (e) {
              setNotice(e instanceof Error ? e.message : "Seeding failed");
            }
          }}
          className="cursor-pointer rounded-lg border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900 px-4 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          Load sample tools
        </button>
      </div>

      {notice && (
        <p className="mt-4 rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 px-4 py-2 text-sm">
          {notice}
        </p>
      )}

      <div className="mt-6 inline-flex flex-wrap gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
        {TABS.filter((t) => t.id !== "admin" || isAdmin).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === t.id
                ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100"
                : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tab === "browse" && <BrowseTab onNotice={setNotice} />}
        {tab === "mine" && <MyListingsTab onNotice={setNotice} />}
        {tab === "requests" && <MyRequestsTab onNotice={setNotice} />}
        {tab === "incoming" && <IncomingTab onNotice={setNotice} />}
        {tab === "loans" && <LoansTab />}
        {tab === "admin" && isAdmin && <AdminTab onNotice={setNotice} />}
      </div>
    </div>
  );
}

/* ---------------- Browse all tools + request to borrow ---------------- */

function BrowseTab({ onNotice }: { onNotice: (m: string) => void }) {
  const [category, setCategory] = useState("");
  const tools = useQuery(api.tools.listAll, {
    category: category || undefined,
  });

  return (
    <section>
      <div className="flex items-center gap-3">
        <label className="text-sm text-zinc-600 dark:text-zinc-400" htmlFor="category-filter">
          Filter by category
        </label>
        <select
          id="category-filter"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900 px-3 py-1.5 text-sm"
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c} className="capitalize">
              {c}
            </option>
          ))}
        </select>
      </div>

      {tools === undefined ? (
        <p className="mt-6 text-zinc-500 dark:text-zinc-400">Loading tools…</p>
      ) : tools.length === 0 ? (
        <p className="mt-6 text-zinc-500 dark:text-zinc-400">
          No tools match. List one from the “My listings” tab.
        </p>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {tools.map((tool) => (
            <li
              key={tool._id}
              className="rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-medium">{tool.name}</h3>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 capitalize">
                    {tool.category} · {tool.condition}
                  </p>
                  <p className="mt-1 text-sm">{tool.description}</p>
                </div>
                <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      tool.status === "available"
                        ? "bg-emerald-500"
                        : tool.status === "borrowed"
                          ? "bg-amber-500"
                          : "bg-zinc-400"
                    }`}
                  />
                  {tool.status}
                </span>
              </div>
              {tool.isMine ? (
                <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
                  Your listing — manage it under “My listings”.
                </p>
              ) : (
                tool.status === "available" && (
                  <BorrowForm toolId={tool._id} onNotice={onNotice} />
                )
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function BorrowForm({
  toolId,
  onNotice,
}: {
  toolId: Id<"tools">;
  onNotice: (m: string) => void;
}) {
  const createRequest = useMutation(api.requests.create);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  return (
    <form
      className="mt-3 flex flex-wrap items-end gap-2 border-t border-zinc-100 dark:border-zinc-800 pt-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!start || !end) {
          onNotice("Pick a start and end date first.");
          return;
        }
        try {
          await createRequest({
            toolId,
            startDate: new Date(`${start}T00:00:00`).getTime(),
            endDate: new Date(`${end}T23:59:59`).getTime(),
          });
          onNotice("Borrow request sent to the lender.");
          setStart("");
          setEnd("");
        } catch (err) {
          onNotice(err instanceof Error ? err.message : "Request failed");
        }
      }}
    >
      <label className="text-xs text-zinc-600 dark:text-zinc-400">
        From
        <input
          type="date"
          value={start}
          onChange={(e) => setStart(e.target.value)}
          className="mt-0.5 block rounded-lg border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
      </label>
      <label className="text-xs text-zinc-600 dark:text-zinc-400">
        To
        <input
          type="date"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
          className="mt-0.5 block rounded-lg border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
      </label>
      <button
        type="submit"
        className="cursor-pointer rounded-lg bg-emerald-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-800"
      >
        Request to borrow
      </button>
    </form>
  );
}

/* ---------------- My listings: create / toggle / delete ---------------- */

function MyListingsTab({ onNotice }: { onNotice: (m: string) => void }) {
  const tools = useQuery(api.tools.listMine);
  const createTool = useMutation(api.tools.create);
  const updateTool = useMutation(api.tools.update);
  const removeTool = useMutation(api.tools.remove);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [condition, setCondition] = useState<string>(CONDITIONS[1]);
  const [description, setDescription] = useState("");

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    try {
      await createTool({ name, category, condition, description });
      onNotice(`Listed “${name}”.`);
      setName("");
      setDescription("");
    } catch (err) {
      onNotice(err instanceof Error ? err.message : "Could not list tool");
    }
  }

  return (
    <section>
      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 p-4"
      >
        <h2 className="font-medium">List a tool</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="e.g. Cordless Drill"
              className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-1.5 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </label>
          <label className="text-sm">
            Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900 px-3 py-1.5"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c} className="capitalize">
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Condition
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900 px-3 py-1.5"
            >
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Short description
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              placeholder="What is it, what is included?"
              className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-1.5 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </label>
        </div>
        <button
          type="submit"
          className="mt-4 cursor-pointer rounded-lg bg-emerald-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-800"
        >
          List this tool
        </button>
      </form>

      <h2 className="mt-8 font-medium">Your listings</h2>
      {tools === undefined ? (
        <p className="mt-3 text-zinc-500 dark:text-zinc-400">Loading…</p>
      ) : tools.length === 0 ? (
        <p className="mt-3 text-zinc-500 dark:text-zinc-400">
          You have not listed anything yet — use the form above, or “Load
          sample tools”.
        </p>
      ) : (
        <ul className="mt-3 grid gap-4 sm:grid-cols-2">
          {tools.map((tool) => (
            <li
              key={tool._id}
              className="rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 p-4"
            >
              <h3 className="font-medium">{tool.name}</h3>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 capitalize">
                {tool.category} · {tool.condition} · {tool.status}
              </p>
              <p className="mt-1 text-sm">{tool.description}</p>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={async () => {
                    try {
                      await updateTool({
                        toolId: tool._id,
                        status:
                          tool.status === "available"
                            ? "unavailable"
                            : "available",
                      });
                    } catch (err) {
                      onNotice(
                        err instanceof Error ? err.message : "Update failed",
                      );
                    }
                  }}
                  disabled={tool.status === "borrowed"}
                  className="cursor-pointer rounded-md border border-zinc-300 px-3 py-1 dark:border-zinc-700 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50"
                >
                  {tool.status === "available"
                    ? "Mark unavailable"
                    : tool.status === "unavailable"
                      ? "Mark available"
                      : "Currently borrowed"}
                </button>
                <button
                  onClick={async () => {
                    if (!window.confirm(`Delete “${tool.name}”?`)) return;
                    try {
                      await removeTool({ toolId: tool._id });
                      onNotice(`Deleted “${tool.name}”.`);
                    } catch (err) {
                      onNotice(
                        err instanceof Error ? err.message : "Delete failed",
                      );
                    }
                  }}
                  className="cursor-pointer rounded-md border border-red-300 px-3 py-1 text-xs text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------------- My requests (as borrower) ---------------- */

function MyRequestsTab({ onNotice }: { onNotice: (m: string) => void }) {
  const requests = useQuery(api.requests.listMine);
  const cancel = useMutation(api.requests.cancel);
  const markReturned = useMutation(api.requests.markReturned);

  return (
    <RequestList
      requests={requests}
      emptyText="You have not requested any tools yet."
      actions={(r) => (
        <>
          {r.status === "pending" && (
            <button
              onClick={async () => {
                try {
                  await cancel({ requestId: r._id });
                  onNotice("Request cancelled.");
                } catch (err) {
                  onNotice(err instanceof Error ? err.message : "Failed");
                }
              }}
              className="cursor-pointer rounded-md border border-zinc-300 px-3 py-1 dark:border-zinc-700 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Cancel request
            </button>
          )}
          {r.status === "approved" && (
            <button
              onClick={async () => {
                try {
                  await markReturned({ requestId: r._id });
                  onNotice("Marked as returned.");
                } catch (err) {
                  onNotice(err instanceof Error ? err.message : "Failed");
                }
              }}
              className="cursor-pointer rounded-md bg-emerald-700 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-800"
            >
              Mark as returned
            </button>
          )}
        </>
      )}
    />
  );
}

/* ---------------- Incoming requests (as lender) ---------------- */

function IncomingTab({ onNotice }: { onNotice: (m: string) => void }) {
  const requests = useQuery(api.requests.listIncoming);
  const approve = useMutation(api.requests.approve);
  const decline = useMutation(api.requests.decline);

  return (
    <RequestList
      requests={requests}
      emptyText="No one has requested your tools yet."
      actions={(r) => (
        <>
          {r.status === "pending" && (
            <>
              <button
                onClick={async () => {
                  try {
                    await approve({ requestId: r._id });
                    onNotice(`Approved the request for “${r.toolName}”.`);
                  } catch (err) {
                    onNotice(err instanceof Error ? err.message : "Failed");
                  }
                }}
                className="cursor-pointer rounded-md bg-emerald-700 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Approve
              </button>
              <button
                onClick={async () => {
                  try {
                    await decline({ requestId: r._id });
                    onNotice("Request declined.");
                  } catch (err) {
                    onNotice(err instanceof Error ? err.message : "Failed");
                  }
                }}
                className="cursor-pointer rounded-md border border-zinc-300 px-3 py-1 dark:border-zinc-700 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Decline
              </button>
            </>
          )}
        </>
      )}
    />
  );
}

function RequestList({
  requests,
  emptyText,
  actions,
}: {
  requests: Doc<"requests">[] | undefined;
  emptyText: string;
  actions: (r: Doc<"requests">) => React.ReactNode;
}) {
  if (requests === undefined) {
    return <p className="text-zinc-500 dark:text-zinc-400">Loading…</p>;
  }
  if (requests.length === 0) {
    return <p className="text-zinc-500 dark:text-zinc-400">{emptyText}</p>;
  }
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {requests.map((r) => (
        <li
          key={r._id}
          className="rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 p-4"
        >
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-medium">{r.toolName}</h3>
            <StatusBadge status={r.status} />
          </div>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {formatDate(r.startDate)} – {formatDate(r.endDate)}
          </p>
          <p className="text-xs text-zinc-400">
            Requested {timeAgo(r.createdAt)}
          </p>
          <div className="mt-3 flex gap-2">{actions(r)}</div>
        </li>
      ))}
    </ul>
  );
}

function StatusBadge({ status }: { status: string }) {
  const dot: Record<string, string> = {
    pending: "bg-amber-500",
    approved: "bg-emerald-500",
    declined: "bg-red-500",
    returned: "bg-zinc-400",
    cancelled: "bg-zinc-400",
  };
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
      <span className={`h-1.5 w-1.5 rounded-full ${dot[status] ?? "bg-zinc-400"}`} />
      {status}
    </span>
  );
}

/* ---------------- My loans + automation activity ---------------- */

function LoansTab() {
  const loans = useQuery(api.loans.listMine);
  // Captured once on mount so the overdue check is stable across renders.
  const [now] = useState(() => Date.now());

  if (loans === undefined) return <p className="text-zinc-500 dark:text-zinc-400">Loading…</p>;
  if (loans.length === 0) {
    return <p className="text-zinc-500 dark:text-zinc-400">No loans yet — approve a request to create one.</p>;
  }
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {loans.map((loan) => (
        <li
          key={loan._id}
          className="rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 p-4"
        >
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-medium">{loan.toolName}</h3>
            <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  loan.returnedAt
                    ? "bg-zinc-400"
                    : now > loan.dueDate
                      ? "bg-red-500"
                      : "bg-emerald-500"
                }`}
              />
              {loan.returnedAt
                ? "Returned"
                : now > loan.dueDate
                  ? "Overdue"
                  : "On loan"}
            </span>
          </div>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Due {formatDate(loan.dueDate)}
            {loan.returnedAt && ` · returned ${formatDate(loan.returnedAt)}`}
          </p>
          <LoanActivity loanId={loan._id} />
        </li>
      ))}
    </ul>
  );
}

function LoanActivity({ loanId }: { loanId: Id<"loans"> }) {
  const events = useQuery(api.loans.recentActivity, { loanId });
  if (!events || events.length === 0) return null;
  return (
    <div className="mt-3 border-t border-zinc-100 dark:border-zinc-800 pt-2">
      <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Automation activity</p>
      <ul className="mt-1 space-y-0.5">
        {events.slice(0, 3).map((e) => (
          <li key={e._id} className="text-xs text-zinc-500 dark:text-zinc-400">
            {e.message} · {timeAgo(e.createdAt)}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- Admin panel ---------------- */

function AdminTab({ onNotice }: { onNotice: (m: string) => void }) {
  const loans = useQuery(api.loans.listAll);
  const users = useQuery(api.users.listAll);
  const tools = useQuery(api.tools.listAll, {});
  const setTrusted = useMutation(api.users.setTrustedLender);
  const adminRemove = useMutation(api.tools.adminRemove);

  return (
    <section className="space-y-8">
      <div>
        <h2 className="font-medium">All loans</h2>
        {loans === undefined ? (
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">Loading…</p>
        ) : loans.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">No loans yet.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {loans.map((l) => (
              <li
                key={l._id}
                className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                {l.toolName} · due {formatDate(l.dueDate)} ·{" "}
                {l.returnedAt ? "returned" : "out"}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h2 className="font-medium">Users &amp; Trusted Lenders</h2>
        {users === undefined ? (
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">Loading…</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {users.map((u) => (
              <li
                key={u._id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                <span>
                  {u.name ?? u.email ?? u.clerkId} · {u.role}
                  {u.trustedLender ? " · Trusted Lender" : ""}
                </span>
                <button
                  onClick={async () => {
                    try {
                      await setTrusted({
                        clerkId: u.clerkId,
                        trusted: !u.trustedLender,
                      });
                    } catch (err) {
                      onNotice(
                        err instanceof Error ? err.message : "Failed",
                      );
                    }
                  }}
                  className="cursor-pointer rounded-md border border-zinc-300 px-3 py-1 dark:border-zinc-700 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  {u.trustedLender ? "Remove Trusted badge" : "Mark Trusted Lender"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h2 className="font-medium">Remove any listing</h2>
        {tools === undefined ? (
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">Loading…</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {tools.map((t) => (
              <li
                key={t._id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                <span>
                  {t.name} · <span className="capitalize">{t.category}</span> ·{" "}
                  {t.status}
                  {t.isMine ? " · (yours)" : ""}
                </span>
                <button
                  onClick={async () => {
                    if (!window.confirm(`Remove “${t.name}” as admin?`)) return;
                    try {
                      await adminRemove({ toolId: t._id });
                      onNotice(`Removed “${t.name}”.`);
                    } catch (err) {
                      onNotice(err instanceof Error ? err.message : "Failed");
                    }
                  }}
                  className="cursor-pointer rounded-md border border-red-300 px-3 py-1 text-xs text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
                >
                  Remove listing
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
