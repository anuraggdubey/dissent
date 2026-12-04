"use client";

import { motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";
import Image from "next/image";
import { useEffect } from "react";

/**
 * Scattered plates behind the headline, arranged as a ring so the centre stays
 * clear by position rather than by masking. A mix of saturated colour and dark
 * monochrome, so the field carries in both themes. Decorative: hidden from
 * assistive tech. Below lg a smaller set sits in bands above and below the headline instead.
 */

interface Plate {
  src: string;
  /** Tile width in px. Variety here is what stops the field reading as a grid. */
  w: number;
  ratio: number; // height / width
  x: number;
  y: number;
  o: number;
  blur?: number;
  rotate: number;
  depth: number; // how far it leans on the cursor
  dur: number;
  delay: number;
}

// Colour and dark plates are interleaved so no region reads as one palette.
const PLATES: Plate[] = [
  // left flank
  { src: "c-facade", w: 182, ratio: 1.25, x: 8, y: 23, o: 0.95, rotate: -4, depth: 1, dur: 13, delay: 0 },
  { src: "stone", w: 150, ratio: 0.75, x: 1, y: 52, o: 0.45, blur: 1.6, rotate: 5, depth: 0.6, dur: 17, delay: 1.1 },
  { src: "c-seal", w: 136, ratio: 1, x: 13, y: 79, o: 0.9, rotate: 3, depth: 0.85, dur: 14, delay: 0.5 },
  { src: "c-board", w: 118, ratio: 0.75, x: 23, y: 9, o: 0.6, blur: 0.8, rotate: -7, depth: 0.5, dur: 19, delay: 2 },
  { src: "racks", w: 120, ratio: 1, x: 19, y: 94, o: 0.4, blur: 1.6, rotate: -3, depth: 0.5, dur: 18, delay: 1.6 },
  { src: "c-glass", w: 108, ratio: 1.25, x: 26, y: 48, o: 0.5, blur: 1.1, rotate: 6, depth: 0.4, dur: 20, delay: 2.4 },
  // over the top
  { src: "c-keys", w: 142, ratio: 0.75, x: 37, y: 5, o: 0.8, blur: 0.5, rotate: 4, depth: 0.6, dur: 16, delay: 0.8 },
  { src: "skyline", w: 108, ratio: 1.25, x: 62, y: 6, o: 0.38, blur: 1.6, rotate: -5, depth: 0.5, dur: 18, delay: 1.4 },
  // under the foot
  { src: "c-cables", w: 150, ratio: 0.75, x: 43, y: 95, o: 0.6, blur: 1, rotate: 2, depth: 0.5, dur: 19, delay: 1.2 },
  { src: "hall", w: 110, ratio: 1.25, x: 67, y: 93, o: 0.32, blur: 1.8, rotate: 6, depth: 0.45, dur: 18, delay: 0.3 },
  // right flank
  { src: "c-vault", w: 178, ratio: 1.25, x: 82, y: 26, o: 1, rotate: 4, depth: 0.95, dur: 12, delay: 0.6 },
  { src: "c-marble", w: 168, ratio: 1.25, x: 94, y: 56, o: 0.92, rotate: -3, depth: 1.1, dur: 11, delay: 0.2 },
  { src: "keys", w: 128, ratio: 0.75, x: 76, y: 78, o: 0.45, blur: 1.3, rotate: -6, depth: 0.7, dur: 15, delay: 1.8 },
  { src: "c-glass", w: 110, ratio: 1.25, x: 98, y: 88, o: 0.55, blur: 1, rotate: 5, depth: 0.5, dur: 18, delay: 1 },
  { src: "columns", w: 96, ratio: 1.25, x: 74, y: 46, o: 0.26, blur: 2.2, rotate: 7, depth: 0.35, dur: 20, delay: 2.3 },
  { src: "c-board", w: 100, ratio: 0.75, x: 90, y: 8, o: 0.45, blur: 1.3, rotate: -6, depth: 0.4, dur: 19, delay: 1.7 },
];

// Phones and small tablets: the headline owns the middle, so the plates frame it cleanly above, below, and at the outer edges.
const MOBILE_PLATES: Plate[] = [
  // top band (inside py-36 padding, clear of the nav and the pill)
  { src: "c-facade", w: 92, ratio: 1.25, x: 14, y: 13, o: 0.95, rotate: -5, depth: 0.4, dur: 13, delay: 0 },
  { src: "c-keys", w: 86, ratio: 0.75, x: 39, y: 10, o: 0.9, rotate: 3, depth: 0.3, dur: 16, delay: 0.6 },
  { src: "c-vault", w: 92, ratio: 1.25, x: 64, y: 13, o: 1, rotate: 4, depth: 0.4, dur: 12, delay: 0.3 },
  { src: "c-glass", w: 76, ratio: 1.25, x: 88, y: 11, o: 0.85, rotate: -6, depth: 0.3, dur: 18, delay: 1.2 },
  // subtle outer flanks
  { src: "stone", w: 72, ratio: 0.75, x: 2, y: 47, o: 0.42, blur: 1.2, rotate: 5, depth: 0.25, dur: 17, delay: 1.1 },
  { src: "c-marble", w: 76, ratio: 1.25, x: 98, y: 53, o: 0.55, blur: 0.8, rotate: -4, depth: 0.25, dur: 15, delay: 0.7 },
  // bottom band (clear of the CTA buttons and above JuryConsole)
  { src: "c-seal", w: 84, ratio: 1, x: 12, y: 87, o: 0.92, rotate: 4, depth: 0.4, dur: 14, delay: 0.5 },
  { src: "c-cables", w: 96, ratio: 0.75, x: 38, y: 89, o: 0.88, rotate: -3, depth: 0.3, dur: 17, delay: 0.9 },
  { src: "c-marble", w: 90, ratio: 1.25, x: 64, y: 86, o: 0.95, rotate: 5, depth: 0.4, dur: 11, delay: 0.2 },
  { src: "c-board", w: 80, ratio: 0.75, x: 88, y: 89, o: 0.85, rotate: -5, depth: 0.3, dur: 19, delay: 1.5 },
];

export function EvidenceField() {
  const reduced = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 34, damping: 22, mass: 0.8 });
  const sy = useSpring(my, { stiffness: 34, damping: 22, mass: 0.8 });

  useEffect(() => {
    if (reduced) return;
    const onMove = (e: PointerEvent) => {
      mx.set((e.clientX / window.innerWidth - 0.5) * 2);
      my.set((e.clientY / window.innerHeight - 0.5) * 2);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [mx, my, reduced]);

  return (
    <>
      <div aria-hidden className="pointer-events-none absolute inset-0 z-0 hidden select-none lg:block">
        {PLATES.map((p, i) => (
          <Floating key={i} p={p} sx={sx} sy={sy} reduced={!!reduced} />
        ))}
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-0 z-0 select-none lg:hidden">
        {MOBILE_PLATES.map((p, i) => (
          <Floating key={i} p={p} sx={sx} sy={sy} reduced={!!reduced} />
        ))}
      </div>
    </>
  );
}

function Floating({ p, sx, sy, reduced }: { p: Plate; sx: MotionValue<number>; sy: MotionValue<number>; reduced: boolean }) {
  // Deliberately slight: the field should breathe, not swim.
  const px = useTransform(sx, (v) => v * -9 * p.depth);
  const py = useTransform(sy, (v) => v * -6 * p.depth);

  return (
    <motion.div
      className="absolute"
      style={{ left: `${p.x}%`, top: `${p.y}%`, x: reduced ? 0 : px, y: reduced ? 0 : py, translateX: "-50%", translateY: "-50%" }}
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: p.o, scale: 1 }}
      transition={{ duration: 1.3, delay: 0.25 + p.delay * 0.18, ease: [0.16, 1, 0.3, 1] }}
    >
      <motion.div
        animate={reduced ? undefined : { y: [0, -9, 0] }}
        transition={{ duration: p.dur, delay: p.delay, repeat: Infinity, ease: "easeInOut" }}
        style={{ rotate: `${p.rotate}deg`, filter: p.blur ? `blur(${p.blur}px)` : undefined }}
      >
        <div
          className="relative overflow-hidden rounded-[10px] ring-1 ring-fg/[0.08]"
          style={{ width: p.w, height: Math.round(p.w * p.ratio), boxShadow: "0 24px 60px -22px rgb(0 0 0 / 0.75)" }}
        >
          <Image src={`/hero/${p.src}.webp`} alt="" fill sizes="(max-width: 1024px) 100px, 220px" className="object-cover" priority={p.o > 0.85} />
          {/* Settles the plate into the page without draining its colour. */}
          <span className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-canvas/45" />
        </div>
      </motion.div>
    </motion.div>
  );
}
