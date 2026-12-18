"use client";
import { useEffect, useRef } from "react";
import { FILLERS, HEDGES } from "@/lib/analysis/lexicon";

const BAD = new Set([...FILLERS, ...HEDGES].filter((w) => !w.includes(" ")));

/** Rolling live transcript: fillers and hedges are marked as you say them. */
export function Transcript({ finalText, interim }: { finalText: string; interim: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: "smooth" });
  }, [finalText, interim]);
  const words = finalText.split(/\s+/).filter(Boolean).slice(-120);
  return (
    <div ref={ref} className="max-h-24 overflow-y-auto text-[15px] leading-relaxed [mask-image:linear-gradient(to_bottom,transparent,black_35%)]">
      {words.length === 0 && !interim && <span className="text-faint">Start speaking. The board is listening…</span>}
      {words.map((w, i) => {
        const k = w.toLowerCase().replace(/[^a-z']/g, "");
        return (
          <span key={i} className={BAD.has(k) ? "text-bad underline decoration-bad/50 decoration-dotted underline-offset-4" : "text-text/90"}>
            {w}{" "}
          </span>
        );
      })}
      <span className="text-muted">{interim}</span>
    </div>
  );
}
