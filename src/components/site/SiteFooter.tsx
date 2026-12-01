import Link from "next/link";

import BracketMark from "./BracketMark";
import CursorLight from "./CursorLight";

const GROUPS = [
  {
    title: "Explore",
    links: [
      { href: "/exhibits", label: "Collection" },
      { href: "/rooms", label: "Rooms" },
    ],
  },
  {
    title: "Use it",
    links: [
      { href: "/scan", label: "Scan a marker" },
      { href: "/markers", label: "Printable cards" },
      { href: "/passport", label: "Passport" },
    ],
  },
  {
    title: "About",
    links: [
      { href: "/credits", label: "Credits" },
      { href: "/login", label: "Sign in" },
    ],
  },
];

const linkClass = "transition-colors hover:text-brass-pale";

/**
 * The closing wall. Every reading room ends in the same dark threshold, so the
 * building feels like one place rather than a set of pages that each stopped
 * when their content ran out. It closes on the same two actions as the hero.
 */
export default function SiteFooter({
  hideCollectionCta = false,
  hideScanCta = false,
  hideCta = false,
}: {
  hideCollectionCta?: boolean;
  hideScanCta?: boolean;
  /** Drop the whole call-to-action band (the sign-in pages have no use for it). */
  hideCta?: boolean;
}) {
  return (
    <footer className="relative isolate overflow-hidden border-t border-chalk/10 bg-vault text-chalk print:hidden">
      {/* A brass hairline along the top edge, with the hall's warm light rising from it. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brass-light/70 to-transparent"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-48 w-[70%] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(240,214,164,0.12),transparent)] blur-2xl"
      />
      <CursorLight />

      <div className="relative z-[2] mx-auto w-full max-w-6xl px-5 sm:px-8">
        {/* The closing call to action. */}
        {hideCta ? null : (
        <div className="flex flex-col gap-8 border-b border-chalk/15 py-14 sm:py-16 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="max-w-xl text-balance font-serif text-[clamp(2rem,4vw,3.1rem)] leading-[1] tracking-tight">
            Point your phone at a marker.
          </h2>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            {hideCollectionCta ? null : (
              <Link
                href="/exhibits"
                className="bg-brass-light px-6 py-3.5 text-[13px] font-medium text-vault transition-colors hover:bg-chalk"
              >
                Enter the collection
              </Link>
            )}
            {hideScanCta ? null : (
            <Link
              href="/scan"
              className={`group inline-flex items-center gap-3 px-6 py-3.5 text-[13px] font-medium transition-colors ${
                hideCollectionCta
                  ? "bg-brass-light text-vault hover:bg-chalk"
                  : "border border-chalk/25 text-chalk hover:border-brass-light hover:bg-brass-light/10 hover:text-brass-pale"
              }`}
            >
              <BracketMark className={`h-[18px] w-[18px] transition-transform duration-300 group-hover:scale-110 ${hideCollectionCta ? "!text-vault" : ""}`} />
              Scan a marker
            </Link>
            )}
          </div>
        </div>
        )}

        <div className="grid gap-12 py-12 lg:grid-cols-[1.5fr_2fr] lg:gap-16">
          <div>
            <Link href="/" className="inline-flex items-center gap-2.5">
              <BracketMark />
              <span className="font-serif text-[30px] leading-none tracking-tight">Dharohar</span>
            </Link>
            <p className="mt-3 font-mono text-[10.5px] uppercase tracking-[0.22em] text-chalk/55">
              Museum of Material Culture
            </p>
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-chalk/65">
              A small museum of the things people made, and the rooms they made them in.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3">
            {GROUPS.map((group) => (
              <nav key={group.title} aria-label={group.title}>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-brass-light">
                  {group.title}
                </p>
                <ul className="mt-4 flex flex-col gap-2.5 text-sm text-chalk/65">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className={linkClass}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-chalk/15 py-6 text-[11px] text-chalk/55 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Dharohar. A fictional museum; objects and panoramas are stand-ins.</p>
          <a
            href="#"
            className="inline-flex items-center gap-2 font-mono uppercase tracking-[0.16em] transition-colors hover:text-brass-pale"
          >
            <span aria-hidden>↑</span> Back to top
          </a>
        </div>
      </div>
    </footer>
  );
}
