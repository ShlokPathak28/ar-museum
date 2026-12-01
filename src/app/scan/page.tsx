import type { Metadata } from "next";
import { Suspense } from "react";

import PageMasthead from "@/components/site/PageMasthead";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";
import { prisma } from "@/lib/db";

import ScanPanel from "./ScanPanel";
import UnknownCodeNotice from "./UnknownCodeNotice";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Scan an exhibit",
  description:
    "Point your camera at the QR card beside an exhibit, or type its short code to open the object.",
  alternates: { canonical: "/scan" },
};

const STEPS = [
  {
    step: "01",
    title: "Find the card",
    body: "Every object in the gallery has an A6 card with a QR and a short code printed under it.",
  },
  {
    step: "02",
    title: "Scan or type",
    body: "The camera stays on this device — nothing is uploaded. No camera? Type the four-character code.",
  },
  {
    step: "03",
    title: "The object opens",
    body: "History, materials, the 3D model, AR placement and the room walkthrough, all on one page.",
  },
];

export default async function ScanPage() {
  const exhibits = await prisma.exhibit.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { code: "asc" },
    select: { code: true, title: true },
  });

  return (
    <>
      <SiteHeader />
      <PageMasthead
        eyebrow="Entry point"
        title="Scan the card"
        lede="The QR is the front door. Point the camera at a card and the exhibit opens by itself; if the camera is unavailable, the short code does the same job."
      />

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-8">
        <Suspense fallback={null}>
          <UnknownCodeNotice />
        </Suspense>
        <ScanPanel codes={exhibits} />

        <section aria-labelledby="how-heading" className="mt-20">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-oxblood">
            Three steps
          </p>
          <h2 id="how-heading" className="mt-3 font-serif text-[clamp(1.8rem,3vw,2.4rem)] tracking-tight">
            How the entry works
          </h2>
          <ol className="mt-8 grid gap-10 sm:grid-cols-3 sm:gap-0">
            {STEPS.map((item, index) => (
              <li
                key={item.step}
                className={`relative border-t-2 border-ink/15 pt-6 ${
                  index > 0 ? "sm:pl-8" : ""
                } ${index < STEPS.length - 1 ? "sm:pr-8" : ""}`}
              >
                {/* a brass tick on the rule marks where each step begins */}
                <span
                  aria-hidden
                  className={`absolute -top-[2px] h-[2px] w-10 bg-brass ${index > 0 ? "sm:left-8" : "left-0"}`}
                />
                <span className="font-serif text-5xl leading-none tracking-tight text-brass">
                  {item.step}
                </span>
                <h3 className="mt-5 font-serif text-2xl leading-tight tracking-tight">
                  {item.title}
                </h3>
                <p className="mt-3 max-w-[18rem] text-sm leading-relaxed text-ink-soft">
                  {item.body}
                </p>
              </li>
            ))}
          </ol>
          <p className="mt-10 max-w-xl text-sm leading-relaxed text-ink-soft">
            The camera needs a secure (HTTPS) connection. If it will not start, the short code
            works everywhere.
          </p>
        </section>
      </main>
      <SiteFooter hideScanCta />
    </>
  );
}
