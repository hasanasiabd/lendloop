"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "../convex/_generated/api";
import { HAS_CLERK, HAS_CONVEX } from "./providers";
import { AuthButtons } from "../components/AuthButtons";


/** Public page: hero + read-only list of available tools (name + category only). */
export default function HomePage() {
  const tools = useQuery(api.tools.listAvailable);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <section className="rounded-2xl bg-emerald-600 px-6 py-10 text-white sm:px-10">
        <h1 className="text-3xl font-bold sm:text-4xl">LendLoop</h1>
        <p className="mt-2 text-lg text-emerald-100">
          Borrow what you need. Lend what you don&apos;t.
        </p>
        <p className="mt-4 max-w-2xl text-emerald-50">
          A neighborhood tool-lending board. Neighbors list tools they are
          willing to lend, request to borrow from each other, and get
          automated notifications and reminders.
        </p>
        <div className="mt-6">
          {HAS_CLERK ? (
            <AuthButtons />
          ) : (
            <span className="rounded-full bg-white px-4 py-2 text-sm font-medium text-emerald-700">
              Sign in to lend or borrow
            </span>
          )}
        </div>
      </section>

      {!HAS_CONVEX && (
        <p className="mt-6 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Live data is not connected yet — set{" "}
          <code>NEXT_PUBLIC_CONVEX_URL</code> in <code>.env.local</code>{" "}
          (see README) to load tools from Convex.
        </p>
      )}

      <section className="mt-10">
        <h2 className="text-xl font-semibold">Available tools</h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Public view shows name and category only — no owner details.
        </p>

        {tools === undefined ? (
          <p className="mt-6 text-zinc-500 dark:text-zinc-400">Loading tools…</p>
        ) : tools.length === 0 ? (
          <p className="mt-6 rounded-lg border border-dashed border-zinc-300 bg-white px-4 py-8 text-center text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
            No tools listed yet.{" "}
            <Link href="/dashboard" className="text-emerald-700 underline">
              Sign in and list the first one
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tools.map((tool) => (
              <li
                key={tool._id}
                className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <h3 className="font-medium">{tool.name}</h3>
                <p className="mt-1 text-sm text-zinc-500 capitalize dark:text-zinc-400">
                  {tool.category}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
