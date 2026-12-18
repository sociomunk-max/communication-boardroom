"use client";
import { motion } from "framer-motion";
import { METRIC_KEYS, METRIC_LABEL } from "@/lib/engine/scoring";
import type { MetricKey } from "@/lib/types";

/** Twelve metrics as thin horizontal bars: one hue (magnitude), value as text, previous session as a tick. */
export function MetricBars({ metrics, previous, focus = [] }: { metrics: Record<MetricKey, number>; previous?: Record<MetricKey, number>; focus?: MetricKey[] }) {
  return (
    <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
      {METRIC_KEYS.map((k, i) => {
        const v = metrics[k];
        const p = previous?.[k];
        const delta = p !== undefined ? v - p : null;
        return (
          <div key={k} className="group" title={p !== undefined ? `Previous session: ${p}` : undefined}>
            <div className="flex items-baseline justify-between text-[13px]">
              <span className={focus.includes(k) ? "font-medium" : "text-text/80"}>
                {METRIC_LABEL[k]} {focus.includes(k) && <span className="ml-1 text-[10px] text-faint">FOCUS</span>}
              </span>
              <span className="tabular flex items-baseline gap-2">
                {delta !== null && delta !== 0 && <span className={delta > 0 ? "text-[11px] text-good" : "text-[11px] text-bad"}>{delta > 0 ? "▲" : "▼"} {Math.abs(delta)}</span>}
                <span className="font-semibold">{v}</span>
              </span>
            </div>
            <div className="relative mt-1.5 h-[6px] rounded-full bg-white/[0.06]">
              <motion.div className="h-full rounded-full bg-accent" initial={{ width: 0 }} animate={{ width: `${v}%` }} transition={{ delay: i * 0.04, type: "spring", stiffness: 60, damping: 18 }} />
              {p !== undefined && <div className="absolute -top-[3px] h-3 w-[2px] rounded bg-white/50" style={{ left: `${p}%` }} />}
            </div>
          </div>
        );
      })}
    </div>
  );
}
