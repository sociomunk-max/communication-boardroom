"use client";
import { motion } from "framer-motion";
import { COACHES } from "@/lib/coaches";
import type { CoachId } from "@/lib/types";

/**
 * Live coach avatar: a lit glass bust with the coach's accent colour. It
 * breathes when idle, flares and "talks" (animated voice bars) when the
 * coach has the floor, and tints green/red briefly after praise/fixes.
 */
export function Avatar({ id, size = 64, speaking = false, mood }: { id: CoachId; size?: number; speaking?: boolean; mood?: "fix" | "praise" | null }) {
  const c = COACHES[id];
  const ring = mood === "praise" ? "#34d399" : mood === "fix" ? "#f87171" : c.color;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <motion.div
        className="absolute inset-0 rounded-full"
        style={{ background: `radial-gradient(circle, ${ring}55, transparent 70%)` }}
        animate={speaking ? { scale: [1, 1.5, 1.25], opacity: [0.6, 1, 0.8] } : { scale: 1.15, opacity: 0.35 }}
        transition={speaking ? { duration: 1.2, repeat: Infinity, repeatType: "mirror" } : { duration: 0.6 }}
      />
      <div
        className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full"
        style={{
          background: `radial-gradient(circle at 35% 30%, ${c.color}ee, ${c.color}55 45%, #0b0d12 100%)`,
          boxShadow: `0 0 0 1.5px ${ring}${speaking ? "ff" : "66"}, 0 10px 30px -8px ${c.color}88, inset 0 -8px 18px rgba(0,0,0,0.5)`,
        }}
      >
        {/* head-and-shoulders silhouette */}
        <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full opacity-35" aria-hidden>
          <circle cx="32" cy="25" r="11" fill="#000" />
          <path d="M10 64c2-14 11-21 22-21s20 7 22 21z" fill="#000" />
        </svg>
        <span className="relative font-semibold tracking-tight text-white drop-shadow" style={{ fontSize: size * 0.28 }}>
          {c.initials}
        </span>
      </div>
      {speaking && (
        <div className="absolute -bottom-3 left-1/2 flex h-3 -translate-x-1/2 items-center gap-[2px]">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="talk-bar block w-[3px] rounded-full" style={{ height: 12, background: c.color, animationDelay: `${i * 0.08}s` }} />
          ))}
        </div>
      )}
    </div>
  );
}
