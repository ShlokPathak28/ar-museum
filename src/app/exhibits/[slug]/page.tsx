import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import ExhibitViewer from "@/components/exhibit/ExhibitViewer";
import PageMasthead from "@/components/site/PageMasthead";
import PagerNav from "@/components/site/PagerNav";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";
import { prisma } from "@/lib/db";
import { absoluteUrl, siteName, siteUrl } from "@/lib/site";
import type { HotspotData } from "@/types/exhibit";

import ReviewSection from "./ReviewSection";

export const revalidate = 60;

type Params = { params: Promise<{ slug: string }> };

/** Exhibits published at build time get prerendered; anything added later is ISR. */
export async function generateStaticParams() {
  const exhibits = await prisma.exhibit.findMany({
    where: { status: "PUBLISHED" },
    select: { slug: true },
  });

  return exhibits.map((exhibit) => ({ slug: exhibit.slug }));
}

/** `facts` is a JSON string column, so it has to be parsed defensively. */
function parseFacts(raw: string): string[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value)
      ? value.filter((fact): fact is string => typeof fact === "string")
      : [];
  } catch {
    return [];
  }
}

const COUNT_WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

/** "Four things to notice": the heading follows however many facts the curator wrote. */
function countWord(count: number): string {
  return COUNT_WORDS[count] ?? String(count);
}

function formatYear(year: number): string {
  return year < 0 ? `${Math.abs(year)} BCE` : `${year} CE`;
}

function formatRange(start: number | null, end: number | null): string | null {
  if (start === null && end === null) return null;
  if (start !== null && end !== null) {
    return start === end ? formatYear(start) : `${formatYear(start)} – ${formatYear(end)}`;
  }
  return formatYear((start ?? end) as number);
}

/** schema.org wants an ISO date; the collection only knows a year. */
function isoYear(year: number | null): string | undefined {
  if (year === null || year === 0) return undefined;
  const magnitude = String(Math.abs(year)).padStart(4, "0");
  return year < 0 ? `-${magnitude}` : magnitude;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const exhibit = await prisma.exhibit.findUnique({
    where: { slug, status: "PUBLISHED" },
    select: { title: true, subtitle: true, summary: true, heroImage: true },
  });

  if (!exhibit) return { title: "Exhibit not found" };

  const description = exhibit.subtitle ?? exhibit.summary;

  return {
    title: exhibit.title,
    description,
    alternates: { canonical: `/exhibits/${slug}` },
    openGraph: {
      type: "article",
      title: `${exhibit.title} · ${siteName}`,
      description,
      url: absoluteUrl(`/exhibits/${slug}`),
    },
    twitter: {
      card: "summary_large_image",
      title: `${exhibit.title} · ${siteName}`,
      description,
    },
  };
}

