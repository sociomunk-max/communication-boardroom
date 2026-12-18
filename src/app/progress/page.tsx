"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { COACHES } from "@/lib/coaches";
import { MODES } from "@/lib/modes";
import { deriveInsights, memory, memoryBrief } from "@/lib/memory";
import { useSessions } from "@/lib/hooks/useMemory";
import type { CoachId } from "@/lib/types";
import { LineChart } from "@/components/charts/LineChart";
import { Button, Glass } from "@/components/ui/primitives";

const day = (t: number) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <Glass className="px-5 py-4">
      <div className="label">{label}</div>
      <div className="tabular mt-1 text-3xl font-semibold tracking-tight">{value}</div>
      {sub && <div className="text-[11px] text-faint">{sub}</div>}
    </Glass>
  );
}

function Trend({ title, points, yMin = 0, yMax = 100, unit = "", note }: { title: string; points: { t: number; v: number }[]; yMin?: number; yMax?: number; unit?: string; note?: string }) {
  const last = points[points.length - 1]?.v;
  const first = points[0]?.v;
  return (
    <Glass className="p-4">
      <div className="flex items-baseline justify-between">
        <div className="text-sm font-medium">{title}</div>
        {last !== undefined && (
          <div className="tabular text-sm">
            {Math.round(last * 10) / 10}{unit}
            {points.length > 1 && <span className="ml-2 text-[11px] text-faint">from {Math.round(first * 10) / 10}{unit}</span>}
          </div>
        )}
      </div>
      {note && <div className="text-[11px] text-faint">{note}</div>}
      <div className="mt-2">
        <LineChart points={points} yMin={yMin} yMax={yMax} formatX={day} formatY={(v) => `${Math.round(v)}`} label={`${title} by session`} height={140} />
      </div>
    </Glass>
  );
}

