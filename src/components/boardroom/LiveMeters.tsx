"use client";
import clsx from "clsx";
import type { LiveSnapshot } from "@/lib/types";

function Meter({ label, value, sub, state }: { label: string; value: string; sub?: string; state?: "good" | "warn" | "bad" }) {
  return (
    <div className="min-w-0 rounded-xl border hairline bg-white/[0.02] px-3 py-2">
      <div className="label !text-[10px]">{label}</div>
      <div className="mt-0.5 flex items-baseline gap-1.5">
        <span className="tabular text-lg font-semibold tracking-tight">{value}</span>
        {state && (
          <span className={clsx("text-[10px]", state === "good" && "text-good", state === "warn" && "text-warn", state === "bad" && "text-bad")}>
            {state === "good" ? "● on target" : state === "warn" ? "▲ watch" : "▲ fix"}
          </span>
        )}
      </div>
      {sub && <div className="truncate text-[10px] text-faint">{sub}</div>}
    </div>
  );
}

export function LiveMeters({ s, ideal }: { s: LiveSnapshot | null; ideal: [number, number] }) {
  const wpm = s ? Math.round(s.wpm) : 0;
  const wpmState = !s || s.totalWords < 10 ? undefined : wpm > ideal[1] + 15 || wpm < ideal[0] - 30 ? "bad" : wpm > ideal[1] || wpm < ideal[0] ? "warn" : "good";
  const fr = s?.fillerRate ?? 0;
  const pv = s?.pitchVariety ?? 0;
  const en = s?.energy ?? 0;
  return (
    <div className="grid grid-cols-3 gap-2 lg:grid-cols-6">
      <Meter label="Pace" value={`${wpm}`} sub={`wpm · ideal ${ideal[0]}–${ideal[1]}`} state={wpmState} />
      <Meter label="Fillers" value={`${s?.fillerCount ?? 0}`} sub={`${fr.toFixed(1)} per 100 words`} state={!s || s.totalWords < 20 ? undefined : fr > 4 ? "bad" : fr > 2 ? "warn" : "good"} />
      <Meter label="Pitch variety" value={`${Math.round(pv * 100)}`} sub="monotone < 18" state={!s || s.elapsedSec < 15 ? undefined : pv < 0.18 ? "bad" : pv < 0.3 ? "warn" : "good"} />
      <Meter label="Energy" value={`${Math.round(en * 100)}`} sub="vocal projection" state={!s || s.elapsedSec < 10 ? undefined : en < 0.16 ? "bad" : en < 0.3 ? "warn" : "good"} />
      <Meter label="Pauses" value={`${s?.pauseCount ?? 0}`} sub="deliberate, 0.6–2.5s" />
      <Meter label="Hooks" value={`${(s?.storyCount ?? 0) + (s?.questionCount ?? 0) + (s?.dataCount ?? 0)}`} sub={`${s?.storyCount ?? 0} story · ${s?.questionCount ?? 0} q · ${s?.dataCount ?? 0} data`} />
    </div>
  );
}