export default async function ExhibitPage({ params }: Params) {
  const { slug } = await params;

  const [exhibit, reviewStats, order] = await Promise.all([
    prisma.exhibit.findUnique({
      where: { slug },
      include: {
        room: true,
        hotspots: { orderBy: { order: "asc" } },
        gallery: { orderBy: { order: "asc" } },
        reviews: {
          where: { status: "VISIBLE" },
          orderBy: { createdAt: "desc" },
          take: 12,
          select: {
            id: true,
            rating: true,
            body: true,
            createdAt: true,
            user: { select: { name: true } },
          },
        },
      },
    }),
    // A separate aggregate so the average covers every review, not just the
    // twelve rendered below.
    prisma.review.aggregate({
      where: { exhibit: { slug }, status: "VISIBLE" },
      _avg: { rating: true },
      _count: { _all: true },
    }),
    // The whole (small) collection in code order, to find the neighbours.
    prisma.exhibit.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { code: "asc" },
      select: { slug: true, code: true, title: true },
    }),
  ]);

  if (!exhibit || exhibit.status !== "PUBLISHED") notFound();

  const here = order.findIndex((entry) => entry.slug === exhibit.slug);
  const previous = here > 0 ? order[here - 1] : null;
  const next = here >= 0 && here < order.length - 1 ? order[here + 1] : null;

  const facts = parseFacts(exhibit.facts);
  const paragraphs = exhibit.body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  const modelMedia = exhibit.gallery.find((media) => media.kind === "MODEL");
  const modelUrl = exhibit.modelUrl ?? modelMedia?.url;
  const period = formatRange(exhibit.yearStart, exhibit.yearEnd);

  const hotspots: HotspotData[] = exhibit.hotspots.map((hotspot) => ({
    id: hotspot.id,
    label: hotspot.label,
    body: hotspot.body,
    x: hotspot.posX,
    y: hotspot.posY,
    z: hotspot.posZ,
  }));

  const caption = modelMedia?.credit
    ? `${modelMedia.credit}. Placeholder asset until this object is scanned.`
    : "Placeholder model, pending a scan of the object.";

  const reviews = exhibit.reviews.map((review) => ({
    id: review.id,
    rating: review.rating,
    body: review.body,
    createdAt: review.createdAt.toISOString(),
    authorName: review.user.name,
  }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: exhibit.title,
    alternateName: exhibit.subtitle ?? undefined,
    description: exhibit.summary,
    identifier: exhibit.code,
    url: absoluteUrl(`/exhibits/${exhibit.slug}`),
    image: absoluteUrl(exhibit.heroImage),
    dateCreated: isoYear(exhibit.yearStart),
    temporalCoverage: exhibit.era,
    keywords: exhibit.tags
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean)
      .join(", "),
    isPartOf: {
      "@type": "Museum",
      name: "Dharohar Museum of Material Culture",
      url: siteUrl,
    },
    contentLocation: { "@type": "Place", name: exhibit.room.name },
  };

  return (
    <>
      <SiteHeader />
      <PageMasthead
        back={{ href: "/exhibits", label: "Collection" }}
        eyebrow={`${exhibit.room.name} · ${exhibit.code}`}
        title={exhibit.title}
        lede={exhibit.subtitle ?? exhibit.summary}
        aside={
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-chalk/50">
            {exhibit.era}
            {period ? ` · ${period}` : ""}
          </p>
        }
      />

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-8">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />

        <div className="grid gap-10 pt-12 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            {modelUrl ? (
              <ExhibitViewer
                modelUrl={modelUrl}
                alt={exhibit.title}
                hotspots={hotspots}
                caption={caption}
                usdzUrl={exhibit.modelUsdz}
                posterSrc={exhibit.heroImage}
              />
            ) : (
              <div className="mt-8 border border-dashed border-ink/20 bg-paper/60 px-6 py-10 text-center">
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-soft">
                  No 3D model yet
                </p>
                <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">
                  This object is documented in text and images. Its scan is scheduled for a later
                  phase of the project.
                </p>
              </div>
            )}

            <div className="mt-12 max-w-[62ch]">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-oxblood">
                About this object
              </p>
              <div className="mt-5 space-y-5 text-[15px] leading-[1.8] text-ink/90">
                {paragraphs.map((paragraph, index) => (
                  <p
                    key={index}
                    className={
                      index === 0
                        ? "font-serif text-[1.35rem] leading-[1.5] tracking-tight text-ink"
                        : undefined
                    }
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>
          </div>

          <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
            <div className="overflow-hidden border border-ink/12 bg-paper">
              <div className="p-2">
                <Image
                  src={exhibit.heroImage}
                  alt={exhibit.title}
                  width={1200}
                  height={900}
                  sizes="(min-width: 1024px) 30vw, 100vw"
                  className="aspect-[4/3] w-full bg-chalk-deep object-cover"
                />
              </div>
              <dl className="grid grid-cols-2 gap-x-5 gap-y-5 border-t border-ink/10 p-5">
                <div>
                  <dt className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-ink-soft">
                    Code
                  </dt>
                  <dd className="mt-1.5 font-serif text-2xl leading-none tracking-tight">
                    {exhibit.code}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-ink-soft">
                    Room
                  </dt>
                  <dd className="mt-1.5 font-serif text-lg leading-tight">
                    <Link
                      href={`/rooms/${exhibit.room.slug}`}
                      className="transition-colors hover:text-oxblood"
                    >
                      {exhibit.room.name}
                    </Link>
                    <span className="mt-0.5 block font-sans text-xs text-ink-soft">
                      {exhibit.room.floor}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-ink-soft">
                    Era
                  </dt>
                  <dd className="mt-1.5 font-serif text-lg leading-tight">{exhibit.era}</dd>
                </div>
                {period ? (
                  <div>
                    <dt className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-ink-soft">
                      Date
                    </dt>
                    <dd className="mt-1.5 font-serif text-lg leading-tight">{period}</dd>
                  </div>
                ) : null}
              </dl>
            </div>

            {facts.length > 0 ? (
              <section className="border border-ink/12 bg-paper p-5">
                <h2 className="font-serif text-xl tracking-tight">
                  {facts.length === 1 ? "One thing to notice" : `${countWord(facts.length)} things to notice`}
                </h2>
                <ol className="mt-4 space-y-3 text-sm leading-relaxed">
                  {facts.map((fact, index) => (
                    <li key={fact} className="flex gap-3">
                      <span className="mt-0.5 font-mono text-[11px] text-brass">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span>{fact}</span>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}

            <div className="border border-ink/12 bg-paper p-5 text-sm">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-oxblood">
                In your hand
              </p>
              <p className="mt-3 leading-relaxed text-ink-soft">
                {modelUrl
                  ? "Open this page on a phone and tap “Place in your room” to set the object down at real scale."
                  : "This exhibit has no AR mode yet."}
              </p>
              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
                <Link
                  href={`/rooms/${exhibit.room.slug}`}
                  className="font-medium text-oxblood hover:underline"
                >
                  See it in the room →
                </Link>
                <Link href="/markers" className="font-medium text-oxblood hover:underline">
                  Print the marker card →
                </Link>
              </div>
            </div>
          </aside>
      </div>

      <PagerNav
        label="More objects"
        previous={
          previous
            ? { href: `/exhibits/${previous.slug}`, kicker: `Previous · ${previous.code}`, title: previous.title }
            : null
        }
        next={
          next
            ? { href: `/exhibits/${next.slug}`, kicker: `Next · ${next.code}`, title: next.title }
            : null
        }
      />

      <ReviewSection
        exhibitId={exhibit.id}
        slug={exhibit.slug}
        reviews={reviews}
        average={reviewStats._avg.rating}
        count={reviewStats._count._all}
      />
      </main>
      <SiteFooter />
    </>
  );
}
