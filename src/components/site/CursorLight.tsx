"use client";

import { useEffect, useRef } from "react";

/**
 * The warm light that follows the pointer, as in the opening: a soft brass
 * glow (the same colour as the opening's torch) over the section it sits in.
 * Purely decorative: it never takes pointer events, is skipped on touch screens
 * and under `prefers-reduced-motion`, and eases in and out so it does not pop.
 */
export default function CursorLight() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const host = el?.parentElement;
    if (!el || !host) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || calm.matches) return;

    let frame = 0;
    let x = 0;
    let y = 0;
    const paint = () => {
      frame = 0;
      el.style.setProperty("--lx", `${x}px`);
      el.style.setProperty("--ly", `${y}px`);
    };
    const move = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      x = event.clientX - rect.left;
      y = event.clientY - rect.top;
      el.style.opacity = "1";
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const leave = () => {
      el.style.opacity = "0";
    };
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", leave);
    return () => {
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden
      className="cursor-light pointer-events-none absolute inset-0 z-[1] opacity-0 transition-opacity duration-500"
      style={{
        background:
          "radial-gradient(180px circle at var(--lx, -999px) var(--ly, -999px), rgba(240,214,164,0.16), rgba(240,214,164,0) 100%)",
      }}
    />
  );
}
