"use client";
import { AnimatePresence, motion } from "framer-motion";
import { COACHES } from "@/lib/coaches";
import type { Interruption } from "@/lib/types";

/** The big moment: a coach stops you. Lines reveal one after another. */
export function InterruptionCard({ it }: { it: Interruption | null }) {
  return (
    <AnimatePresence mode="wait">
      {it && (
        <motion.div
          key={it.id}
          initial={{ opacity: 0, y: -16, scale: 0.97, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -8, filter: "blur(6px)" }}
          transition={{ type: "spring", stiffness: 260, damping: 26 }}
          className="glass relative overflow-hidden rounded-2xl px-6 py-5"
          style={{ boxShadow: `0 0 0 1px ${COACHES[it.coachId].color}55, 0 30px 80px -20px ${COACHES[it.coachId].color}55` }}
          role="status"
          aria-live="assertive"
        >
          <div className="absolute inset-x-0 top-0 h-[2px] overflow-hidden">
            <div className="sweep h-full w-1/2" style={{ background: `linear-gradient(90deg, transparent, ${COACHES[it.coachId].color}, transparent)` }} />
          </div>
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: it.polarity === "praise" ? "#34d399" : "#f87171" }} />
            <span className="label" style={{ color: COACHES[it.coachId].color }}>{COACHES[it.coachId].title}</span>
            <span className="label">· {COACHES[it.coachId].name}</span>
            {it.source === "claude" && <span className="ml-auto rounded-full border hairline px-2 py-0.5 text-[10px] text-muted">Claude</span>}
          </div>
          <div className="mt-2 space-y-1">
            {it.lines.map((l, i) => (
              <motion.p
                key={l + i}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 + i * 0.55 }}
                className={i === 0 ? "text-2xl font-semibold tracking-tight" : "text-lg text-text/85"}
              >
                “{l}”
              </motion.p>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
