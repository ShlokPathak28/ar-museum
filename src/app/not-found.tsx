import Link from "next/link";

import PageMasthead from "@/components/site/PageMasthead";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";

const WAYS_ON = [
  {
    href: "/exhibits",
    label: "Browse the collection",
    body: "Every object on view, with its history and a model you can turn over.",
  },
  {
    href: "/scan",
    label: "Scan a card",
    body: "Point the camera at a QR card, or type the short code printed under it.",
  },
  {
    href: "/rooms",
    label: "Walk the rooms",
    body: "Both galleries in 360°, with the objects pinned where they stand.",
  },
];

/**
 * Every unknown URL, and every `notFound()` — an unpublished exhibit, an empty
 * room, a Studio route a non-admin may not know exists. It keeps the building's
 * chrome so a visitor who followed a stale card still has a way back in.
 */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <PageMasthead
        eyebrow="Error 404"
        title="Not on the wall."
        lede="That page isn't in the building. The link may be old, or the card it came from may have been replaced."
      />

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-5 pb-24 sm:px-8">
        <h2 className="mt-12 font-mono text-[11px] uppercase tracking-[0.22em] text-ink-soft">
          Try one of these
        </h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-3">
          {WAYS_ON.map((way) => (
            <li key={way.href}>
              <Link
                href={way.href}
                className="group block h-full border border-ink/12 bg-paper p-5 transition-colors hover:border-oxblood/40"
              >
                <span className="font-serif text-xl tracking-tight group-hover:text-oxblood">
                  {way.label} <span aria-hidden>→</span>
                </span>
                <span className="mt-2 block text-sm leading-relaxed text-ink-soft">
                  {way.body}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter hideCta />
    </>
  );
}
