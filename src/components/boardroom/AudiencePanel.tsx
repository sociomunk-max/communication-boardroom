"use client";
import { motion } from "framer-motion";
import { AUDIENCE, REACTION_COLOR } from "@/lib/audience";
import type { AudienceState } from "@/lib/types";
import { Sparkline } from "../charts/Sparkline";

/** The simulated room: each persona's attention and current reaction. */
export function AudiencePanel({ audience, series }: { audience: AudienceState[]; series: number[] }) {
  const avg = audience.reduce((a, b) => a + b.attention, 0) / Math.max(1, audience.length);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end justify-between">
        <span className="label">Audience attention</span>
        <span className="tabular text-2xl font-semibold tracking-tight">{Math.round(avg)}<span className="text-sm text-faint">/100</span></span>
      </div>
      <Sparkline values={series} height={44} />
      <ul className="flex flex-col gap-1.5">
        {audience.map((a, i) => {
          const p = AUDIENCE[a.id];
          return (
            <li key={a.id + i} className="flex items-center gap-2.5 rounded-lg px-1 py-1">
              <span className="w-5 text-center text-sm" aria-hidden>{p.emoji}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between text-[12px]">
                  <span>{p.label}</span>
                  <motion.span
                    key={a.reaction}
                    initial={{ opacity: 0, y: -3 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="inline-flex items-center gap-1 text-[11px] text-muted"
                  >
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: REACTION_COLOR[a.reaction] }} />
                    {a.reaction}
                  </motion.span>
                </div>
                <div className="mt-1 h-[5px] overflow-hidden rounded-full bg-white/[0.06]">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: "#338ced" }}
                    animate={{ width: `${a.attention}%`, opacity: 0.45 + a.attention / 180 }}
                    transition={{ type: "spring", stiffness: 80, damping: 20 }}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
