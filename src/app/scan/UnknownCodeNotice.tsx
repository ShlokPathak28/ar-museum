"use client";

import { useSearchParams } from "next/navigation";

/**
 * Shown when a QR card (or a typed code) resolved to nothing and `/x/[code]`
 * sent the visitor here. It reads the query string on the client so `/scan`
 * itself stays a static, cached page.
 */
export default function UnknownCodeNotice() {
  const raw = useSearchParams().get("unknown");
  const code = raw?.replace(/[^a-z0-9]/gi, "").slice(0, 12).toUpperCase();

  if (!code) return null;

  return (
    <p role="alert" className="mt-8 border-l-2 border-oxblood bg-oxblood/5 px-4 py-3 text-sm leading-relaxed">
      <span className="font-mono tracking-widest text-oxblood">{code}</span> isn&apos;t on any card in
      the gallery. Check the short code printed under the QR, or pick an object from the list
      below.
    </p>
  );
}
