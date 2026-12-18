"use client";
import { AnimatePresence, motion } from "framer-motion";
import { COACHES } from "@/lib/coaches";
import type { EarpieceCall } from "@/lib/types";

const TONE = { fix: "#f87171", praise: "#34d399", info: "#338ced" } as const;
const ICON = { fix: "▲", praise: "●", info: "◆" } as const;

/** F1-style radio: short calls slide in, live for a few seconds, then fade. */
export function Earpiece({ calls }: { calls: EarpieceCall[] }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
        </span>
        <span className="label">Earpiece · Radio</span>
      </div>
      <div className="flex min-h-[220px] flex-col gap-2">
        <AnimatePresence initial={false}>
          {calls.slice(-5).reverse().map((c) => (
            <motion.div
              key={c.id}
              layout
              initial={{ opacity: 0, x: -24, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              className="glass flex items-center gap-3 rounded-xl px-3.5 py-2.5"
            >
              <span className="text-[10px]" style={{ color: TONE[c.tone] }} aria-label={c.tone}>{ICON[c.tone]}</span>
              <span className="text-[15px] font-medium tracking-tight">{c.text}</span>
              {c.coachId && <span className="ml-auto text-[10px] text-faint">{COACHES[c.coachId].name.split(" ")[0]}</span>}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
