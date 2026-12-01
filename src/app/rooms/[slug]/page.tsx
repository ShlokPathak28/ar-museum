import type { Metadata } from "next";
import { notFound } from "next/navigation";

import ExhibitCard from "@/components/exhibit/ExhibitCard";
import RoomStage from "@/components/room/RoomStage";
import PageMasthead from "@/components/site/PageMasthead";
import PagerNav from "@/components/site/PagerNav";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";
import { accentForTags } from "@/lib/accent";
import { prisma } from "@/lib/db";
import { sortRoomsByFloor } from "@/lib/floor";
import { ROOM_MARKERS } from "@/lib/room-markers";
import { absoluteUrl, siteName } from "@/lib/site";

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const rooms = await prisma.room.findMany({ select: { slug: true } });
  return rooms.map((room) => ({ slug: room.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const room = await prisma.room.findUnique({
    where: { slug },
    select: { name: true, floor: true, intro: true },
  });

  if (!room) return { title: "Room not found" };

  const description = room.intro ?? `${room.name}, ${room.floor}, at ${siteName}.`;

  return {
    title: room.name,
    description,
    alternates: { canonical: `/rooms/${slug}` },
    openGraph: {
      type: "website",
      title: `${room.name} · ${siteName}`,
      description,
      url: absoluteUrl(`/rooms/${slug}`),
    },
  };
}

export default async function RoomPage({ params }: Props) {
  const { slug } = await params;

  const [room, allRooms] = await Promise.all([
    prisma.room.findUnique({
      where: { slug },
      include: {
        exhibits: {
          where: { status: "PUBLISHED" },
          orderBy: { code: "asc" },
        },
      },
    }),
    prisma.room.findMany({ select: { slug: true, name: true, floor: true } }),
  ]);

  if (!room) notFound();

  // The neighbours in walking order (ground floor first), for the pager below.
  const walk = sortRoomsByFloor(allRooms);
  const at = walk.findIndex((entry) => entry.slug === room.slug);
  const previousRoom = at > 0 ? walk[at - 1] : null;
  const nextRoom = at >= 0 && at < walk.length - 1 ? walk[at + 1] : null;

  // Markers exist for every exhibit in the room's marker table; an unpublished
  // object drops out without leaving a dead link.
  const hotspots = (ROOM_MARKERS[room.slug] ?? []).flatMap((marker) => {
    const exhibit = room.exhibits.find((item) => item.code === marker.code);
    if (!exhibit) return [];

    return [
      {
        id: exhibit.id,
        code: exhibit.code,
        label: exhibit.title,
        href: `/exhibits/${exhibit.slug}`,
        u: marker.u,
        v: marker.v,
      },
    ];
  });

  const credit = room.panoramaCredit;

  return (
    <>
      <SiteHeader />
      <PageMasthead
        back={{ href: "/rooms", label: "Rooms" }}
        eyebrow={`${room.floor} · ${room.exhibits.length} ${
          room.exhibits.length === 1 ? "object" : "objects"
        }`}
        title={room.name}
        lede={room.intro ?? undefined}
      />

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-8">
        <div className="pt-12">
          {room.panoramaUrl ? (
            <>
              <RoomStage
                src={room.panoramaUrl}
                alt={`360° panorama of ${room.name}`}
                hotspots={hotspots}
              />
              <p className="mt-3 flex flex-wrap justify-between gap-2 border-t border-ink/10 pt-3 text-xs leading-relaxed text-ink-soft">
                <span>Drag to look. Tap a marker to open the object.</span>
                <span>Panorama: {credit ?? "Dharohar"}</span>
              </p>
            </>
          ) : (
            <div className="border border-dashed border-ink/20 bg-paper/60 px-6 py-16 text-center">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-soft">
                360° scan pending
              </p>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">
                This room has not been photographed yet. The objects below are ready to browse.
              </p>
            </div>
          )}
        </div>

        <section aria-labelledby="room-exhibits" className="mt-16">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-oxblood">
                On these walls
              </p>
              <h2
                id="room-exhibits"
                className="mt-3 font-serif text-[clamp(1.8rem,3vw,2.4rem)] tracking-tight"
              >
                In this room
              </h2>
            </div>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-ink-soft">
              {room.exhibits.length} {room.exhibits.length === 1 ? "object" : "objects"}
            </span>
          </div>

          {room.exhibits.length === 0 ? (
            <p className="mt-6 border border-dashed border-ink/20 px-5 py-8 text-center text-sm text-ink-soft">
              Nothing published in this room yet.
            </p>
          ) : (
            <ul className="exhibit-grid mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {room.exhibits.map((exhibit) => (
                <li key={exhibit.id}>
                  <ExhibitCard
                    showSummary
                    exhibit={{
                      slug: exhibit.slug,
                      code: exhibit.code,
                      title: exhibit.title,
                      era: exhibit.era,
                      roomName: room.name,
                      summary: exhibit.summary,
                      heroImage: exhibit.heroImage,
                      hasModel: Boolean(exhibit.modelUrl),
                      accent: accentForTags(exhibit.tags).color,
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <PagerNav
          label="More rooms"
          previous={
            previousRoom
              ? { href: `/rooms/${previousRoom.slug}`, kicker: `Previous room · ${previousRoom.floor}`, title: previousRoom.name }
              : null
          }
          next={
            nextRoom
              ? { href: `/rooms/${nextRoom.slug}`, kicker: `Next room · ${nextRoom.floor}`, title: nextRoom.name }
              : null
          }
        />
      </main>
      <SiteFooter />
    </>
  );
}
