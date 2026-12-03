"use client";

import { motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";
import Image from "next/image";
import { useEffect } from "react";
import { cn } from "@/lib/cn";

/**
 * Scattered plates behind the headline. Monochrome photography on the themes the
 * product sits on: justice, vaults, keys, record. Decorative, so it is hidden from
 * assistive tech and from small screens.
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

const PLATES: Plate[] = [
  // left
  { src: "columns", w: 184, ratio: 1.25, x: 7, y: 20, o: 0.95, rotate: -4, depth: 2, dur: 11, delay: 0 },
  { src: "stone", w: 150, ratio: 0.75, x: 2, y: 52, o: 0.5, blur: 1.2, rotate: 5, depth: 1, dur: 15, delay: 1.1 },
  { src: "scales", w: 132, ratio: 1.25, x: 14, y: 74, o: 0.8, rotate: 3, depth: 1.5, dur: 13, delay: 0.5 },
  { src: "seal", w: 96, ratio: 1, x: 23, y: 36, o: 0.35, blur: 1.8, rotate: -7, depth: 0.6, dur: 17, delay: 2 },
  { src: "racks", w: 116, ratio: 1, x: 20, y: 94, o: 0.4, blur: 1.5, rotate: -3, depth: 0.7, dur: 16, delay: 1.6 },
  // top
  { src: "keys", w: 140, ratio: 0.75, x: 35, y: 7, o: 0.55, blur: 0.8, rotate: 4, depth: 1.1, dur: 14, delay: 0.8 },
  { src: "skyline", w: 110, ratio: 1.25, x: 62, y: 6, o: 0.4, blur: 1.4, rotate: -5, depth: 0.8, dur: 16, delay: 1.4 },
  // bottom
  { src: "vault", w: 160, ratio: 0.75, x: 42, y: 96, o: 0.42, blur: 1.4, rotate: 2, depth: 0.7, dur: 18, delay: 1.2 },
  { src: "hall", w: 104, ratio: 1.25, x: 72, y: 92, o: 0.38, blur: 1.6, rotate: 6, depth: 0.6, dur: 17, delay: 0.3 },
  // right
  { src: "vault", w: 176, ratio: 0.75, x: 79, y: 22, o: 0.9, rotate: 4, depth: 1.8, dur: 10, delay: 0.6 },
  { src: "hall", w: 168, ratio: 1.25, x: 92, y: 50, o: 1, rotate: -3, depth: 2.2, dur: 9, delay: 0.2 },
  { src: "keys", w: 128, ratio: 0.75, x: 74, y: 68, o: 0.6, blur: 0.9, rotate: -6, depth: 1.1, dur: 13, delay: 1.8 },
  { src: "stone", w: 104, ratio: 0.75, x: 97, y: 82, o: 0.4, blur: 1.6, rotate: 5, depth: 0.7, dur: 16, delay: 1 },
  { src: "columns", w: 92, ratio: 1.25, x: 69, y: 45, o: 0.28, blur: 2, rotate: 7, depth: 0.5, dur: 18, delay: 2.3 },
];

export function EvidenceField() {
  const reduced = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 38, damping: 20, mass: 0.7 });
  const sy = useSpring(my, { stiffness: 38, damping: 20, mass: 0.7 });

  useEffect(() => {
    if (reduced) return;
    const onMove = (e: PointerEvent) => {
      mx.set((e.clientX / window.innerWidth - 0.5) * 2);
      my.set((e.clientY / window.innerHeight - 0.5) * 2);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [mx, my, reduced]);

  // Clear the type block, then fall away at the edges so nothing is cut hard.
  const mask =
    "radial-gradient(40% 36% at 50% 46%, transparent 48%, black 86%), linear-gradient(to right, transparent, black 6%, black 94%, transparent)";

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute left-1/2 top-0 hidden h-full w-screen -translate-x-1/2 select-none overflow-clip lg:block"
    >
      <div className="absolute inset-0" style={{ maskImage: mask, WebkitMaskImage: mask, maskComposite: "intersect", WebkitMaskComposite: "source-in" }}>
        {PLATES.map((p, i) => (
          <Floating key={i} p={p} sx={sx} sy={sy} reduced={!!reduced} />
        ))}
      </div>
    </div>
  );
}

function Floating({ p, sx, sy, reduced }: { p: Plate; sx: MotionValue<number>; sy: MotionValue<number>; reduced: boolean }) {
  const px = useTransform(sx, (v) => v * -26 * p.depth);
  const py = useTransform(sy, (v) => v * -18 * p.depth);

  return (
    <motion.div
      className="absolute"
      style={{ left: `${p.x}%`, top: `${p.y}%`, x: reduced ? 0 : px, y: reduced ? 0 : py, translateX: "-50%", translateY: "-50%" }}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: p.o, scale: 1 }}
      transition={{ duration: 1.3, delay: 0.25 + p.delay * 0.2, ease: [0.16, 1, 0.3, 1] }}
    >
      <motion.div
        animate={reduced ? undefined : { y: [0, -11, 0] }}
        transition={{ duration: p.dur, delay: p.delay, repeat: Infinity, ease: "easeInOut" }}
        style={{ rotate: `${p.rotate}deg`, filter: p.blur ? `blur(${p.blur}px)` : undefined }}
      >
        <div
          className="relative overflow-hidden rounded-[10px] ring-1 ring-white/[0.07]"
          style={{ width: p.w, height: Math.round(p.w * p.ratio), boxShadow: "0 24px 60px -20px rgb(0 0 0 / 0.9)" }}
        >
          <Image
            src={`/hero/${p.src}.webp`}
            alt=""
            fill
            sizes="200px"
            className="object-cover"
            priority={p.o > 0.85}
          />
          {/* Sinks the plate into the page and keeps the photography from going flat grey. */}
          <span className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-canvas/65" />
          <span className="absolute inset-x-0 top-0 h-px bg-white/15" />
        </div>
      </motion.div>
    </motion.div>
  );
}
