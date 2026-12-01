"use client";

import { useEffect, useRef, useState } from "react";

import { createOpening, type Opening, type ScanData } from "./opening/engine";

/**
 * The opening on the home page: the lead object is laser-scanned in front of you
 * as a point cloud, which then settles onto its photograph in the hero and
 * dissolves into it.
 *
 * It is decoration, not a gate. The page behind is already rendered; this layer
 * only sits over it until the take has played. Skip (or Escape / Enter / Space)
 * jumps to the landing. `prefers-reduced-motion` removes the layer from the
 * layout in CSS, and the <noscript> rule covers the one case CSS cannot: without
 * JavaScript nothing would ever remove the opaque curtain, so it must not exist.
 *
 * The hero marks what it needs with `data-opening="text"` (hidden until the
 * cloud has dissolved) and `data-opening="slot"` (the photograph it lands on).
 */
const SCAN_URL = "/opening/bidri-scan.json";
const TITLE = "Bidri Hookah Base";
const CAPTION = "BLACK METAL, SILVER MEMORY";
const READOUT = {
  long: "RECONSTRUCTING · DECCAN SULTANATES · c. 1650–1700",
  short: "DECCAN SULTANATES · c. 1650–1700",
  detail: "ZINC–COPPER ALLOY · SILVER INLAY · BH02",
};
/** If the scan has not arrived by now, the page is shown instead. */
const GIVE_UP_MS = 5000;
/** The Skip button leaves this long after the take starts. */
const SKIP_VISIBLE_MS = 2000;
/** Do not hold the intro for the web fonts: a short grace period, then the fallback serif is good enough. */
const FONT_GRACE_MS = 450;
const PLAYED_KEY = "dharohar-opening-played";

export default function PointCloudOpening() {
  const [gone, setGone] = useState(false);
  const [playing, setPlaying] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const curtainRef = useRef<HTMLDivElement>(null);
  const openingRef = useRef<Opening | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const curtain = curtainRef.current;
    if (!stage || !canvas || !curtain) return;

    let cancelled = false;
    // The page must not scroll under the take, but hiding the scrollbar would shift the
    // layout when it returns, so scrolling is blocked rather than the overflow.
    const stop = (event: Event) => event.preventDefault();
    const stopKeys = new Set([" ", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"]);
    const onScrollKey = (event: KeyboardEvent) => {
      if (stopKeys.has(event.key)) event.preventDefault();
    };
    window.addEventListener("wheel", stop, { passive: false });
    window.addEventListener("touchmove", stop, { passive: false });
    window.addEventListener("keydown", onScrollKey);
    const unlock = () => {
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchmove", stop);
      window.removeEventListener("keydown", onScrollKey);
    };
    // Returning null does not run this effect's cleanup, so release the lock here too.
    const bail = () => {
      unlock();
      if (!cancelled) setGone(true);
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      bail();
      return;
    }

    // Once per browser session: coming back to the home page goes straight to it.
    try {
      if (window.sessionStorage.getItem(PLAYED_KEY)) {
        bail();
        return;
      }
    } catch {
      // storage blocked: play every time, as before
    }

    const styles = getComputedStyle(stage);
    const serif = styles.getPropertyValue("--font-serif").trim() || "Georgia, serif";
    const mono = styles.getPropertyValue("--font-mono").trim() || "ui-monospace, monospace";

    const fonts = Promise.race([
      Promise.all([
        document.fonts.load(`500 40px ${serif}`, "Dharohar"),
        document.fonts.load(`11px ${mono}`, "A"),
      ]).catch(() => undefined),
      new Promise((resolve) => window.setTimeout(resolve, FONT_GRACE_MS)),
    ]);
    const scan = fetch(SCAN_URL).then((response) => {
      if (!response.ok) throw new Error(`scan ${response.status}`);
      return response.json() as Promise<ScanData>;
    });

    let hideSkip = 0;
    const giveUp = window.setTimeout(bail, GIVE_UP_MS);
    Promise.all([scan, fonts])
      .then(([data]) => {
        window.clearTimeout(giveUp);
        if (cancelled) return;
        const opening = createOpening({
          stage,
          canvas,
          curtain,
          hallText: Array.from(document.querySelectorAll<HTMLElement>('[data-opening="text"]')),
          slot: document.querySelector<HTMLElement>('[data-opening="slot"]'),
          scan: data,
          title: TITLE,
          caption: CAPTION,
          readout: READOUT,
          serif,
          mono,
          onDone: bail,
        });
        openingRef.current = opening;
        // Marked when the take actually starts (not when the effect runs), so React's
        // dev-mode double effect cannot swallow the first play.
        try {
          window.sessionStorage.setItem(PLAYED_KEY, "1");
        } catch {
          // storage blocked: play every time
        }
        setPlaying(true);
        opening.start();
        // Skip is only useful early on; by now the cloud is about to land, so take it away.
        hideSkip = window.setTimeout(() => setPlaying(false), SKIP_VISIBLE_MS);
      })
      .catch(bail);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Enter" || event.key === " ") {
        openingRef.current?.skip();
      }
    };
    window.addEventListener("keydown", onKey);

    return () => {
      cancelled = true;
      window.clearTimeout(giveUp);
      window.clearTimeout(hideSkip);
      window.removeEventListener("keydown", onKey);
      openingRef.current?.destroy();
      openingRef.current = null;
      unlock();
    };
  }, []);

  if (gone) return null;

  // Pointer position relative to the scan frame, which is no longer at the viewport origin.
  const track = (event: React.PointerEvent, on: boolean) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (rect) openingRef.current?.pointer(event.clientX - rect.left, event.clientY - rect.top, on);
  };

  return (
    <div
      className="opening cursor-crosshair"
      onPointerMove={(event) => track(event, true)}
      onPointerDown={(event) => track(event, true)}
      onPointerLeave={() => openingRef.current?.pointer(-999, -999, false)}
    >
      <noscript dangerouslySetInnerHTML={{ __html: "<style>.opening{display:none}</style>" }} />
      {/* Runs while the HTML is parsed, before first paint: a visitor who has already seen the
          take this session never gets the opaque curtain, rather than a flash until hydration. */}
      <script
        dangerouslySetInnerHTML={{
          __html: `try{if(sessionStorage.getItem(${JSON.stringify(PLAYED_KEY)})){var s=document.createElement("style");s.textContent=".opening{display:none}";document.head.appendChild(s)}}catch(e){}`,
        }}
      />
      {/* The curtain covers the whole screen; the scan itself is held to the site's content column. */}
      <div ref={curtainRef} className="absolute inset-0 bg-vault" aria-hidden="true" />
      <div
        ref={stageRef}
        className="absolute inset-y-0 left-1/2 w-[min(calc(100%-2.5rem),69.5rem)] -translate-x-1/2 sm:w-[min(calc(100%-4rem),68rem)]"
      >
        <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" aria-hidden="true" />
        {playing ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              openingRef.current?.skip();
              setPlaying(false);
            }}
            className="absolute right-0 top-4 border border-brass-light/25 bg-vault/60 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-brass-pale transition-colors hover:border-brass-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-pale"
          >
            Skip intro
          </button>
        ) : null}
      </div>
    </div>
  );
}
