import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import BracketMark from "@/components/site/BracketMark";
import SignOutButton from "@/components/ui/SignOutButton";
import { requireAdmin } from "@/lib/admin";

import StudioNav from "./StudioNav";

export const metadata: Metadata = {
  title: { default: "Studio", template: "%s · Studio" },
  robots: { index: false, follow: false },
};

/**
 * Admin chrome. The guard runs here, before any child renders, so a visitor
 * never sees a flash of studio UI — and every Server Action checks again,
 * because this layout does not wrap action calls.
 */
export default async function StudioLayout({ children }: { children: ReactNode }) {
  const viewer = await requireAdmin();

  return (
    <div className="min-h-screen bg-chalk text-ink">
      {/* Same first stop as the public pages: the studio nav costs a keyboard
          user four tabs before they reach the table they came for. */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:bg-paper focus:px-4 focus:py-2 focus:text-[13px] focus:font-medium focus:text-ink print:hidden"
      >
        Skip to content
      </a>

      <header className="border-b border-chalk/10 bg-vault text-chalk">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3.5 sm:px-8">
          <div className="flex min-w-0 items-center gap-4">
            <Link href="/studio" className="flex items-center gap-2.5">
              <BracketMark />
              <span className="font-serif text-[30px] leading-none tracking-tight">Dharohar</span>
              <span className="border border-brass-light/60 px-2 py-1 font-mono text-[10.5px] uppercase leading-none tracking-[0.2em] text-brass-light">
                Studio
              </span>
            </Link>
            <span className="hidden text-[11px] uppercase tracking-[0.14em] text-chalk/50 lg:block">
              {viewer.user.name}
            </span>
          </div>

          <nav aria-label="Studio" className="flex flex-wrap items-center gap-x-5 gap-y-2 sm:gap-x-7">
            <StudioNav />
            <Link
              href="/"
              className="text-[12px] leading-none text-chalk/50 transition-colors hover:text-chalk sm:text-[13px]"
            >
              View site ↗
            </Link>
            <span aria-hidden className="h-4 w-px bg-chalk/15" />
            <SignOutButton redirectTo="/" />
          </nav>
        </div>
      </header>

      {children}
    </div>
  );
}
