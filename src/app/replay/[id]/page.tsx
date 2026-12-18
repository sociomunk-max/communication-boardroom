"use client";
import { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import clsx from "clsx";
import { COACHES } from "@/lib/coaches";
import { MODES } from "@/lib/modes";
import { deriveInsights, memory, memoryBrief } from "@/lib/memory";
import { useLlmStatus } from "@/lib/hooks/useStatus";
import { silenceCoaches, speakAs } from "@/lib/media";
import type { SessionRecord, TimelineEvent } from "@/lib/types";
import { LineChart } from "@/components/charts/LineChart";
import { MetricBars } from "@/components/charts/MetricBars";
import { Avatar } from "@/components/boardroom/Avatar";
import { InterruptionCard } from "@/components/boardroom/InterruptionCard";
import { Button, Glass } from "@/components/ui/primitives";

const fmt = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
const KIND_ICON: Record<TimelineEvent["kind"], { icon: string; color: string }> = {
  fix: { icon: "▲", color: "#f87171" },
  "attention-drop": { icon: "▼", color: "#f87171" },
  praise: { icon: "●", color: "#34d399" },
  "attention-peak": { icon: "▲", color: "#34d399" },
  milestone: { icon: "◆", color: "#efefef" },
};

export default function Replay({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const status = useLlmStatus();
  const [rec, setRec] = useState<SessionRecord | null | undefined>(undefined);
  const [prev, setPrev] = useState<SessionRecord | undefined>();
  const [focusT, setFocusT] = useState<number | null>(null);
  const [play, setPlay] = useState<number | null>(null);
  const [thinking, setThinking] = useState(false);
  const spoken = useRef(new Set<string>());

  useEffect(() => {
    const all = memory.list();
    const r = all.find((s) => s.id === id) ?? null;
    setRec(r);
    if (r) setPrev(all.filter((s) => s.createdAt < r.createdAt && s.mode === r.mode).pop() ?? all.filter((s) => s.createdAt < r.createdAt).pop());
  }, [id]);

  // Upgrade the debrief with Claude (each coach writes its own note) when available.
  useEffect(() => {
    if (!rec || !status.llm || rec.debriefSource === "claude" || thinking) return;
    setThinking(true);
    const ins = deriveInsights(memory.list().filter((s) => s.id !== rec.id));
    fetch("/api/debrief", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: rec.mode,
        coaches: rec.coaches,
        transcript: rec.transcript.map((w) => w.text).join(" ").slice(0, 20000),
        metrics: rec.metrics,
        timeline: rec.timeline.map((e) => `${fmt(e.t)} ${e.label}${e.detail ? ` (${e.detail})` : ""}`).slice(0, 80),
        memory: memoryBrief(ins),
      }),
    })
      .then((r) => r.json())
      .then((j) => {
        if (!j.debrief?.length) return;
        const next: SessionRecord = { ...rec, debrief: j.debrief, headline: j.headline ?? rec.headline, drills: j.drills ?? [], debriefSource: "claude" };
        memory.save(next);
        setRec(next);
      })
      .catch(() => {})
      .finally(() => setThinking(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec?.id, status.llm]);

  // Replay playback at 4x.
  useEffect(() => {
    if (play === null || !rec) return;
    const end = rec.durationSec * 1000;
    const iv = setInterval(() => {
      setPlay((p) => {
        if (p === null) return null;
        const n = p + 200 * 4;
        if (n >= end) return null;
        return n;
      });
    }, 200);
    return () => clearInterval(iv);
  }, [play === null, rec]);

  const active = useMemo(() => (rec && play !== null ? rec.interruptions.filter((i) => play >= i.t && play - i.t < 14000).pop() ?? null : null), [rec, play]);
  useEffect(() => {
    if (active && !spoken.current.has(active.id)) {
      spoken.current.add(active.id);
      speakAs(active.coachId, active.lines.join(" "));
    }
  }, [active]);
  useEffect(() => () => silenceCoaches(), []);

  if (rec === undefined) return <main className="p-10 text-muted">Loading replay…</main>;
  if (rec === null)
    return (
      <main className="mx-auto max-w-xl p-10 text-center">
        <h1 className="text-2xl font-semibold">Session not found</h1>
        <p className="mt-2 text-muted">Sessions are stored in this browser. It may have been cleared.</p>
        <Link href="/boardroom" className="mt-6 inline-block text-accent">Start a new session →</Link>
      </main>
    );

  const m = MODES[rec.mode];
  const headline = rec.headline ?? (rec.overall >= 75 ? "A strong session: the board would back you." : rec.overall >= 55 ? "Promising: the fixes below are worth points next time." : "A rough start, and exactly why you practise here.");
  const cursor = play ?? focusT;
  const markers = rec.timeline.map((e) => ({ t: e.t, label: e.label, kind: e.kind }));

  return (
    <main className="mx-auto max-w-7xl px-6 pb-24 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="label">Replay · {m.label} · {new Date(rec.createdAt).toLocaleString()}</div>
          <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight">{headline}</h1>
          <p className="mt-2 text-sm text-muted">
            {fmt(rec.durationSec * 1000)} · {rec.stats.totalWords} words · {rec.stats.avgWpm} wpm · {rec.interruptions.length} interruptions · {rec.coaches.length} coaches
          </p>
        </div>
        <div className="flex items-center gap-6">
          <div className="text-right">
            <div className="label">Overall</div>
            <div className="tabular text-6xl font-semibold tracking-tighter">{rec.overall}</div>
            {prev && <div className={clsx("text-xs", rec.overall >= prev.overall ? "text-good" : "text-bad")}>{rec.overall >= prev.overall ? "▲" : "▼"} {Math.abs(rec.overall - prev.overall)} vs last</div>}
          </div>
        </div>
      </div>

      {/* Attention + timeline */}
      <Glass className="mt-8 p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="label">Audience attention · click to jump</div>
          <div className="flex items-center gap-2">
            <span className="hidden gap-3 text-[11px] text-muted sm:flex">
              <span><span className="text-bad">▲</span> fix / drop</span>
              <span><span className="text-good">●</span> praise / peak</span>
              <span>◆ milestone</span>
            </span>
            {play === null ? (
              <Button variant="ghost" className="!py-1.5 text-xs" onClick={() => { spoken.current.clear(); setPlay(0); }}>▶ Play replay</Button>
            ) : (
              <Button variant="ghost" className="!py-1.5 text-xs" onClick={() => { setPlay(null); silenceCoaches(); }}>■ Stop · {fmt(play)}</Button>
            )}
          </div>
        </div>
        <LineChart points={rec.attentionSeries.map((p) => ({ t: p.t, v: p.avg }))} markers={markers} formatX={fmt} label="Average audience attention over the session" height={210} playhead={cursor ?? undefined} onPick={setFocusT} />
        {play !== null && <div className="mx-auto mt-4 max-w-xl"><InterruptionCard it={active} /></div>}
      </Glass>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.25fr]">
        <Glass className="p-5">
          <div className="label mb-3">Timeline</div>
          <ol className="max-h-[420px] space-y-1 overflow-y-auto pr-1">
            {rec.timeline.map((e, i) => (
              <li key={i}>
                <button onClick={() => setFocusT(e.t)} className={clsx("flex w-full items-start gap-3 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/[0.04]", focusT === e.t && "bg-white/[0.06]")}>
                  <span className="tabular w-11 shrink-0 pt-0.5 text-[12px] text-faint">{fmt(e.t)}</span>
                  <span className="pt-0.5 text-[10px]" style={{ color: KIND_ICON[e.kind].color }}>{KIND_ICON[e.kind].icon}</span>
                  <span className="min-w-0">
                    <span className="text-[14px] font-medium">{e.label}</span>
                    {e.coachId && <span className="ml-2 text-[11px]" style={{ color: COACHES[e.coachId].color }}>{COACHES[e.coachId].name.split(" ")[0]}</span>}
                    {e.detail && <span className="block text-[12px] text-muted">{e.detail}</span>}
                  </span>
                </button>
              </li>
            ))}
            {rec.timeline.length === 0 && <li className="text-sm text-faint">No events. Speak longer for a richer replay.</li>}
          </ol>
        </Glass>

        <Glass className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="label">Metrics</div>
            {prev && <div className="text-[11px] text-faint">│ tick = previous session</div>}
          </div>
          <MetricBars metrics={rec.metrics} previous={prev?.metrics} focus={m.focus} />
        </Glass>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Glass className="p-5">
          <div className="label mb-3">Strengths</div>
          <ul className="space-y-2 text-sm">{rec.strengths.map((s) => <li key={s} className="flex gap-2"><span className="text-good">●</span>{s}</li>)}</ul>
          <div className="label mb-3 mt-6">Fix next</div>
          <ul className="space-y-2 text-sm">{rec.fixes.map((s) => <li key={s} className="flex gap-2"><span className="text-bad">▲</span><span>{s}</span></li>)}</ul>
          {rec.drills?.length ? (
            <>
              <div className="label mb-3 mt-6">Drills for next session</div>
              <ol className="list-decimal space-y-2 pl-4 text-sm text-text/90">{rec.drills.map((d) => <li key={d}>{d}</li>)}</ol>
            </>
          ) : null}
        </Glass>

        <Glass className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div className="label">The board&apos;s debrief</div>
            <span className="text-[11px] text-faint">{thinking ? "Coaches are writing their notes…" : rec.debriefSource === "claude" ? "Written by each coach agent" : "On-device debrief"}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {rec.debrief.map((d, i) => (
              <motion.div key={d.coachId} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="flex gap-3 rounded-xl border hairline bg-white/[0.02] p-3.5">
                <Avatar id={d.coachId} size={40} />
                <div className="min-w-0">
                  <div className="text-[13px] font-medium">{COACHES[d.coachId].name} <span className="text-[11px] font-normal" style={{ color: COACHES[d.coachId].color }}>{COACHES[d.coachId].title}</span></div>
                  <p className="mt-1 text-[13px] leading-relaxed text-text/85">{d.note}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </Glass>
      </div>

      <Glass className="mt-6 p-5">
        <div className="label mb-3">Transcript</div>
        <p className="text-[15px] leading-relaxed">
          {rec.transcript.length === 0 && <span className="text-faint">No transcript recorded.</span>}
          {rec.transcript.map((w, i) => {
            const near = cursor !== null && Math.abs(w.t - cursor) < 2500;
            const past = play !== null && w.t > play;
            return (
              <span key={i} className={clsx("transition-colors", near && "rounded bg-accent/25", past && "text-faint")}>
                {w.text}{" "}
              </span>
            );
          })}
        </p>
      </Glass>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={`/boardroom`}><Button>Practise again</Button></Link>
        <Link href="/progress"><Button variant="ghost">See your progress</Button></Link>
        <Link href={`/debate?topic=${encodeURIComponent(`How should I improve my ${m.label.toLowerCase()}?`)}`}><Button variant="ghost">Ask the board to debate it</Button></Link>
      </div>
    </main>
  );
}
