"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type QrScanner from "qr-scanner";

import BracketMark from "@/components/site/BracketMark";

type ScanStatus = "idle" | "starting" | "scanning" | "found" | "error";
type Notice = { source: "camera" | "manual"; text: string };

const CAMERA_HELP: Record<string, string> = {
  NotAllowedError:
    "Camera permission was denied. Allow it in the address bar, or use the short code.",
  NotFoundError: "No camera found on this device. Use the short code.",
  NotReadableError: "The camera is already in use by another app. Close it and try again.",
  OverconstrainedError: "No rear camera matched. Try again, or use the short code.",
  SecurityError: "The browser blocked the camera. The page must be served over HTTPS.",
};

function describeCameraError(error: unknown): string {
  if (error instanceof Error) {
    return (
      CAMERA_HELP[error.name] ??
      `The camera could not start (${error.name}). Use the short code.`
    );
  }
  return "The camera could not start. Use the short code.";
}

/**
 * A printed card may hold a full URL (generated for a LAN address) or a bare
 * short code. Either way the path is kept on the *current* origin, so a card
 * printed for 192.168.x.x still works when the site is open on localhost.
 */
export function resolveScanTarget(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;

  try {
    const url = new URL(text, window.location.origin);
    const short = url.pathname.match(/^\/x\/([a-z0-9]+)$/i);
    if (short) return `/x/${short[1].toUpperCase()}`;
    const exhibit = url.pathname.match(/^\/exhibits\/[a-z0-9-]+$/i);
    if (exhibit) return url.pathname;
  } catch {
    // Not a URL — fall through to the bare-code check.
  }

  if (/^[a-z0-9]{4,12}$/i.test(text)) return `/x/${text.toUpperCase()}`;
  return null;
}

