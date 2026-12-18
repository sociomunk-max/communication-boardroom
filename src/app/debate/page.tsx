"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { COACHES, COACH_IDS } from "@/lib/coaches";
import { MODES, MODE_IDS } from "@/lib/modes";
import { localDebate } from "@/lib/engine/debate";
import { deriveInsights, memory, memoryBrief } from "@/lib/memory";
import { useLlmStatus } from "@/lib/hooks/useStatus";
import { silenceCoaches, speakAs } from "@/lib/media";
import type { CoachId, DebateResult, DebateTurn, ModeId } from "@/lib/types";
import { BoardTable } from "@/components/boardroom/BoardTable";
import { Avatar } from "@/components/boardroom/Avatar";
import { Button, Glass, Pill } from "@/components/ui/primitives";

const SUGGESTIONS = [
  "How should I open my investor pitch?",
  "How do I handle a hostile question from the audience?",
  "Should I use slides or just talk?",
  "How do I close a sales call?",
  "How do I stop being nervous on stage?",
  "Story or data: what should lead?",
];

type Summary = Pick<DebateResult, "agreements" | "disagreements" | "recommendation">;

function DebateRoom() {
  const q = useSearchParams();
  const status = useLlmStatus();
  const [topic, setTopic] = useState(q.get("topic") ?? SUGGESTIONS[0]);
  const [mode, setMode] = useState<ModeId>("investor-pitch");
  const [seated, setSeated] = useState<CoachId[]>(["storyteller", "presenter", "leader", "negotiator", "executive"]);
  const [turns, setTurns] = useState<DebateTurn[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [running, setRunning] = useState(false);
  const [voice, setVoice] = useState(false);
  const [source, setSource] = useState<"engine" | "claude" | null>(null);
  const run = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns, summary]);
  useEffect(() => () => silenceCoaches(), []);

  const say = (t: DebateTurn) => voice && t.coachId !== "moderator" && speakAs(t.coachId, t.text.replace(/\n/g, ". "));

  const start = async () => {
    const id = ++run.current;
    silenceCoaches();
    setTurns([]);
    setSummary(null);
    setRunning(true);
    const brief = memoryBrief(deriveInsights(memory.list()));

    if (status.llm) {
      setSource("claude");
      try {
        const res = await fetch("/api/debate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic, coaches: seated, mode, memory: brief }) });
        if (!res.ok || !res.body) throw new Error("debate failed");
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done || id !== run.current) break;
          buf += dec.decode(value, { stream: true });
          let nl;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, nl);
            buf = buf.slice(nl + 1);
            if (!line.trim()) continue;
            const ev = JSON.parse(line);
            if (ev.type === "turn") {
              setTurns((t) => [...t, ev.turn]);
              say(ev.turn);
            } else if (ev.type === "summary") {
              setTurns((t) => [...t, { coachId: "moderator", kind: "summary", text: "Here's where everyone agrees, and where opinions differ." }]);
              setSummary({ agreements: ev.agreements, disagreements: ev.disagreements, recommendation: ev.recommendation });
            }
          }
        }
        if (id === run.current) setRunning(false);
        return;
      } catch {
        // fall through to the on-device debate
      }
    }

    setSource("engine");
    const d = localDebate(topic, seated, mode);
    for (const t of d.turns) {
      await new Promise((r) => setTimeout(r, t.kind === "opening" ? 1400 : 1900));
      if (id !== run.current) return;
      setTurns((x) => [...x, t]);
      say(t);
    }
    setSummary({ agreements: d.agreements, disagreements: d.disagreements, recommendation: d.recommendation });
    setRunning(false);
  };

  const last = turns[turns.length - 1];
  const speaking = running && last && last.coachId !== "moderator" ? last.coachId : null;

  return (
    <main className="mx-auto max-w-7xl px-6 pb-24 pt-8">
      <div className="label">Debate mode</div>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Put a question to the board. Watch the experts disagree.</h1>

      <Glass className="mt-6 p-4">
        <div className="flex flex-col gap-3 md:flex-row">
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !running && start()}
            className="flex-1 rounded-xl border hairline bg-black/30 px-4 py-3 text-[15px] outline-none focus:border-white/30"
            placeholder="Ask the board anything about communicating…"
            aria-label="Debate question"
          />
          <select value={mode} onChange={(e) => setMode(e.target.value as ModeId)} className="rounded-xl border hairline bg-black/30 px-3 py-3 text-sm" aria-label="Context">
            {MODE_IDS.map((m) => <option key={m} value={m}>{MODES[m].label}</option>)}
          </select>
          <Button className="h-12 px-6" disabled={running || topic.trim().length < 3 || seated.length < 2} onClick={start}>{running ? "Debating…" : "Start debate"}</Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => <Pill key={s} onClick={() => setTopic(s)} active={topic === s}>{s}</Pill>)}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="label mr-1">At the table</span>
          {COACH_IDS.map((id) => (
            <Pill key={id} active={seated.includes(id)} onClick={() => setSeated((l) => (l.includes(id) ? (l.length > 2 ? l.filter((x) => x !== id) : l) : [...l, id]))}>
              <span style={{ color: COACHES[id].color }}>●</span> {COACHES[id].name.split(" ")[0]}
            </Pill>
          ))}
          <span className="ml-auto flex items-center gap-2">
            <Pill active={voice} onClick={() => setVoice((v) => !v)}>🔊 Voices</Pill>
            <span className="text-[11px] text-faint">{status.llm ? "✦ Each coach is a separate Claude agent" : "On-device debate · add an API key for live agents"}</span>
          </span>
        </div>
      </Glass>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="relative h-[420px]">
          <BoardTable seated={seated} speaking={speaking} moods={{}} centre={
            <AnimatePresence mode="wait">
              {speaking && (
                <motion.div key={turns.length} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-center text-sm font-medium text-text/90">
                  {last.text.split("\n")[0]}
                </motion.div>
              )}
            </AnimatePresence>
          } />
        </div>

        <Glass className="flex max-h-[620px] flex-col overflow-hidden p-0">
          <div className="flex items-center justify-between border-b hairline px-5 py-3">
            <span className="label">Transcript</span>
            {source && <span className="text-[11px] text-faint">{source === "claude" ? "Live multi-agent debate" : "On-device debate"}</span>}
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {!turns.length && !running && <p className="text-sm text-faint">Ask a question and the coaches will take positions, rebut each other, and the moderator will summarise.</p>}
            <AnimatePresence initial={false}>
              {turns.map((t, i) =>
                t.coachId === "moderator" ? (
                  <motion.div key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pt-2 text-center text-[12px] uppercase tracking-[0.14em] text-faint">Moderator · {t.text}</motion.div>
                ) : (
                  <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
                    <Avatar id={t.coachId} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] text-muted">
                        <span className="font-medium text-text">{COACHES[t.coachId].name}</span>
                        {t.kind !== "opening" && t.targetCoachId && <span> {t.kind === "concession" ? "concedes to" : "→"} {COACHES[t.targetCoachId].name.split(" ")[0]}</span>}
                      </div>
                      {t.text.split("\n").map((line, j) => (
                        <p key={j} className={clsx("mt-0.5", j === 0 && t.kind === "opening" ? "text-[16px] font-semibold tracking-tight" : "text-[14px] text-text/85")}>{line}</p>
                      ))}
                    </div>
                  </motion.div>
                ),
              )}
            </AnimatePresence>
            {running && <div className="text-[12px] text-faint">{turns.length ? "…" : "The coaches are forming their positions…"}</div>}
            <div ref={endRef} />
          </div>
        </Glass>
      </div>

      {summary && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-6 grid gap-6 lg:grid-cols-3">
          <Glass className="p-5">
            <div className="label mb-3">Where everyone agrees</div>
            <ul className="space-y-2 text-sm">{summary.agreements.map((a) => <li key={a} className="flex gap-2"><span className="text-good">●</span>{a}</li>)}</ul>
          </Glass>
          <Glass className="p-5">
            <div className="label mb-3">Where opinions differ</div>
            {summary.disagreements.map((d) => (
              <div key={d.issue} className="mb-3">
                <div className="mb-2 text-sm font-medium">{d.issue}</div>
                <ul className="space-y-1.5">
                  {d.positions.filter((p) => COACHES[p.coachId]).map((p) => (
                    <li key={p.coachId} className="flex gap-2 text-[13px]"><span className="w-16 shrink-0" style={{ color: COACHES[p.coachId].color }}>{COACHES[p.coachId].name.split(" ")[0]}</span><span className="text-text/85">{p.stance}</span></li>
                  ))}
                </ul>
              </div>
            ))}
          </Glass>
          <Glass className="p-5">
            <div className="label mb-3">The moderator recommends</div>
            <p className="text-[15px] leading-relaxed">{summary.recommendation}</p>
          </Glass>
        </motion.div>
      )}
    </main>
  );
}

export default function DebatePage() {
  return (
    <Suspense fallback={<main className="p-10 text-muted">Loading…</main>}>
      <DebateRoom />
    </Suspense>
  );
}
