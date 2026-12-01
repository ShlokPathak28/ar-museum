import Link from "next/link";

import AuthMenu from "@/components/ui/AuthMenu";

import BracketMark from "./BracketMark";

const NAV = [
  { href: "/exhibits", label: "Collection" },
  { href: "/rooms", label: "Rooms" },
  { href: "/scan", label: "Scan" },
];

/**
 * The one header. Sticky and translucent so the wall stays visible behind it,
 * which is what makes the site feel like one building rather than a set of
 * pages that each invented their own chrome.
 */
export default function SiteHeader() {
  return (
    <>
      {/* First thing in the tab order on every public page: four header links
          and a nav stand between a keyboard user and the content otherwise. */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:bg-paper focus:px-4 focus:py-2 focus:text-[13px] focus:font-medium focus:text-ink print:hidden"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-chalk/10 bg-vault/95 text-chalk backdrop-blur-md print:hidden">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3.5 sm:px-8">
          <div className="flex min-w-0 items-center gap-4">
            <Link href="/" className="flex items-center gap-2.5 text-chalk">
              <BracketMark />
              <span className="font-serif text-[30px] leading-none tracking-tight">Dharohar</span>
            </Link>
          </div>

          <nav aria-label="Site" className="flex items-center gap-5 sm:gap-7">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="relative text-[12px] leading-none text-chalk/60 transition-colors after:absolute after:-bottom-1 after:left-0 after:h-px after:w-0 after:bg-brass-light after:transition-[width] after:duration-300 hover:text-chalk hover:after:w-full sm:text-[13px]"
              >
                {item.label}
              </Link>
            ))}
            <span aria-hidden className="h-4 w-px bg-chalk/15" />
            <AuthMenu />
          </nav>
        </div>
      </header>
    </>
  );
}
