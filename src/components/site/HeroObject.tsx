"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

/**
 * The lead object in the hero, with a focus effect. While the pointer is over
 * the object itself (tested against the image's own alpha, so the empty space
 * around it does nothing) the section gets `data-focus="object"`; the CSS in
 * globals.css then blurs the rest of the hero, lifts the object with a brass
 * halo, and lets a specular highlight follow the cursor across its surface.
 *
 * The photo and the highlight live in ONE padded stage that the lift transform
 * is applied to, so they always scale together. The hit test runs on the
 * unscaled outer box and maps the pointer back through that scale.
 *
 * Mouse and pen only: a touch has no hover.
 */
const PAD = 0.09; // matches p-[9%] on the lift layer
const POS_Y = 0.46; // matches object-position and the highlight's mask-position
const LIFT = 1.03; // keep equal to --lift in globals.css

export default function HeroObject({ src, alt }: { src: string; alt: string }) {
  const outer = useRef<HTMLDivElement>(null);
  const lift = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = outer.current;
    const layer = lift.current;
    const section = el?.closest("section");
    if (!el || !layer || !section) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    let alpha: Uint8ClampedArray | null = null;
    let nw = 0;
    let nh = 0;
    const probe = new window.Image();
    probe.onload = () => {
      const canvas = document.createElement("canvas");
      nw = canvas.width = probe.naturalWidth;
      nh = canvas.height = probe.naturalHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(probe, 0, 0);
      alpha = ctx.getImageData(0, 0, nw, nh).data;
    };
    probe.src = src;

    // Pointer -> position in the stage's own (unscaled) coordinates.
    const toStage = (event: PointerEvent, scaled: boolean) => {
      const r = el.getBoundingClientRect();
      const s = scaled ? LIFT : 1;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const x = (event.clientX - cx) / s + cx;
      const y = (event.clientY - cy) / s + cy;
      const pad = r.width * PAD;
      return { x: x - r.left - pad, y: y - r.top - pad, w: r.width - pad * 2, h: r.height - pad * 2 };
    };

    const hit = (event: PointerEvent) => {
      if (!alpha) return false;
      const on = section.getAttribute("data-focus") === "object";
      const { x, y, w, h } = toStage(event, on);
      const k = Math.min(w / nw, h / nh);
      const px = Math.floor((x - (w - nw * k) * 0.5) / k);
      const py = Math.floor((y - (h - nh * k) * POS_Y) / k);
      if (px < 0 || py < 0 || px >= nw || py >= nh) return false;
      return alpha[(py * nw + px) * 4 + 3] > 40;
    };

    // Leaving is delayed a beat: the lift moves the object's edge under a still
    // pointer, and without this the effect flickers on and off right at the rim.
    let off = 0;
    const set = (on: boolean) => {
      if (on) {
        window.clearTimeout(off);
        off = 0;
        section.setAttribute("data-focus", "object");
        el.style.cursor = "crosshair";
      } else if (!off && section.hasAttribute("data-focus")) {
        off = window.setTimeout(() => {
          off = 0;
          section.removeAttribute("data-focus");
          el.style.cursor = "";
        }, 140);
      }
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const on = hit(event);
      set(on);
      if (!on) return;
      const { x, y } = toStage(event, true);
      layer.style.setProperty("--mx", `${x}px`);
      layer.style.setProperty("--my", `${y}px`);
    };
    const leave = () => {
      window.clearTimeout(off);
      off = 0;
      section.removeAttribute("data-focus");
      el.style.cursor = "";
    };

    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      window.clearTimeout(off);
      section.removeAttribute("data-focus");
    };
  }, [src]);

  return (
    <div ref={outer} className="absolute inset-0">
      <div ref={lift} className="hero-object__lift absolute inset-0 p-[9%]">
        <div className="relative h-full w-full">
          <Image
            src={src}
            alt={alt}
            fill
            sizes="(min-width: 1024px) 44vw, 90vw"
            unoptimized
            loading="eager"
            fetchPriority="high"
            className="hero-object__img object-contain object-[50%_46%]"
          />
          {/* Specular glow, clipped to the object by its own cutout. */}
          <div
            aria-hidden
            className="hero-object__shine pointer-events-none absolute inset-0"
            style={{
              maskImage: `url(${src})`,
              WebkitMaskImage: `url(${src})`,
              maskSize: "contain",
              WebkitMaskSize: "contain",
              maskRepeat: "no-repeat",
              WebkitMaskRepeat: "no-repeat",
              maskPosition: `50% ${POS_Y * 100}%`,
              WebkitMaskPosition: `50% ${POS_Y * 100}%`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
