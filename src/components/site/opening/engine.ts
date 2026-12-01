/**
 * The opening: a laser scan of the lead object, drawn as a point cloud, that
 * settles onto the photograph on the page behind it and dissolves into it.
 *
 * This is the engine only (canvas drawing, timing, the landing). The React
 * shell is PointCloudOpening.tsx. Ported from docs/opening-concepts/point-cloud-v2.html.
 *
 * One continuous take, in "base" seconds (real time = base × TS):
 *   0.00       flash + lock-on brackets; points already falling in, base of the vase first
 *   0.30–1.7   the scan climbs the vase: true colour appears behind it, the depth marker rides the ruler
 *   0.30–1.5   the name forms from falling points
 *   1.7–2.15   hold: the vase sways gently, the name stays readable
 *   2.15–2.45  the cloud settles onto the photographed vase while the photograph rises under it
 *   2.35–2.9   each point dissolves into the picture where it sits
 */

export type ScanData = { n: number; pos: string; col: string };

export type OpeningOptions = {
  /** The fixed, viewport-sized element the canvas lives in. */
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  /** Opaque layer over the page; fades out as the cloud lands. */
  curtain: HTMLElement;
  /** Page text that stays hidden until the cloud has dissolved. */
  hallText: HTMLElement[];
  /** The photograph the cloud lands on. Null when the page has none. */
  slot: HTMLElement | null;
  scan: ScanData;
  title: string;
  /** Mono caption under the title, e.g. "BLACK METAL, SILVER MEMORY". */
  caption: string;
  /** Typed readout lines top-left. */
  readout: { long: string; short: string; detail: string };
  serif: string;
  mono: string;
  onDone: () => void;
};

export type Opening = {
  start: () => void;
  skip: () => void;
  pointer: (x: number, y: number, on: boolean) => void;
  destroy: () => void;
};

const TAU = Math.PI * 2;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x: number) => 1 - Math.pow(1 - x, 3);
const inout = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const sstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const T_SWEEP0 = 0.3;
const T_SWEEP = 1.4;
const T_TITLE = 0.3;
const T_LAND = 2.15;
const T_PHOTO = 2.15;
const T_DISS = 2.35;
const T_END = 3.1;
/** Slow-down: real time = base × TS. 0.86 is about 2.5 s. */
const TS = 0.86;
const RINGS = 56;

function b64(s: string) {
  const bin = atob(s);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}

function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Slot = { cx: number; cy: number; h: number };

