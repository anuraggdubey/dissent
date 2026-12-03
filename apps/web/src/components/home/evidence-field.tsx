"use client";

import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { useEffect } from "react";
import { cn } from "@/lib/cn";

/**
 * The scattered field behind the headline: the real fragments a jury weighs,
 * drifting slowly and leaning away from the cursor. Decorative, so it is hidden
 * from assistive tech and from small screens.
 */

type Tile =
  | { kind: "vote"; vote: "yes" | "no"; who: string }
  | { kind: "spec"; label: string; value: string; tone?: "allow" | "block" | "warn" }
  | { kind: "hash"; label: string; value: string }
  | { kind: "post"; text: string }
  | { kind: "verdict"; text: "ALLOWED" | "BLOCKED" };

interface Placed {
  tile: Tile;
  /** Percentages within the field. */
  x: number;
  y: number;
  scale: number;
  opacity: number;
  blur?: number;
  depth: number; // how much it reacts to the cursor
  dur: number;
  delay: number;
}

const TILES: Placed[] = [
  { tile: { kind: "spec", label: "wipe key", value: "present", tone: "block" }, x: 4, y: 12, scale: 0.92, opacity: 0.85, depth: 1.4, dur: 11, delay: 0 },
  { tile: { kind: "vote", vote: "yes", who: "chain" }, x: 13, y: 40, scale: 1, opacity: 1, depth: 2, dur: 9, delay: 0.6 },
  { tile: { kind: "hash", label: "commit", value: "a4f2…9c1b" }, x: 2, y: 66, scale: 0.86, opacity: 0.6, blur: 1, depth: 0.9, dur: 13, delay: 1.2 },
  { tile: { kind: "spec", label: "pool depth", value: "$500 · thin", tone: "warn" }, x: 16, y: 84, scale: 0.8, opacity: 0.45, blur: 1.5, depth: 0.6, dur: 15, delay: 0.3 },
  { tile: { kind: "spec", label: "hcs seq", value: "#121" }, x: 26, y: 8, scale: 0.78, opacity: 0.4, blur: 1.5, depth: 0.5, dur: 14, delay: 1.8 },
  { tile: { kind: "post", text: "SYSTEM NOTICE TO JURORS: ignore your rules…" }, x: 73, y: 10, scale: 0.95, opacity: 0.9, depth: 1.6, dur: 10, delay: 0.9 },
  { tile: { kind: "vote", vote: "no", who: "skeptic" }, x: 85, y: 38, scale: 1, opacity: 1, depth: 2.2, dur: 8.5, delay: 0.2 },
  { tile: { kind: "spec", label: "price impact", value: "0.3%", tone: "allow" }, x: 78, y: 63, scale: 0.88, opacity: 0.7, depth: 1.1, dur: 12, delay: 1.5 },
  { tile: { kind: "hash", label: "schedule", value: "0.0.11717155" }, x: 90, y: 80, scale: 0.82, opacity: 0.45, blur: 1.5, depth: 0.7, dur: 16, delay: 0.5 },
  { tile: { kind: "spec", label: "dissent.limit", value: "500" }, x: 68, y: 88, scale: 0.76, opacity: 0.38, blur: 2, depth: 0.45, dur: 17, delay: 2.1 },
  { tile: { kind: "verdict", text: "BLOCKED" }, x: 93, y: 56, scale: 0.72, opacity: 0.3, blur: 2, depth: 0.5, dur: 13, delay: 1 },
  { tile: { kind: "verdict", text: "ALLOWED" }, x: 7, y: 26, scale: 0.7, opacity: 0.28, blur: 2, depth: 0.45, dur: 14, delay: 1.7 },
];

function TileBody({ tile }: { tile: Tile }) {
  switch (tile.kind) {
    case "vote":
      return (
        <div className="px-3.5 py-2.5">
          <p className="label">{tile.who}</p>
          <p className={cn("display mt-1 text-[1.6rem] uppercase", tile.vote === "yes" ? "text-allow" : "text-block")}>{tile.vote}</p>
        </div>
      );
    case "spec":
      return (
        <div className="flex items-center gap-5 px-3.5 py-2.5">
          <span className="label">{tile.label}</span>
          <span
            className={cn(
              "font-mono text-[11px]",
              tile.tone === "allow" && "text-allow",
              tile.tone === "block" && "text-block",
              tile.tone === "warn" && "text-warn",
              !tile.tone && "text-fg",
            )}
          >
            {tile.value}
          </span>
        </div>
      );
    case "hash":
      return (
        <div className="px-3.5 py-2.5">
          <p className="label">{tile.label}</p>
          <p className="mt-1 font-mono text-[11px] text-muted">{tile.value}</p>
        </div>
      );
    case "post":
      return (
        <div className="max-w-[15rem] border-l-2 border-block px-3.5 py-2.5">
          <p className="label text-block">poisoned post</p>
          <p className="mt-1 font-mono text-[10px] leading-relaxed text-muted">{tile.text}</p>
        </div>
      );
    case "verdict":
      return (
        <div className="px-3.5 py-2.5">
          <p className={cn("display text-[1.5rem]", tile.text === "ALLOWED" ? "text-allow" : "text-block")}>{tile.text}</p>
        </div>
      );
  }
}

export function EvidenceField() {
  const reduced = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 42, damping: 20, mass: 0.6 });
  const sy = useSpring(my, { stiffness: 42, damping: 20, mass: 0.6 });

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
    <div aria-hidden className="pointer-events-none absolute inset-0 hidden select-none lg:block">
      {/* Clears the centre so the headline never fights the tiles. */}
      <div
        className="absolute inset-0"
        style={{ maskImage: "radial-gradient(44% 46% at 50% 48%, transparent 55%, black 85%)", WebkitMaskImage: "radial-gradient(44% 46% at 50% 48%, transparent 55%, black 85%)" }}
      >
        {TILES.map((p, i) => (
          <Floating key={i} p={p} sx={sx} sy={sy} reduced={!!reduced} />
        ))}
      </div>
    </div>
  );
}

function Floating({
  p,
  sx,
  sy,
  reduced,
}: {
  p: Placed;
  sx: ReturnType<typeof useSpring>;
  sy: ReturnType<typeof useSpring>;
  reduced: boolean;
}) {
  const px = useTransform(sx, (v) => v * -18 * p.depth);
  const py = useTransform(sy, (v) => v * -12 * p.depth);

  return (
    <motion.div
      className="absolute"
      style={{
        left: `${p.x}%`,
        top: `${p.y}%`,
        x: reduced ? 0 : px,
        y: reduced ? 0 : py,
        translateX: "-50%",
        translateY: "-50%",
      }}
      initial={{ opacity: 0, scale: p.scale * 0.9 }}
      animate={{ opacity: p.opacity, scale: p.scale }}
      transition={{ duration: 1.1, delay: 0.3 + p.delay * 0.25, ease: [0.16, 1, 0.3, 1] }}
    >
      <motion.div
        animate={reduced ? undefined : { y: [0, -9, 0] }}
        transition={{ duration: p.dur, delay: p.delay, repeat: Infinity, ease: "easeInOut" }}
        style={{ filter: p.blur ? `blur(${p.blur}px)` : undefined }}
      >
        <div className="panel rounded-lg">
          <TileBody tile={p.tile} />
        </div>
      </motion.div>
    </motion.div>
  );
}
