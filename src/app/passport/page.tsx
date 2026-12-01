import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import PageMasthead from "@/components/site/PageMasthead";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";
import SignOutButton from "@/components/ui/SignOutButton";
import { formatDate } from "@/lib/format-date";
import { claimDeviceStamps, getPassport } from "@/lib/passport";
import { getViewer } from "@/lib/session";

// Personal data: never cached, never shared between visitors.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your passport",
  description: "The exhibits you have seen and the reviews you have left.",
  robots: { index: false, follow: false },
};

const RADIUS = 52;
// Each stamp is pressed a little crooked, the way real ones are.
const STAMP_TILT = [-5, 3, -2, 6, -4, 2];
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default async function PassportPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/passport");

  // Stamps collected as a guest belong to this account from now on.
  await claimDeviceStamps(viewer.user.id);

  const passport = await getPassport(viewer.user);
  const dash = (passport.percent / 100) * CIRCUMFERENCE;
  const remaining = passport.total - passport.collected;

  return (
    <>
      <SiteHeader />
      <PageMasthead
        eyebrow="Collected on site"
        title="Your passport"
        lede="Every QR card you open stamps this page. An account keeps the stamps, so the collection follows you to another device, and anything you scanned as a guest is claimed the first time you sign in."
        aside={
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span>Signed in as {passport.name}</span>
            <SignOutButton redirectTo="/" />
          </div>
        }
      />

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-8">
        {/* The summary: one ring, one sentence, one next step. */}
        <section
          aria-labelledby="summary-heading"
          className="mt-10 grid gap-8 border border-ink/12 bg-paper p-6 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-10 sm:p-8"
        >
          <div className="relative mx-auto grid place-items-center sm:mx-0">
            <svg viewBox="0 0 120 120" className="h-40 w-40 -rotate-90" aria-hidden="true">
              <circle cx="60" cy="60" r={RADIUS} fill="none" strokeWidth="6" className="stroke-ink/10" />
              <circle
                cx="60"
                cy="60"
                r={RADIUS}
                fill="none"
                strokeWidth="6"
                strokeLinecap="round"
                className="stroke-oxblood"
                strokeDasharray={`${dash} ${CIRCUMFERENCE}`}
              />
            </svg>
            <div className="absolute text-center">
              <p className="font-serif text-5xl leading-none tracking-tight">
                {passport.collected}
                <span className="text-2xl text-ink-soft">/{passport.total}</span>
              </p>
              <p className="mt-2 font-mono text-[10.5px] uppercase tracking-[0.2em] text-ink-soft">
                stamps
              </p>
            </div>
          </div>

          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-oxblood">
              {passport.percent}% collected
            </p>
            <h2
              id="summary-heading"
              className="mt-3 text-balance font-serif text-[clamp(1.8rem,3vw,2.6rem)] leading-[1.02] tracking-tight"
            >
              {remaining === 0
                ? "The passport is full."
                : passport.collected === 0
                  ? "Your passport is empty."
                  : `${remaining} object${remaining === 1 ? "" : "s"} still to open.`}
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
              {remaining === 0
                ? "Every published object has been seen. Thank you for looking so closely."
                : passport.collected === 0
                  ? "Find a card beside an object and scan it. The first stamp lands here the moment the object opens."
                  : "Each card you scan adds a stamp. Open the ones you have not met yet."}
            </p>
            {remaining === 0 ? null : (
              <Link
                href="/scan"
                className="mt-6 inline-flex items-center gap-3 bg-ink px-5 py-3 text-[13px] font-medium text-paper transition-colors hover:bg-oxblood"
              >
                {passport.collected === 0 ? "Scan your first card" : "Scan another card"}
                <span aria-hidden>→</span>
              </Link>
            )}
          </div>
        </section>

        <section aria-labelledby="stamps-heading" className="mt-16">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-oxblood">
            The collection
          </p>
          <h2 id="stamps-heading" className="mt-3 font-serif text-[clamp(1.8rem,3vw,2.4rem)] tracking-tight">
            Stamps
          </h2>

          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-5">
            {passport.exhibits.map((exhibit, index) => {
              const collected = exhibit.seenAt !== null;
              const tilt = STAMP_TILT[index % STAMP_TILT.length];

              return (
                <li key={exhibit.id} className="text-center">
                  <Link
                    href={`/exhibits/${exhibit.slug}`}
                    className="group block"
                    aria-label={`${exhibit.title}, ${collected ? "collected" : "not collected"}`}
                  >
                    <svg
                      viewBox="0 0 120 120"
                      aria-hidden="true"
                      className={`mx-auto h-32 w-32 transition-transform duration-500 group-hover:rotate-0 group-hover:scale-105 ${
                        collected ? "text-oxblood" : "text-ink/25"
                      }`}
                      style={{ transform: `rotate(${tilt}deg)` }}
                    >
                      <circle
                        cx="60"
                        cy="60"
                        r="55"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={collected ? 2.5 : 1.5}
                        strokeDasharray={collected ? undefined : "3 5"}
                      />
                      <circle
                        cx="60"
                        cy="60"
                        r="46"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1"
                        opacity={collected ? 0.7 : 0.6}
                      />
                      <text
                        x="60"
                        y="38"
                        textAnchor="middle"
                        fontSize="7.5"
                        letterSpacing="2.4"
                        fill="currentColor"
                        style={{ fontFamily: "var(--font-code), monospace" }}
                      >
                        DHAROHAR
                      </text>
                      <text
                        x="60"
                        y="68"
                        textAnchor="middle"
                        fontSize="25"
                        fill="currentColor"
                        style={{ fontFamily: "var(--font-display), serif" }}
                      >
                        {exhibit.code}
                      </text>
                      <text
                        x="60"
                        y="88"
                        textAnchor="middle"
                        fontSize="7"
                        letterSpacing="2"
                        fill="currentColor"
                        style={{ fontFamily: "var(--font-code), monospace" }}
                      >
                        {collected ? "COLLECTED" : "NOT YET"}
                      </text>
                    </svg>
                    <p className="mt-4 font-serif text-lg leading-tight tracking-tight transition-colors group-hover:text-oxblood">
                      {exhibit.title}
                    </p>
                  </Link>
                  <p className="mt-1 text-xs text-ink-soft">{exhibit.room}</p>
                  <p className="mt-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-ink-soft">
                    {exhibit.seenAt ? formatDate(exhibit.seenAt) : "—"}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="badges-heading" className="mt-16 border-t border-ink/10 pt-10">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-oxblood">
            Milestones
          </p>
          <h2 id="badges-heading" className="mt-3 font-serif text-[clamp(1.8rem,3vw,2.4rem)] tracking-tight">
            Badges
          </h2>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {passport.badges.map((badge) => (
              <li
                key={badge.id}
                className={`flex gap-4 border p-4 ${
                  badge.earned ? "border-brass bg-paper" : "border-dashed border-ink/15"
                }`}
              >
                <span
                  aria-hidden
                  className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full border text-sm ${
                    badge.earned
                      ? "border-brass bg-brass text-paper"
                      : "border-ink/20 text-ink/30"
                  }`}
                >
                  {badge.earned ? "✓" : "·"}
                </span>
                <div>
                  <p className={`font-serif text-lg leading-tight ${badge.earned ? "" : "text-ink-soft"}`}>
                    {badge.label}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-soft">{badge.detail}</p>
                  <p
                    className={`mt-2 font-mono text-[10.5px] uppercase tracking-[0.16em] ${
                      badge.earned ? "text-brass" : "text-ink-soft"
                    }`}
                  >
                    {badge.earned ? "Earned" : "Locked"}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="my-reviews-heading" className="mt-16 border-t border-ink/10 pt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-oxblood">
                In your words
              </p>
              <h2
                id="my-reviews-heading"
                className="mt-3 font-serif text-[clamp(1.8rem,3vw,2.4rem)] tracking-tight"
              >
                Your reviews
              </h2>
            </div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-ink-soft">
              {passport.reviews.length} written
            </p>
          </div>

          {passport.reviews.length === 0 ? (
            <div className="mt-8 border border-dashed border-ink/20 px-6 py-12 text-center">
              <p className="font-serif text-xl">Nothing written yet.</p>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">
                Open an exhibit and tell the next visitor what to notice.
              </p>
              <Link
                href="/exhibits"
                className="mt-5 inline-block font-mono text-[11px] uppercase tracking-[0.2em] text-oxblood hover:underline"
              >
                Browse the collection →
              </Link>
            </div>
          ) : (
            <ul className="mt-8 grid gap-4 md:grid-cols-2">
              {passport.reviews.map((review) => (
                <li key={review.id} className="border border-ink/10 bg-paper p-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <Link
                      href={`/exhibits/${review.exhibit.slug}`}
                      className="font-serif text-xl tracking-tight hover:text-oxblood"
                    >
                      {review.exhibit.title}
                    </Link>
                    <p
                      aria-label={`${review.rating} out of 5`}
                      className="text-sm tracking-widest text-brass"
                    >
                      {"★".repeat(review.rating)}
                      <span className="text-ink/20">{"★".repeat(5 - review.rating)}</span>
                    </p>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-ink-soft">{review.body}</p>
                  <p className="mt-4 font-mono text-[10.5px] uppercase tracking-[0.16em] text-ink-soft">
                    {formatDate(review.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
