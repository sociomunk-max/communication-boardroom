import { METRIC_KEYS, METRIC_LABEL } from "./engine/scoring";
import { RULES } from "./engine/rules";
import type { MetricKey, SessionRecord } from "./types";

/**
 * Long-term memory. Every session is persisted; insights are derived from
 * the whole history and fed back into the live engine (habits boost the
 * priority of a user's recurring mistakes) and into the coaches' prompts.
 *
 * The MemoryStore interface is what production swaps for the Postgres-backed
 * API (see docs/ARCHITECTURE.md); the browser build uses localStorage so the
 * app works with zero backend.
 */
export interface MemoryStore {
  list(): SessionRecord[];
  get(id: string): SessionRecord | undefined;
  save(rec: SessionRecord): void;
  remove(id: string): void;
  clear(): void;
}

const KEY = "boardroom.v1.sessions";

export class LocalMemoryStore implements MemoryStore {
  private read(): SessionRecord[] {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(window.localStorage.getItem(KEY) || "[]");
    } catch {
      return [];
    }
  }
  private write(all: SessionRecord[]) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
      // Quota exceeded: drop transcripts of the oldest sessions and retry once.
      const slim = all.map((s, i) => (i < all.length - 10 ? { ...s, transcript: [] } : s));
      window.localStorage.setItem(KEY, JSON.stringify(slim));
    }
  }
  list() {
    return this.read().sort((a, b) => a.createdAt - b.createdAt);
  }
  get(id: string) {
    return this.read().find((s) => s.id === id);
  }
  save(rec: SessionRecord) {
    const all = this.read().filter((s) => s.id !== rec.id);
    all.push(rec);
    this.write(all);
  }
  remove(id: string) {
    this.write(this.read().filter((s) => s.id !== id));
  }
  clear() {
    this.write([]);
  }
}

export const memory: MemoryStore = new LocalMemoryStore();

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export interface Insights {
  sessionCount: number;
  totalMinutes: number;
  streakDays: number;
  commonMistakes: { id: string; label: string; coachId: string; count: number; sessions: number }[];
  mostImproved: { key: MetricKey; label: string; delta: number }[];
  needsWork: { key: MetricKey; label: string; value: number }[];
  techniques: { name: string; count: number }[];
  trends: {
    t: number;
    overall: number;
    confidence: number;
    wpm: number;
    fillerRate: number;
    motion: number | null;
    energy: number;
  }[];
  habits: Record<string, number>;
  bestOverall: number;
  lastOverall: number | null;
}

export function deriveInsights(sessions: SessionRecord[]): Insights {
  const s = sessions.slice().sort((a, b) => a.createdAt - b.createdAt);
  const fixRules = new Map(RULES.filter((r) => r.polarity === "fix").map((r) => [r.id, r]));

  const mistakeAgg = new Map<string, { count: number; sessions: number }>();
  const habits: Record<string, number> = {};
  for (const rec of s) {
    for (const [rid, n] of Object.entries(rec.triggerCounts)) {
      if (!fixRules.has(rid)) continue;
      const m = mistakeAgg.get(rid) ?? { count: 0, sessions: 0 };
      m.count += n;
      m.sessions += 1;
      mistakeAgg.set(rid, m);
    }
  }
  // Habits weight recent sessions: a mistake in the last 5 sessions counts.
  for (const rec of s.slice(-5)) for (const rid of Object.keys(rec.triggerCounts)) if (fixRules.has(rid)) habits[rid] = (habits[rid] ?? 0) + 1;

  const commonMistakes = [...mistakeAgg.entries()]
    .map(([rid, v]) => ({ id: rid, label: fixRules.get(rid)!.label, coachId: fixRules.get(rid)!.coachId, ...v }))
    .sort((a, b) => b.sessions - a.sessions || b.count - a.count)
    .slice(0, 6);

  const k = Math.min(3, Math.floor(s.length / 2));
  const mostImproved =
    k >= 1
      ? METRIC_KEYS.map((key) => ({
          key,
          label: METRIC_LABEL[key],
          delta: Math.round(avg(s.slice(-k).map((r) => r.metrics[key])) - avg(s.slice(0, k).map((r) => r.metrics[key]))),
        }))
          .sort((a, b) => b.delta - a.delta)
          .slice(0, 4)
      : [];

  const recent = s.slice(-5);
  const needsWork = recent.length
    ? METRIC_KEYS.map((key) => ({ key, label: METRIC_LABEL[key], value: Math.round(avg(recent.map((r) => r.metrics[key]))) }))
        .sort((a, b) => a.value - b.value)
        .slice(0, 3)
    : [];

  const tech = new Map<string, number>();
  for (const rec of s) for (const [name, n] of Object.entries(rec.techniques)) tech.set(name, (tech.get(name) ?? 0) + n);

  const days = [...new Set(s.map((r) => new Date(r.createdAt).toDateString()))].map((d) => new Date(d).getTime()).sort((a, b) => b - a);
  const DAY = 86400000;
  const today = new Date(new Date().toDateString()).getTime();
  let cursor = days[0] === today ? today : days[0] === today - DAY ? today - DAY : -1;
  let streak = 0;
  for (const d of days) {
    if (d !== cursor) break;
    streak++;
    cursor -= DAY;
  }

  return {
    sessionCount: s.length,
    totalMinutes: Math.round(s.reduce((a, r) => a + r.durationSec, 0) / 60),
    streakDays: streak,
    commonMistakes,
    mostImproved,
    needsWork,
    techniques: [...tech.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    trends: s.map((r) => ({
      t: r.createdAt,
      overall: r.overall,
      confidence: r.metrics.confidence,
      wpm: r.stats.avgWpm,
      fillerRate: r.stats.fillerRate,
      motion: r.stats.motion,
      energy: r.metrics.energy,
    })),
    habits,
    bestOverall: s.length ? Math.max(...s.map((r) => r.overall)) : 0,
    lastOverall: s.length ? s[s.length - 1].overall : null,
  };
}

/** A short memory brief the coaches (and Claude) use to personalise feedback. */
export function memoryBrief(ins: Insights): string {
  if (!ins.sessionCount) return "First session. No history yet.";
  const parts = [`${ins.sessionCount} past session${ins.sessionCount === 1 ? "" : "s"}.`];
  if (ins.commonMistakes.length) parts.push(`Recurring issues: ${ins.commonMistakes.slice(0, 3).map((m) => `${m.label} (${m.sessions} sessions)`).join(", ")}.`);
  if (ins.mostImproved[0]?.delta > 0) parts.push(`Most improved: ${ins.mostImproved[0].label} (+${ins.mostImproved[0].delta}).`);
  if (ins.needsWork.length) parts.push(`Weakest recently: ${ins.needsWork.map((n) => `${n.label} ${n.value}`).join(", ")}.`);
  if (ins.techniques[0]) parts.push(`Favourite technique: ${ins.techniques[0].name}.`);
  return parts.join(" ");
}