export default function ScanPanel({
  codes,
}: {
  codes: { code: string; title: string }[];
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const [status, setStatus] = useState<ScanStatus>("idle");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [manual, setManual] = useState("");
  const [canUseFlash, setCanUseFlash] = useState(false);
  const [flashOn, setFlashOn] = useState(false);

  const stopCamera = useCallback(() => {
    scannerRef.current?.destroy();
    scannerRef.current = null;
    setCanUseFlash(false);
    setFlashOn(false);
  }, []);

  const go = useCallback(
    (target: string) => {
      // A full navigation, not router.push: /x/[code] is a route handler that
      // 307s and sets the device cookie, which the client router cannot follow.
      stopCamera();
      setStatus("found");
      window.location.assign(target);
    },
    [stopCamera],
  );

  const handleScan = useCallback(
    (raw: string) => {
      const target = resolveScanTarget(raw);
      if (!target) {
        setNotice({
          source: "camera",
          text: `"${raw.slice(0, 40)}" is not a Dharohar code.`,
        });
        return;
      }
      go(target);
    },
    [go],
  );

  const startCamera = useCallback(async () => {
    if (!window.isSecureContext) {
      setStatus("error");
      setCameraError(
        "The camera needs a secure (HTTPS) connection. Use the short code instead.",
      );
      return;
    }
    if (!videoRef.current || scannerRef.current) return;

    setStatus("starting");
    setCameraError(null);
    setNotice(null);

    try {
      const { default: QrScannerClass } = await import("qr-scanner");
      const scanner = new QrScannerClass(
        videoRef.current,
        (result) => handleScan(result.data),
        {
          preferredCamera: "environment",
          maxScansPerSecond: 8,
          highlightScanRegion: true,
          highlightCodeOutline: true,
          returnDetailedScanResult: true,
        },
      );
      scannerRef.current = scanner;
      await scanner.start();
      setStatus("scanning");
      if (await scanner.hasFlash()) setCanUseFlash(true);
    } catch (error) {
      stopCamera();
      setStatus("error");
      setCameraError(describeCameraError(error));
    }
  }, [handleScan, stopCamera]);

  // Release the camera when the visitor leaves the page.
  useEffect(() => stopCamera, [stopCamera]);

  async function toggleFlash() {
    const scanner = scannerRef.current;
    if (!scanner) return;
    try {
      if (scanner.isFlashOn()) {
        await scanner.turnFlashOff();
        setFlashOn(false);
      } else {
        await scanner.turnFlashOn();
        setFlashOn(true);
      }
    } catch {
      // Some cameras advertise a flash but refuse to switch it on.
      setCanUseFlash(false);
    }
  }

  function onManualSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = resolveScanTarget(manual);
    if (!target) {
      setNotice({
        source: "manual",
        text: `"${manual.trim().slice(0, 40)}" is not a Dharohar code.`,
      });
      return;
    }
    go(target);
  }

  const statusText =
    status === "starting"
      ? "Requesting the camera…"
      : status === "scanning"
        ? "Point the camera at a QR card."
        : status === "found"
          ? "Found it — opening the exhibit…"
          : status === "error"
            ? (cameraError ?? "The camera is unavailable.")
            : "Camera off. Start it, or type the short code.";

  return (
    <div className="mt-10 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
      <section aria-labelledby="camera-heading" className="flex flex-col">
        <h2 id="camera-heading" className="sr-only">
          Camera scanner
        </h2>

        <div className="relative aspect-[4/3] overflow-hidden bg-vault shadow-[0_32px_70px_-45px_rgba(22,20,15,0.85)] lg:aspect-auto lg:min-h-[22rem] lg:flex-1">
          {/* The library sets playsInline/muted itself; the attributes keep SSR honest. */}
          <video
            ref={videoRef}
            className="h-full w-full object-cover"
            playsInline
            muted
            aria-label="Camera preview"
          />

          {/* The viewfinder: brass corners that frame the card, over the video and the idle state alike. */}
          <span aria-hidden className="pointer-events-none absolute inset-5 z-[2] sm:inset-8">
            <span className="absolute left-0 top-0 h-8 w-8 border-l-2 border-t-2 border-brass-light" />
            <span className="absolute right-0 top-0 h-8 w-8 border-r-2 border-t-2 border-brass-light" />
            <span className="absolute bottom-0 left-0 h-8 w-8 border-b-2 border-l-2 border-brass-light" />
            <span className="absolute bottom-0 right-0 h-8 w-8 border-b-2 border-r-2 border-brass-light" />
          </span>

          {status !== "scanning" ? (
            <div className="absolute inset-0 z-[1] grid place-items-center bg-vault p-10 text-center text-chalk">
              <span
                aria-hidden
                className="scan-line pointer-events-none absolute inset-x-10 top-[12%] h-px bg-gradient-to-r from-transparent via-brass-light/70 to-transparent sm:inset-x-14"
              />
              {status === "starting" || status === "found" ? (
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-brass-pale">
                  {statusText}
                </p>
              ) : (
                <div className="max-w-xs">
                  <BracketMark className="mx-auto h-12 w-12" />
                  <p className="mt-5 text-sm leading-relaxed text-chalk/70">
                    {status === "error"
                      ? statusText
                      : "Point the camera at the QR on the card beside an object."}
                  </p>
                  <button
                    type="button"
                    onClick={startCamera}
                    className="mt-6 bg-brass-light px-6 py-3 text-[13px] font-medium text-vault transition-colors hover:bg-chalk"
                  >
                    {status === "error" ? "Try the camera again" : "Start camera"}
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p aria-live="polite" className="text-sm text-ink-soft">
            {status === "idle" ? "The camera stays on this device. Nothing is uploaded." : statusText}
          </p>
          {status === "scanning" ? (
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setStatus("idle");
                setCameraError(null);
              }}
              className="ml-auto font-mono text-[11px] uppercase tracking-widest text-ink-soft hover:text-ink"
            >
              Stop camera
            </button>
          ) : null}
          {status === "scanning" && canUseFlash ? (
            <button
              type="button"
              onClick={toggleFlash}
              aria-pressed={flashOn}
              className="border border-ink/15 px-3 py-1 font-mono text-[11px] uppercase tracking-widest text-ink-soft hover:border-ink/40"
            >
              {flashOn ? "Torch off" : "Torch on"}
            </button>
          ) : null}
        </div>

        {notice?.source === "camera" ? (
          <p role="alert" className="mt-3 bg-oxblood/10 px-3 py-2 text-sm text-oxblood">
            {notice.text}
          </p>
        ) : null}
      </section>

      <section aria-labelledby="code-heading" className="border border-ink/10 bg-paper p-6">
        <h2 id="code-heading" className="font-serif text-2xl tracking-tight">
          No card to hand?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Every card has a short code printed under the QR. Type it here — same result, no
          camera.
        </p>

        <form onSubmit={onManualSubmit} className="mt-5">
          <label
            htmlFor="code"
            className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-soft"
          >
            Short code
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id="code"
              name="code"
              value={manual}
              onChange={(event) => setManual(event.target.value)}
              placeholder="BH02"
              autoComplete="off"
              autoCapitalize="characters"
              enterKeyHint="go"
              spellCheck={false}
              required
              pattern="[A-Za-z0-9]{4,12}"
              title="Four to twelve letters or digits, e.g. BH02"
              maxLength={12}
              aria-describedby={notice?.source === "manual" ? "code-error" : undefined}
              className="w-full border border-ink/20 bg-chalk px-3 py-2.5 font-mono text-sm uppercase tracking-widest outline-none transition-colors placeholder:text-ink-soft/60 focus-visible:border-oxblood"
            />
            <button
              type="submit"
              className="shrink-0 bg-ink px-5 py-2.5 text-sm font-medium text-paper transition-colors hover:bg-oxblood"
            >
              Open
            </button>
          </div>
        </form>

        {notice?.source === "manual" ? (
          <p
            id="code-error"
            role="alert"
            className="mt-3 bg-oxblood/10 px-3 py-2 text-sm text-oxblood"
          >
            {notice.text}
          </p>
        ) : null}

        <div className="mt-6 border-t border-ink/10 pt-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-soft">
              On display
            </p>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-soft/70">
              {codes.length} codes
            </span>
          </div>
          {/* The collection grew to 35 codes; an unbounded list made this panel
              (and the camera beside it) metres tall. Bounded and scrollable, it
              stays a sidebar at any collection size. */}
          <ul
            aria-label="Exhibits on display"
            className="mt-2 max-h-72 overflow-y-auto overscroll-contain pr-2"
          >
            {codes.map((exhibit) => (
              <li key={exhibit.code}>
                {/* Plain <a>: /x/[code] is a redirecting route handler, not a page. */}
                <a
                  href={`/x/${exhibit.code}`}
                  className="group flex items-baseline gap-3 border-b border-ink/10 py-2 text-sm transition-colors hover:border-oxblood"
                >
                  <span className="font-mono text-xs tracking-widest text-oxblood">
                    {exhibit.code}
                  </span>
                  <span className="flex-1 text-ink-soft transition-colors group-hover:text-ink">
                    {exhibit.title}
                  </span>
                  <span
                    aria-hidden
                    className="text-oxblood opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-x-1 group-hover:opacity-100"
                  >
                    →
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
