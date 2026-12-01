"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * The fallback for an unexpected failure inside any page. It is a client
 * component, so it cannot reuse the server-rendered header; it carries its own
 * minimal one instead. `retry` (this Next version's name for the old `reset`)
 * re-fetches and re-renders the segment, which is enough for a dropped
 * database round trip.
 */
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : null;

  return (
    <div className="flex min-h-screen flex-col bg-vault text-chalk">
      <header className="border-b border-chalk/10">
        <div className="mx-auto w-full max-w-6xl px-5 py-3.5 sm:px-8">
          <Link href="/" className="font-serif text-[20px] leading-none tracking-tight">
            Dharohar
          </Link>
        </div>
      </header>

      <main id="main" className="grain relative isolate flex flex-1 items-center overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-[12%] -top-[40%] h-[120%] w-[62%] rounded-full bg-[radial-gradient(closest-side,rgba(240,214,164,0.13),transparent)] blur-2xl"
        />
        <div className="relative z-[2] mx-auto w-full max-w-6xl px-5 py-20 sm:px-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-brass-light">
            Something went wrong
          </p>
          <h1 className="mt-5 text-balance font-serif text-[clamp(2.4rem,6vw,4.2rem)] leading-[0.95] tracking-[-0.035em]">
            The lights went out in this room.
          </h1>
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-chalk/60">
            The page hit a problem it could not recover from. Trying again often fixes it; if not,
            the rest of the building is still open.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-4">
            <button
              type="button"
              onClick={() => retry()}
              className="bg-brass-light px-6 py-3.5 text-[13px] font-medium text-vault transition-colors hover:bg-chalk"
            >
              Try again
            </button>
            <Link
              href="/exhibits"
              className="text-[13px] text-chalk/60 transition-colors hover:text-chalk"
            >
              Browse the collection
            </Link>
          </div>

          {digest ? (
            <p className="mt-12 font-mono text-[10px] uppercase tracking-[0.2em] text-chalk/50">
              Reference {digest}
            </p>
          ) : null}
        </div>
      </main>
    </div>
  );
}
