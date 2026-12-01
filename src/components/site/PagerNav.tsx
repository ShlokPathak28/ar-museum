import Link from "next/link";

type Target = { href: string; kicker: string; title: string };

/**
 * Previous / next between sibling pages (objects in the collection, rooms in the
 * building). With only one neighbour it keeps its side of the page rather than
 * stretching across it.
 */
export default function PagerNav({
  label,
  previous,
  next,
}: {
  label: string;
  previous: Target | null;
  next: Target | null;
}) {
  if (!previous && !next) return null;

  return (
    <nav aria-label={label} className="mt-16 grid border-y border-ink/15 sm:grid-cols-2">
      {previous ? (
        <Link
          href={previous.href}
          className={`group py-6 pr-6 transition-colors hover:bg-paper sm:pr-10 ${
            next ? "border-b border-ink/15 sm:border-b-0 sm:border-r" : ""
          }`}
        >
          <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-ink-soft">
            <span aria-hidden className="mr-2 inline-block transition-transform group-hover:-translate-x-1">
              ←
            </span>
            {previous.kicker}
          </p>
          <p className="mt-2 font-serif text-2xl leading-tight tracking-tight transition-colors group-hover:text-oxblood">
            {previous.title}
          </p>
        </Link>
      ) : null}
      {next ? (
        <Link
          href={next.href}
          className={`group py-6 transition-colors hover:bg-paper sm:pl-10 sm:text-right ${
            previous ? "" : "sm:col-start-2"
          }`}
        >
          <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-ink-soft">
            {next.kicker}
            <span aria-hidden className="ml-2 inline-block transition-transform group-hover:translate-x-1">
              →
            </span>
          </p>
          <p className="mt-2 font-serif text-2xl leading-tight tracking-tight transition-colors group-hover:text-oxblood">
            {next.title}
          </p>
        </Link>
      ) : null}
    </nav>
  );
}