export function createOpening(options: OpeningOptions): Opening {
  const { stage, canvas, curtain, hallText, slot: slotEl, scan, serif, mono } = options;

  const nav = navigator as Navigator & { deviceMemory?: number };
  const low =
    (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) ||
    (navigator.hardwareConcurrency !== undefined && navigator.hardwareConcurrency <= 2);
  const DPR = low ? 1 : Math.min(1.5, window.devicePixelRatio || 1);

  const POS = new Int16Array(b64(scan.pos).buffer);
  const COL = b64(scan.col);

  // fillStyle strings are cached by a quantised colour key, so a frame builds almost no strings.
  const STY = new Map<number, string>();
  const styleOf = (key: number) => {
    let v = STY.get(key);
    if (!v) {
      v = `rgba(${(((key >> 14) & 31) << 3) | 4},${(((key >> 9) & 31) << 3) | 4},${(((key >> 4) & 31) << 3) | 4},${((key & 15) / 15).toFixed(2)})`;
      STY.set(key, v);
    }
    return v;
  };

  function buildCloud() {
    const R = mulberry(7);
    const N = low ? 3200 : scan.n;
    const P = {
      N,
      X: new Float32Array(N),
      Y: new Float32Array(N),
      Z: new Float32Array(N),
      V: new Float32Array(N),
      D: new Float32Array(N),
      SX: new Float32Array(N),
      SY: new Float32Array(N),
      SZ: new Float32Array(N),
      PH: new Float32Array(N),
      RI: new Float32Array(N),
      C: new Uint8Array(N * 3),
      HX: new Float32Array(N),
      HZ: new Float32Array(N),
      K: new Int32Array(N),
      PX: new Float32Array(N),
      PY: new Float32Array(N),
      PS: new Float32Array(N),
      PT: new Float32Array(N),
      PN: new Uint8Array(N),
      prof: new Float32Array(RINGS + 1),
      pmax: 0.001,
    };
    for (let i = 0; i < N; i++) {
      const x = POS[i * 3] / 16000;
      const y = POS[i * 3 + 1] / 16000;
      const z = POS[i * 3 + 2] / 16000;
      const v = (y + 1) / 2;
      const ri = Math.round(clamp(v) * RINGS);
      const r0 = Math.hypot(x, z) || 1;
      P.X[i] = x;
      P.Y[i] = y;
      P.Z[i] = z;
      P.V[i] = v;
      P.RI[i] = ri;
      P.HX[i] = (x / r0) * 0.007;
      P.HZ[i] = (z / r0) * 0.007;
      // every point starts high above its place and falls into it, the base of the object first
      P.SX[i] = x + (R() - 0.5) * 0.7;
      P.SY[i] = y + 2.2 + R() * 2.6;
      P.SZ[i] = z + (R() - 0.5) * 0.7;
      P.D[i] = v * 0.6 + R() * 0.25;
      P.PH[i] = R() * TAU;
      P.C[i * 3] = COL[i * 3];
      P.C[i * 3 + 1] = COL[i * 3 + 1];
      P.C[i * 3 + 2] = COL[i * 3 + 2];
    }
    for (let q = 0; q < N; q++) {
      const rd = Math.hypot(P.X[q], P.Z[q]);
      const rq = P.RI[q];
      if (rd > P.prof[rq]) P.prof[rq] = rd;
    }
    for (let q = 1; q < RINGS; q++) P.prof[q] = (P.prof[q - 1] + P.prof[q] * 2 + P.prof[q + 1]) / 4;
    for (let q = 0; q <= RINGS; q++) P.pmax = Math.max(P.pmax, P.prof[q]);
    return P;
  }

  /**
   * The name: the solid lettering is drawn once into a bitmap; only every 4th
   * point is animated, falling in, and the bitmap fades in under them.
   */
  function buildTitle(w: number, h: number) {
    const R = mulberry(21);
    const tpx = w < 520 ? clamp(Math.round(w * 0.066), 22, 34) : clamp(Math.round(w * 0.038), 18, 50);
    const cy = h * (w < 520 ? 0.8 : 0.92);
    const tw = Math.ceil(w);
    const th = Math.ceil(tpx * 1.7);
    const oc = document.createElement("canvas");
    oc.width = tw;
    oc.height = th;
    const o = oc.getContext("2d", { willReadFrequently: true })!;
    o.font = `500 ${tpx}px ${serif}`;
    o.textAlign = "center";
    o.textBaseline = "middle";
    o.fillStyle = "#fff";
    o.fillText(options.title, tw / 2, th / 2);
    const d = o.getImageData(0, 0, tw, th).data;
    const step = low ? 2 : 1;
    const y0 = cy - th / 2;
    const sc = document.createElement("canvas");
    sc.width = Math.round(tw * DPR);
    sc.height = Math.round(th * DPR);
    const so = sc.getContext("2d")!;
    so.scale(DPR, DPR);
    so.fillStyle = "rgb(246,226,181)";
    const dot = 1.3 * (w < 520 ? 0.85 : 1);
    const lx: number[] = [];
    const ly: number[] = [];
    const lf: number[] = [];
    let j = 0;
    for (let y = 0; y < th; y += step) {
      for (let x = 0; x < tw; x += step) {
        if (d[(y * tw + x) * 4 + 3] > 128) {
          so.fillRect(x, y, dot, dot);
          if (j++ % 4 === 0) {
            lx.push(x);
            ly.push(y0 + y);
            lf.push(y / th);
          }
        }
      }
    }
    const n = lx.length;
    const T = {
      n,
      w,
      tpx,
      cy,
      y0,
      th,
      solid: sc,
      tx: new Float32Array(lx),
      ty: new Float32Array(ly),
      sx: new Float32Array(n),
      sy: new Float32Array(n),
      dl: new Float32Array(n),
    };
    for (let i = 0; i < n; i++) {
      T.sx[i] = lx[i] + (R() - 0.5) * 24;
      T.sy[i] = ly[i] - (30 + R() * 70);
      T.dl[i] = T_TITLE + (1 - lf[i]) * 0.3 + R() * 0.1;
    }
    return T;
  }

  type Cloud = ReturnType<typeof buildCloud>;
  type Title = ReturnType<typeof buildTitle>;

  let raf = 0;
  let destroyed = false;
  let run: {
    P: Cloud;
    T: Title;
    t0: number | null;
    slot: Slot;
    RS: Float32Array;
    sw0: number;
    sh0: number;
    oc: string;
    oh: string;
    os: string;
  } | null = null;
  const ptr = { x: -999, y: -999, on: false };

  function fit() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    const pw = Math.round(w * DPR);
    const ph = Math.round(h * DPR);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    return { ctx, w, h };
  }

  /**
   * Where the cloud lands: the photograph on the page, when most of it is on
   * screen. Otherwise (a phone, where the photo sits below the fold) the middle
   * of the viewport, and the page simply fades up behind it.
   */
  function slotRect(w: number, h: number): Slot {
    const fallback = { cx: w / 2, cy: h * 0.46, h: Math.min(w, h) * (w < 520 ? 0.7 : 0.5) };
    if (!slotEl) return fallback;
    const s = stage.getBoundingClientRect();
    const r = slotEl.getBoundingClientRect();
    const cx = r.left - s.left + r.width / 2;
    const cy = r.top - s.top + r.height * 0.46;
    const visible = r.top - s.top >= 0 && r.bottom - s.top <= h && r.width > 0;
    if (!visible) return fallback;
    return { cx, cy, h: r.width * 1.05 };
  }

  function setHidden(el: HTMLElement[], opacity: string) {
    for (const node of el) node.style.opacity = opacity;
  }

  function release() {
    for (const node of hallText) node.style.removeProperty("opacity");
    slotEl?.style.removeProperty("opacity");
  }

  function finish() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    run = null;
    release();
    if (!destroyed) options.onDone();
  }

  function frame(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
    const r = run!;
    const P = r.P;
    const N = P.N;
    const TT = r.T;
    ctx.clearRect(0, 0, w, h);
    const cp = w < 520; // compact: a phone held upright
    const M = cp ? 0 : 16; // HUD margin; compact HUD sits on the content edge
    const S0 = cp ? Math.min(w * 0.33, h * 0.26) : Math.min(w * 0.3, h * 0.31);
    const cx0 = w * 0.5;
    const cy0 = h * 0.46;

    // frame-one flash: the scanner firing
    if (t < 0.45) {
      const fl = Math.pow(1 - t / 0.45, 2) * 0.42;
      const fg = ctx.createRadialGradient(cx0, cy0, 0, cx0, cy0, S0 * 2.4);
      fg.addColorStop(0, `rgba(255,238,200,${fl.toFixed(3)})`);
      fg.addColorStop(1, "rgba(255,238,200,0)");
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, w, h);
    }

    // camera push-in while the object spins up to a rest at the landing
    const pe = ease(clamp(t / 1.3));
    const p = clamp(t / 2.0);
    let f = mix(5.4, 3.0, pe);
    let tl = mix(0.06, 0.34, pe);
    let S = S0 * mix(0.8, 1.04, pe);
    let ang = -5.0 * Math.pow(1 - p, 3);
    ang += 0.14 * sstep(1.4, 2.0, t) * Math.sin(t * 1.7); // idle sway during the hold; the landing eases it back to square-on
    let cx = cx0;
    let cy = cy0;
    let g = 0;
    const sweepOn = t > T_SWEEP0;
    const sp = clamp((t - T_SWEEP0) / T_SWEEP);
    const sw = mix(-0.08, 1.08, inout(sp));
    if (t > T_LAND) {
      g = ease(clamp((t - T_LAND) / 0.3));
      const sl = r.slot;
      cx = mix(cx0, sl.cx, g);
      cy = mix(cy0, sl.cy, g);
      S = mix(S, sl.h * 0.45, g);
      tl = mix(tl, 0.1, g);
      ang = mix(ang, Math.round(ang / TAU) * TAU, g);
      f = mix(f, 3.4, g);
    }
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const ct = Math.cos(tl);
    const st = Math.sin(tl);
    const sizeK = (w < 520 ? 0.85 : 1) * 0.8 * (S / S0 < 0.6 ? 0.8 : 1);
    const appear = clamp(t / 0.12);

    // turntable rings
    const ta = ease(clamp(t / 0.4)) * (1 - g);
    ctx.strokeStyle = `rgba(200,163,93,${(0.3 * ta).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, cy + S * 0.98, S * 1.18, S * 1.18 * st, 0, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, cy + S * 0.98, S * 0.86, S * 0.86 * st, 0, 0, TAU);
    ctx.stroke();

    if (t > T_LAND) {
      const ib = Math.sin(Math.PI * clamp((t - T_LAND) / (T_DISS + 0.55 - T_LAND))) * 0.14;
      const bsl = r.slot;
      const bg = ctx.createRadialGradient(bsl.cx, bsl.cy, 0, bsl.cx, bsl.cy, bsl.h * 0.75);
      bg.addColorStop(0, `rgba(240,214,164,${ib.toFixed(3)})`);
      bg.addColorStop(1, "rgba(240,214,164,0)");
      ctx.fillStyle = bg;
      ctx.fillRect(bsl.cx - bsl.h, bsl.cy - bsl.h, bsl.h * 2, bsl.h * 2);
    }
    const torch = ptr.on && t > 0.3 && t < T_LAND + 0.3;
    if (torch) {
      const gr = ctx.createRadialGradient(ptr.x, ptr.y, 0, ptr.x, ptr.y, 120);
      gr.addColorStop(0, "rgba(240,214,164,.16)");
      gr.addColorStop(1, "rgba(240,214,164,0)");
      ctx.fillStyle = gr;
      ctx.fillRect(ptr.x - 120, ptr.y - 120, 240, 240);
    }

    const RS = r.RS;
    const { K, PX, PY, PS, PT, PN } = P;
    for (let q = 0; q <= RINGS; q++) RS[q] = Math.max(0, Math.sin(t * 3.2 - q * 0.45));
    for (let i = 0; i < N; i++) {
      const u = clamp((t - P.D[i]) / 0.75);
      const k = ease(u);
      const tx = P.X[i];
      const ty = P.Y[i];
      const tz = P.Z[i];
      let x = mix(P.SX[i], tx, k);
      const y = mix(P.SY[i], ty, k);
      let z = mix(P.SZ[i], tz, k);
      if (u >= 1) {
        const shim = Math.sin(t * 2.4 + P.PH[i]) * (1 - g);
        x += P.HX[i] * shim;
        z += P.HZ[i] * shim;
      }
      const xr = x * ca + z * sa;
      const zr = -x * sa + z * ca;
      const yy = y * ct - zr * st;
      const zz = y * st + zr * ct;
      const sc = f / (f + zz);
      const sx = cx + xr * S * sc;
      const sy = cy - yy * S * sc;
      const near = clamp((1 - zz) / 2);
      const V = P.V[i];

      let glow = 0;
      let dev = 0;
      if (sweepOn) {
        const dd = V - sw;
        if (dd > -0.4 && dd < 0.12) glow = dd > 0 ? Math.exp(-dd * 70) : Math.exp(dd * 16) * 0.85;
        dev = sstep(-0.02, 0.12, sw - V);
      }
      if (u >= 1) glow = Math.max(glow, 0.18 * RS[P.RI[i]] * (1 - g));
      let tFlash = 0;
      if (torch) {
        const dx = sx - ptr.x;
        const dy = sy - ptr.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 14400) {
          tFlash = 1 - Math.sqrt(d2) / 120;
          glow = Math.max(glow, tFlash * 0.8);
        }
      }
      if (tFlash) dev = Math.max(dev, tFlash);
      let dk = 1;
      let dzv = 0;
      if (t > T_DISS) {
        dzv = clamp((t - (T_DISS + (P.PH[i] / TAU) * 0.25)) / 0.3);
        dk = 1 - dzv;
        glow = Math.max(glow, Math.sin(dzv * Math.PI) * 0.7);
      }

      let rr = mix(222, P.C[i * 3], dev);
      let gg = mix(218, P.C[i * 3 + 1], dev);
      let bb = mix(206, P.C[i * 3 + 2], dev);
      const a0 = mix(0.5, 1, dev);
      rr = mix(rr, 255, glow * 0.85);
      gg = mix(gg, 244, glow * 0.85);
      bb = mix(bb, 215, glow * 0.85);
      const shade = Math.min(1, 0.5 + 0.5 * near + glow * 0.5); // far points sit back in the dark, near ones keep full colour
      rr *= shade;
      gg *= shade;
      bb *= shade;
      const al = a0 * (0.22 + 0.78 * near) * appear * dk;
      const s = (1.2 + 2.1 * near + glow * 1.6) * sizeK * (1 - 0.3 * dzv);
      const aq = (al * 15 + 0.5) | 0;
      if (aq < 1) {
        K[i] = -1;
        continue;
      }
      K[i] = (((rr | 0) >> 3) << 14) | (((gg | 0) >> 3) << 9) | (((bb | 0) >> 3) << 4) | (aq > 15 ? 15 : aq);
      PX[i] = sx;
      PY[i] = sy;
      PS[i] = s;
      PT[i] = k < 1 ? 10 * (1 - k) : 0;
      PN[i] = near >= 0.48 ? 1 : 0;
    }
    for (let pass = 0; pass < 2; pass++) {
      let lastK = -2;
      for (let i = 0; i < N; i++) {
        const kq = K[i];
        if (kq < 0 || PN[i] !== pass) continue;
        if (kq !== lastK) {
          lastK = kq;
          ctx.fillStyle = styleOf(kq);
        }
        ctx.fillRect(PX[i], PY[i] - PT[i], PS[i], PS[i] + PT[i]);
      }
    }

    // the name
    const fa = 1 - sstep(T_LAND, T_LAND + 0.3, t);
    if (t > T_TITLE - 0.1 && fa > 0) {
      const bw = Math.min(w, TT.tpx * 14);
      const bgx = ctx.createLinearGradient(w / 2 - bw / 2, 0, w / 2 + bw / 2, 0);
      bgx.addColorStop(0, "rgba(11,9,6,0)");
      bgx.addColorStop(0.2, `rgba(11,9,6,${(0.6 * fa).toFixed(3)})`);
      bgx.addColorStop(0.8, `rgba(11,9,6,${(0.6 * fa).toFixed(3)})`);
      bgx.addColorStop(1, "rgba(11,9,6,0)");
      ctx.fillStyle = bgx;
      ctx.fillRect(w / 2 - bw / 2, TT.cy - TT.tpx * 1.1, bw, TT.tpx * 2.5);
      const sol = sstep(T_TITLE + 0.85, T_TITLE + 1.25, t);
      if (sol > 0) {
        ctx.globalAlpha = fa * sol * 0.72;
        ctx.drawImage(TT.solid, 0, TT.y0, TT.solid.width / DPR, TT.th);
        ctx.globalAlpha = 1;
      }
      if (t < T_TITLE + 1.3) {
        ctx.fillStyle = `rgba(255,244,214,${(fa * 0.72).toFixed(3)})`;
        const ssz = 1.7 * (w < 520 ? 0.85 : 1);
        for (let j = 0; j < TT.n; j++) {
          if (t < TT.dl[j]) continue;
          const kk = ease(clamp((t - TT.dl[j]) / 0.45));
          const stk = 8 * (1 - kk);
          ctx.fillRect(mix(TT.sx[j], TT.tx[j], kk), mix(TT.sy[j], TT.ty[j], kk) - stk, ssz, ssz + stk);
        }
      }
      const lb = fa * sstep(1.2, 1.5, t);
      if (lb > 0) {
        ctx.font = `10px ${mono}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = `rgba(241,240,234,${(0.5 * lb).toFixed(3)})`;
        ctx.fillText(options.caption, w / 2, TT.cy + TT.tpx * 0.62);
      }
    }

    // lock-on brackets snap in from wide and then follow the object's box
    const bka = clamp(t / 0.12) * (1 - sstep(T_LAND, T_LAND + 0.25, t));
    if (bka > 0) {
      const bs = S * mix(1.9, 1.12, ease(clamp(t / 0.35)));
      const bL = bs * 0.3;
      ctx.strokeStyle = `rgba(226,200,148,${(0.9 * bka).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      for (const c of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        const x0 = cx + c[0] * bs;
        const y0 = cy + c[1] * bs;
        ctx.beginPath();
        ctx.moveTo(x0, y0 - c[1] * bL);
        ctx.lineTo(x0, y0);
        ctx.lineTo(x0 - c[0] * bL, y0);
        ctx.stroke();
      }
      // depth ruler beside the box: the marker rides it at the scan height
      const rxk = cx + bs + 10;
      const rtk = 14;
      for (let q = 0; q <= rtk; q++) {
        const qy = cy + bs - (q / rtk) * 2 * bs;
        const ql = q % 5 === 0 ? 8 : 4;
        ctx.beginPath();
        ctx.moveTo(rxk, qy);
        ctx.lineTo(rxk + ql, qy);
        ctx.stroke();
      }
      if (sweepOn) {
        const my = cy - (sw * 2 - 1) * ct * S;
        ctx.fillStyle = `rgba(255,240,200,${(0.95 * bka).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(rxk - 2, my);
        ctx.lineTo(rxk - 9, my - 4);
        ctx.lineTo(rxk - 9, my + 4);
        ctx.fill();
      }
    }

    // readout: ticks fast, types fast, gone before the landing
    const hudA = 1 - sstep(T_DISS, T_DISS + 0.3, t);
    if (hudA > 0) {
      ctx.globalAlpha = hudA;
      ctx.font = `${cp ? 10 : 11}px ${mono}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = "rgba(226,200,148,.8)";
      ctx.fillText(`POINTS  ${String(Math.floor(N * ease(clamp(t / 1.1)))).padStart(4, "0")} / ${N}`, M, 14);
      ctx.fillText(`SCAN    ${String(Math.floor(clamp(sw) * 100)).padStart(3, "0")}%`, M, 30);
      const l1 = w < 520 ? options.readout.short : options.readout.long;
      const l2 = options.readout.detail;
      const a1 = clamp((t - 0.1) * 70, 0, l1.length) | 0;
      const a2 = clamp((t - 0.7) * 70, 0, l2.length) | 0;
      ctx.fillStyle = "rgba(226,200,148,.62)";
      ctx.fillText(l1.slice(0, a1) + (a1 < l1.length && a1 > 0 ? "▌" : ""), M, cp ? 46 : 50);
      if (t > 0.7 && !cp) ctx.fillText(l2.slice(0, a2) + (a2 < l2.length ? "▌" : ""), 16, 66);

      // top right: axis gizmo that turns with the object. It sits below the Skip button.
      if (w >= 520) {
        const gx = w - 54;
        const gy = 100;
        const gR = 22;
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(226,200,148,.22)";
        ctx.beginPath();
        ctx.arc(gx, gy, gR + 9, 0, TAU);
        ctx.stroke();
        for (const a of [
          ["X", 1, 0, 0],
          ["Y", 0, 1, 0],
          ["Z", 0, 0, 1],
        ] as const) {
          const axr = a[1] * ca + a[3] * sa;
          const azr = -a[1] * sa + a[3] * ca;
          const ayy = a[2] * ct - azr * st;
          ctx.strokeStyle = `rgba(226,200,148,${(0.35 + 0.45 * clamp((1 - azr) / 2)).toFixed(2)})`;
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx + axr * gR, gy - ayy * gR);
          ctx.stroke();
          ctx.font = `9px ${mono}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "rgba(241,240,234,.6)";
          ctx.fillText(a[0], gx + axr * (gR + 9), gy - ayy * (gR + 9));
        }
      }

      if (!cp) {
        // bottom left: the vase's silhouette, traced as the scan climbs
        const qx = 16;
        const qy0 = h - 22;
        const qw = 56;
        const qh = 76;
        const lay = clamp(sw) * RINGS;
        const pm = P.pmax;
        ctx.font = `9px ${mono}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        ctx.fillStyle = "rgba(226,200,148,.55)";
        ctx.fillText("PROFILE", qx, qy0 - qh - 6);
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(226,200,148,.2)";
        ctx.strokeRect(qx, qy0 - qh, qw, qh);
        ctx.beginPath();
        ctx.moveTo(qx + qw / 2, qy0 - qh);
        ctx.lineTo(qx + qw / 2, qy0);
        ctx.stroke();
        ctx.strokeStyle = "rgba(240,214,164,.85)";
        for (const sd of [1, -1]) {
          ctx.beginPath();
          for (let ri = 0; ri <= Math.floor(lay); ri++) {
            const qx2 = qx + qw / 2 + (sd * P.prof[ri]) / pm * (qw / 2 - 3);
            const qy2 = qy0 - (ri / RINGS) * qh;
            if (ri === 0) ctx.moveTo(qx2, qy2);
            else ctx.lineTo(qx2, qy2);
          }
          ctx.stroke();
        }
        if (lay < RINGS) {
          ctx.fillStyle = "rgba(255,240,200,.55)";
          ctx.fillRect(qx, qy0 - (lay / RINGS) * qh - 0.5, qw, 1);
        }
      }

      // bottom right: status, layer or match readout, progress bar
      const mp = clamp((t - T_LAND) / (T_DISS - T_LAND));
      const onScan = t < T_LAND;
      const stat = t < T_SWEEP0 + T_SWEEP ? "SCANNING" : onScan ? "SCAN COMPLETE" : "MATCHING TO PLATE BH02";
      const rd = onScan
        ? `LAYER ${String(Math.round(clamp(sw) * RINGS)).padStart(3, "0")} / ${RINGS}`
        : `MATCH ${String(Math.round(mp * 100)).padStart(3, "0")}%`;
      ctx.font = `${cp ? 10 : 11}px ${mono}`;
      ctx.textBaseline = "bottom";
      const statText = stat + (Math.floor(t * 2.5) % 2 ? " ▌" : "  ");
      const prog = onScan ? clamp(sw) : mp;
      if (cp) {
        // one row along the bottom: status left, readout right, a full-width bar under them
        ctx.textAlign = "left";
        ctx.fillStyle = "rgba(226,200,148,.8)";
        ctx.fillText(statText, 0, h - 36);
        ctx.textAlign = "right";
        ctx.fillStyle = "rgba(226,200,148,.62)";
        ctx.fillText(rd, w, h - 36);
        ctx.fillStyle = "rgba(226,200,148,.2)";
        ctx.fillRect(0, h - 26, w, 2);
        ctx.fillStyle = "rgba(240,214,164,.9)";
        ctx.fillRect(0, h - 26, w * prog, 2);
      } else {
        ctx.textAlign = "right";
        ctx.fillStyle = "rgba(226,200,148,.8)";
        ctx.fillText(statText, w - 16, h - 52);
        ctx.fillStyle = "rgba(226,200,148,.62)";
        ctx.fillText(rd, w - 16, h - 34);
        ctx.fillStyle = "rgba(226,200,148,.2)";
        ctx.fillRect(w - 136, h - 24, 120, 3);
        ctx.fillStyle = "rgba(240,214,164,.9)";
        ctx.fillRect(w - 136, h - 24, 120 * prog, 3);
      }
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.globalAlpha = 1;
    }
  }

  function loop(now: number) {
    if (!run) return;
    const { ctx, w, h } = fit();
    if (run.T.w !== w) run.T = buildTitle(w, h);
    if (run.t0 === null) run.t0 = now;
    const t = (now - run.t0) / 1000 / TS;
    if (run.sw0 !== w || run.sh0 !== h) {
      run.slot = slotRect(w, h);
      run.sw0 = w;
      run.sh0 = h;
    }
    frame(ctx, w, h, t);
    const oc = (1 - sstep(T_LAND - 0.1, T_LAND + 0.35, t)).toFixed(2);
    // the page text starts rising as the cloud lands, so it is there when the cloud merges
    const oh = sstep(T_LAND - 0.1, T_LAND + 0.45, t).toFixed(2);
    const os = sstep(T_PHOTO, T_PHOTO + 0.45, t).toFixed(2);
    if (oc !== run.oc) {
      curtain.style.opacity = oc;
      run.oc = oc;
    }
    if (oh !== run.oh) {
      setHidden(hallText, oh);
      run.oh = oh;
    }
    if (os !== run.os) {
      if (slotEl) slotEl.style.opacity = os;
      run.os = os;
    }
    if (t < T_END) raf = requestAnimationFrame(loop);
    else finish();
  }

  return {
    start() {
      if (destroyed) return;
      const { w, h } = fit();
      run = {
        P: buildCloud(),
        T: buildTitle(w, h),
        t0: null,
        slot: slotRect(w, h),
        RS: new Float32Array(RINGS + 1),
        sw0: w,
        sh0: h,
        oc: "",
        oh: "",
        os: "",
      };
      curtain.style.opacity = "1";
      setHidden(hallText, "0");
      if (slotEl) slotEl.style.opacity = "0";
      raf = requestAnimationFrame(loop);
    },
    // skip jumps to the landing, so the photograph is still revealed rather than cut to
    skip() {
      if (!run || run.t0 === null) return;
      const now = performance.now();
      if ((now - run.t0) / 1000 / TS < T_LAND) run.t0 = now - T_LAND * TS * 1000;
    },
    pointer(x, y, on) {
      ptr.x = x;
      ptr.y = y;
      ptr.on = on;
    },
    destroy() {
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      run = null;
      release();
    },
  };
}
