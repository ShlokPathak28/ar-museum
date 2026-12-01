import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import PageMasthead from "@/components/site/PageMasthead";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";
import { prisma } from "@/lib/db";
import { floorRank, sortRoomsByFloor } from "@/lib/floor";
import { ROOM_MARKERS } from "@/lib/room-markers";

// Room copy changes from the studio, rarely.
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Rooms",
  description: "The rooms of the Dharohar Museum, each with a 360° view and its objects.",
  alternates: { canonical: "/rooms" },
};

export default async function RoomsPage() {
  const roomRows = await prisma.room.findMany({
    orderBy: { name: "asc" },
    include: {
      exhibits: {
        where: { status: "PUBLISHED" },
        orderBy: { code: "asc" },
        select: { id: true, code: true, title: true, slug: true },
      },
    },
  });

  const rooms = sortRoomsByFloor(roomRows);

  // The building, top floor first, the way you would read an elevation.
  const byFloor = new Map<string, typeof rooms>();
  for (const room of rooms) byFloor.set(room.floor, [...(byFloor.get(room.floor) ?? []), room]);
  const storeys = [...byFloor].sort(([a], [b]) => floorRank(b) - floorRank(a));

  return (
    <>
      <SiteHeader />
      <PageMasthead
        eyebrow={`${rooms.length} ${rooms.length === 1 ? "room" : "rooms"} · ${storeys.length} ${
          storeys.length === 1 ? "floor" : "floors"
        }`}
        title="The rooms"
        lede="Each room has a 360° view you can steer by hand or by moving your phone. The markers on the panorama open the object they sit beside."
      />

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-8">
        {rooms.length === 0 ? (
          <div className="mt-12 border border-dashed border-ink/20 bg-paper/60 px-6 py-14 text-center">
            <p className="font-serif text-xl">No rooms are open yet.</p>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">
              Rooms appear here once they have been added in the Studio.
            </p>
          </div>
        ) : (
          <>
            {/* The building at a glance: one bar per floor, the top floor first. */}
            <nav aria-label="The building" className="mt-12">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-oxblood">
                The building
              </p>
              <ol className="mt-4 border-y border-ink/15">
                {storeys.map(([floor, inFloor]) => (
                  <li
                    key={floor}
                    className="grid gap-x-8 gap-y-2 border-b border-ink/10 py-4 last:border-b-0 sm:grid-cols-[10rem_1fr] sm:items-center"
                  >
                    <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-ink-soft">
                      {floor}
                    </p>
                    <ul className="flex flex-wrap gap-x-8 gap-y-2">
                      {inFloor.map((room) => (
                        <li key={room.id}>
                          <Link
                            href={`/rooms/${room.slug}`}
                            className="group inline-flex items-baseline gap-3 border-l-2 border-brass pl-3 transition-colors hover:border-oxblood"
                          >
                            <span className="font-serif text-xl tracking-tight transition-colors group-hover:text-oxblood">
                              {room.name}
                            </span>
                            <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-soft">
                              {room.exhibits.length}{" "}
                              {room.exhibits.length === 1 ? "object" : "objects"}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            </nav>

            <ul className="exhibit-grid mt-14 grid gap-x-8 gap-y-14 sm:grid-cols-2">
              {rooms.map((room, index) => {
                const markers = ROOM_MARKERS[room.slug] ?? [];
                return (
                  <li key={room.id} className="group">
                    {/* The image is the same link as "Enter 360° view" below, so it stays out of the tab order. */}
                    <Link
                      href={`/rooms/${room.slug}`}
                      tabIndex={-1}
                      aria-hidden
                      className="relative block aspect-[2/1] overflow-hidden bg-vault shadow-[0_32px_70px_-45px_rgba(22,20,15,0.85)] transition-transform duration-500 group-hover:-translate-y-1"
                    >
                      {room.panoramaUrl ? (
                        // A wider layer that drifts sideways on hover, so the picture shows it is a
                        // surround view. Pins ride on the same layer, so they stay on their objects.
                        <div className="absolute -top-[9%] left-0 h-[118%] w-[118%] -translate-x-[7.625%] transition-transform duration-700 ease-out motion-safe:group-hover:-translate-x-[15.25%] motion-safe:group-hover:duration-[7000ms] motion-safe:group-hover:ease-linear">
                          <Image
                            src={room.panoramaUrl}
                            alt=""
                            fill
                            sizes="(min-width: 640px) 55vw, 120vw"
                            // The first two are the first row on a desktop grid and the whole page
                            // above the fold on a phone; the rest can wait.
                            loading={index < 2 ? "eager" : "lazy"}
                            fetchPriority={index === 0 ? "high" : undefined}
                            className="object-cover opacity-90 transition-opacity duration-700 group-hover:opacity-100"
                          />
                          {markers.map((marker) => (
                            <span
                              key={marker.code}
                              className="absolute -translate-x-1/2 -translate-y-1/2"
                              style={{ left: `${marker.u * 100}%`, top: `${marker.v * 100}%` }}
                            >
                              <span className="block h-3 w-3 rounded-full border-2 border-vault bg-brass-pale shadow-[0_0_0_5px_rgba(226,200,148,0.35)]" />
                              <span className="absolute left-1/2 top-full mt-1.5 -translate-x-1/2 bg-vault/85 px-1.5 py-0.5 font-mono text-[10px] tracking-[0.12em] text-brass-pale opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                                {marker.code}
                              </span>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <div className="grid h-full place-items-center px-4 text-center font-mono text-[10.5px] uppercase tracking-[0.16em] text-chalk/50">
                          Panorama pending
                        </div>
                      )}

                      <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-vault via-vault/10 to-transparent"
                      />
                      <span className="absolute right-4 top-4 border border-chalk/30 bg-vault/50 px-2 py-1 font-mono text-[10.5px] uppercase tracking-[0.2em] text-chalk/80">
                        360°
                      </span>
                      <div className="absolute inset-x-0 bottom-0 hidden items-end justify-between gap-4 p-5 sm:flex">
                        <div>
                          <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-brass-light">
                            {room.floor}
                          </p>
                          <p className="mt-1 font-serif text-3xl tracking-tight text-chalk">
                            {room.name}
                          </p>
                        </div>
                        <span className="shrink-0 whitespace-nowrap font-mono text-[10.5px] uppercase tracking-[0.14em] text-chalk/60">
                          {room.exhibits.length} {room.exhibits.length === 1 ? "object" : "objects"}
                        </span>
                      </div>
                    </Link>

                    {/* On a phone the picture is too short to carry the title over it; from sm up this is the screen-reader copy of the overlay (the picture link is hidden from them). */}
                    <div className="mt-4 sm:sr-only">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-oxblood">
                        {room.floor}
                      </p>
                      <h2 className="mt-1 font-serif text-3xl tracking-tight">{room.name}</h2>
                    </div>

                    {room.intro ? (
                      <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-soft">
                        {room.intro}
                      </p>
                    ) : null}

                    {room.exhibits.length > 0 ? (
                      <div className="mt-4">
                        <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-ink-soft">
                          In this room
                        </p>
                        <ul className="mt-2 flex flex-wrap gap-2">
                          {room.exhibits.map((exhibit) => (
                            <li key={exhibit.id}>
                              <Link
                                href={`/exhibits/${exhibit.slug}`}
                                className="inline-flex items-baseline gap-2 border border-ink/15 px-2.5 py-1.5 text-[13px] transition-colors hover:border-ink/40 hover:text-oxblood"
                              >
                                <span className="font-mono text-[10.5px] tracking-[0.1em] text-ink-soft">
                                  {exhibit.code}
                                </span>
                                {exhibit.title}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    <Link
                      href={`/rooms/${room.slug}`}
                      className="mt-5 inline-flex items-center gap-3 text-[13px] font-medium text-ink transition-colors hover:text-oxblood"
                    >
                      Enter 360° view
                      <span
                        aria-hidden
                        className="h-px w-8 bg-oxblood transition-[width] duration-300 group-hover:w-14"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