export default function Progress() {
  const { sessions, refresh } = useSessions();
  const ins = useMemo(() => (sessions ? deriveInsights(sessions) : null), [sessions]);
  const [confirm, setConfirm] = useState(false);

  if (!sessions || !ins) return <main className="p-10 text-muted">Loading…</main>;
  if (!ins.sessionCount)
    return (
      <main className="mx-auto max-w-xl px-6 py-24 text-center">
        <div className="label">Long-term memory</div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">The board hasn&apos;t met you yet.</h1>
        <p className="mt-3 text-muted">Every session you run is remembered: your habits, your best techniques, your confidence over months. Coaching gets more personal each time.</p>
        <Link href="/boardroom"><Button className="mt-8">Run your first session</Button></Link>
      </main>
    );

  const tr = ins.trends;
  const motion = tr.filter((t) => t.motion !== null).map((t) => ({ t: t.t, v: (t.motion ?? 0) * 100 }));

  return (
    <main className="mx-auto max-w-7xl px-6 pb-24 pt-8">
      <div className="label">Long-term memory</div>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Your communication, over time.</h1>
      <p className="mt-2 max-w-3xl text-sm text-muted">{memoryBrief(ins)}</p>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Sessions" value={ins.sessionCount} sub={`${ins.totalMinutes} minutes practised`} />
        <Stat label="Streak" value={`${ins.streakDays}d`} sub="consecutive practice days" />
        <Stat label="Best score" value={ins.bestOverall} sub="overall, any mode" />
        <Stat label="Latest" value={ins.lastOverall ?? "–"} sub={tr.length > 1 ? `${tr[tr.length - 1].overall - tr[tr.length - 2].overall >= 0 ? "▲" : "▼"} ${Math.abs(tr[tr.length - 1].overall - tr[tr.length - 2].overall)} vs previous` : "first session"} />
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Trend title="Overall score" points={tr.map((t) => ({ t: t.t, v: t.overall }))} />
        <Trend title="Confidence" points={tr.map((t) => ({ t: t.t, v: t.confidence }))} />
        <Trend title="Speaking speed" unit=" wpm" yMin={60} yMax={240} points={tr.map((t) => ({ t: t.t, v: t.wpm }))} note="Most modes want 125–170 wpm" />
        <Trend title="Filler words" unit="" yMax={Math.max(10, ...tr.map((t) => t.fillerRate)) } points={tr.map((t) => ({ t: t.t, v: t.fillerRate }))} note="Per 100 words · lower is better" />
        <Trend title="Vocal energy" points={tr.map((t) => ({ t: t.t, v: t.energy }))} />
        {motion.length ? (
          <Trend title="Body movement" points={motion} note="Camera sessions · lower = calmer presence" />
        ) : (
          <Glass className="flex flex-col justify-center p-5 text-sm text-muted">
            <div className="text-sm font-medium text-text">Body language</div>
            <p className="mt-1">Turn on <em>Camera presence</em> during setup and the board will track fidgeting and stillness across sessions.</p>
          </Glass>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Glass className="p-5">
          <div className="label mb-3">Most common mistakes</div>
          <ul className="space-y-2.5">
            {ins.commonMistakes.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full" style={{ background: COACHES[m.coachId as CoachId].color }} />{m.label}</span>
                <span className="tabular text-[12px] text-faint">{m.sessions} of {ins.sessionCount} sessions</span>
              </li>
            ))}
            {!ins.commonMistakes.length && <li className="text-sm text-faint">None recorded yet.</li>}
          </ul>
          <p className="mt-4 text-[11px] text-faint">The board raises these sooner and more often in your next sessions.</p>
        </Glass>
        <Glass className="p-5">
          <div className="label mb-3">Most improved</div>
          {ins.mostImproved.length ? (
            <ul className="space-y-2.5">
              {ins.mostImproved.map((m) => (
                <li key={m.key} className="flex items-center justify-between text-sm">
                  <span>{m.label}</span>
                  <span className={m.delta >= 0 ? "tabular text-good" : "tabular text-bad"}>{m.delta >= 0 ? "▲" : "▼"} {Math.abs(m.delta)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-faint">Complete two sessions to see what&apos;s improving.</p>
          )}
          <div className="label mb-3 mt-6">Needs work</div>
          <ul className="space-y-2">{ins.needsWork.map((n) => <li key={n.key} className="flex justify-between text-sm"><span>{n.label}</span><span className="tabular text-faint">{n.value}</span></li>)}</ul>
        </Glass>
        <Glass className="p-5">
          <div className="label mb-3">Favourite techniques</div>
          <ul className="space-y-2.5">
            {ins.techniques.slice(0, 7).map((t) => (
              <li key={t.name} className="text-sm">
                <div className="flex justify-between"><span>{t.name}</span><span className="tabular text-faint">{t.count}×</span></div>
                <div className="mt-1 h-[5px] rounded-full bg-white/[0.06]"><div className="h-full rounded-full bg-accent" style={{ width: `${(t.count / ins.techniques[0].count) * 100}%` }} /></div>
              </li>
            ))}
            {!ins.techniques.length && <li className="text-sm text-faint">Tell a story, ask a question, use a number.</li>}
          </ul>
        </Glass>
      </div>

      <Glass className="mt-6 p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="label">Session history</div>
          {confirm ? (
            <span className="flex items-center gap-2 text-xs">
              Delete all sessions from this browser?
              <button className="text-bad" onClick={() => { memory.clear(); refresh(); setConfirm(false); }}>Delete</button>
              <button className="text-muted" onClick={() => setConfirm(false)}>Cancel</button>
            </span>
          ) : (
            <button className="text-xs text-faint hover:text-bad" onClick={() => setConfirm(true)}>Clear memory</button>
          )}
        </div>
        <div className="divide-y divide-white/[0.06]">
          {sessions.slice().reverse().map((s) => (
            <Link key={s.id} href={`/replay/${s.id}`} className="flex items-center justify-between gap-4 py-2.5 text-sm transition hover:text-text">
              <span className="flex items-center gap-3"><span className="text-accent">{MODES[s.mode].icon}</span>{MODES[s.mode].label}</span>
              <span className="text-faint">{new Date(s.createdAt).toLocaleString()} · {Math.round(s.durationSec / 60 * 10) / 10} min</span>
              <span className="tabular w-10 text-right font-semibold">{s.overall}</span>
            </Link>
          ))}
        </div>
      </Glass>
    </main>
  );
}
