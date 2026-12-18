import { initialAudience, stepAudience } from "../audience";
import { analyseChunk, judgeOpening, timestampWords, vocabularyRichness, countPhrases } from "../analysis/language";
import { energyScore, pitchVariety, hzToSemitone } from "../analysis/voice";
import { MODES } from "../modes";
import type {
  AudienceId, AudienceState, AudioFrame, CoachId, EarpieceCall, Intensity, Interruption,
  LiveSnapshot, ModeId, SessionRecord, SignalKey, TimelineEvent, Word,
} from "../types";
import { Moderator } from "./moderator";
import { fill, type RuleContext } from "./rules";
import { computeMetrics, localDebrief, strengthsAndFixes } from "./scoring";

export interface EngineOptions {
  mode: ModeId;
  coaches: CoachId[];
  audience: AudienceId[];
  intensity: Intensity;
  habits?: Record<string, number>;
  sessionCount?: number;
  title?: string;
}

export interface TickResult {
  snapshot: LiveSnapshot;
  audience: AudienceState[];
  attentionAvg: number;
  interruption: Interruption | null;
  calls: EarpieceCall[];
}

const TRANSITIONS = ["which brings me to", "here's the thing", "that's why", "but here's", "so what does this mean", "the second thing", "the third thing", "first", "finally", "now imagine", "let me show you"];
let uid = 0;
const id = (p: string) => `${p}_${Date.now().toString(36)}_${(uid++).toString(36)}`;

/**
 * SessionEngine turns raw speech, voice and camera features into everything
 * the Boardroom shows: live metrics, coach interruptions, earpiece calls,
 * audience attention, a timeline, and finally a scored SessionRecord.
 *
 * It is framework-agnostic and deterministic given its inputs, so it runs in
 * the browser for zero-latency coaching and in Node for tests and replays.
 */
export class SessionEngine {
  readonly opts: EngineOptions;
  private words: Word[] = [];
  private sentenceLens: number[] = [];
  private currentSentenceLen = 0;
  private counts = { filler: 0, hedge: 0, question: 0, story: 0, data: 0, purpose: 0, jargon: 0, you: 0, i: 0, we: 0, cta: 0, overshare: 0, example: 0, longSentence: 0, rambling: 0 };
  private fresh: Partial<Record<SignalKey, number>> = {};
  private recentEvents: { t: number; k: SignalKey; n: number }[] = [];
  private frames: AudioFrame[] = [];
  private voicedPitches: { t: number; hz: number }[] = [];
  private baselinePitch: number | null = null;
  private noiseFloor = 0.01;
  private energyEma = 0.3;
  private silenceStart: number | null = null;
  private lastSpeechT = 0;
  private hasSpoken = false;
  private chunkStart: number | null = null;
  private interimWords = 0;
  private pauseCount = 0;
  private longSilenceCount = 0;
  private motion: number | null = null;
  private motionSamples: number[] = [];
  private openingWeak: boolean | null = null;
  private openingReason = "";
  private audience: AudienceState[];
  private moderator: Moderator;
  private lastTickT = 0;
  private attentionSeries: { t: number; avg: number }[] = [];
  private timeline: TimelineEvent[] = [];
  private interruptions: Interruption[] = [];
  private lastAttentionMark = -99;
  private milestones = new Set<string>();
  private lastGenericCall = new Map<string, number>();
  private pendingCalls: EarpieceCall[] = [];
  private lastAnyCall = -99999;
  private t = 0;

  constructor(opts: EngineOptions) {
    this.opts = opts;
    this.audience = initialAudience(opts.audience);
    const ctx: RuleContext = { idealWpm: MODES[opts.mode].idealWpm, habits: opts.habits ?? {}, sessionCount: opts.sessionCount ?? 0 };
    this.moderator = new Moderator(opts.coaches, opts.intensity, MODES[opts.mode].coachWeight, ctx);
  }

  setIntensity(i: Intensity) {
    this.moderator.setIntensity(i);
  }

  /** A finalised chunk of transcript ending at `tMs`. */
  ingestSpeech(text: string, tMs: number) {
    const clean = text.trim();
    if (!clean) return;
    // Spread the chunk's words across the time the voice was actually active.
    const n = clean.split(/\s+/).length;
    const start = this.chunkStart !== null && tMs - this.chunkStart > 300 ? this.chunkStart : null;
    const ws = start !== null ? timestampWords(clean, tMs, Math.min(320, Math.max(60, (n / ((tMs - start) / 60000))))) : timestampWords(clean, tMs, 150);
    this.chunkStart = null;
    this.interimWords = 0;
    this.words.push(...ws);
    this.lastSpeechT = tMs;
    this.hasSpoken = true;

    const a = analyseChunk(clean);
    for (const [k, v] of Object.entries(a.signals) as [SignalKey, number][]) this.fresh[k] = (this.fresh[k] || 0) + v;
    const c = this.counts;
    c.filler += a.fillers; c.hedge += a.hedges;
    c.question += a.signals.question || 0; c.story += a.signals.story || 0; c.data += a.signals.data || 0;
    c.purpose += a.signals.purpose || 0; c.jargon += a.signals.jargon || 0; c.cta += a.signals.callToAction || 0;
    c.overshare += a.signals.overshare || 0; c.example += a.signals.concreteExample || 0;
    c.longSentence += a.signals.longSentence || 0; c.rambling += a.signals.rambling || 0;
    c.you += a.you; c.i += a.i; c.we += a.we;
    this.sentenceLens.push(a.sentenceLen);
    this.currentSentenceLen = a.sentenceLen;

    if (this.openingWeak === null && this.words.length >= 12) {
      const j = judgeOpening(this.words.slice(0, 25).map((w) => w.text));
      this.openingWeak = j.weak;
      this.openingReason = j.reason;
      // The Presentation Coach owns this moment when seated; otherwise log it directly.
      if (!this.opts.coaches.includes("presenter")) this.timeline.push({ t: tMs, kind: j.weak ? "fix" : "praise", label: j.weak ? "Weak opening" : "Strong opening", detail: j.reason });
    }

    const firsts: [SignalKey, string][] = [["story", "First story"], ["question", "First audience question"], ["data", "First hard number"], ["purpose", "Purpose stated"], ["callToAction", "Made the ask"]];
    for (const [k, label] of firsts) {
      if (a.signals[k] && !this.milestones.has(k)) {
        this.milestones.add(k);
        this.timeline.push({ t: tMs, kind: "milestone", label, detail: a.matches.find((m) => m.key === k)?.phrase });
      }
    }
    if (countPhrases(clean, TRANSITIONS) > 0) this.call(tMs, "Excellent transition", "praise", "transition", 25);
  }

  /** Words recognised but not yet finalised (counted for live pace only). */
  ingestInterim(text: string) {
    this.interimWords = text.trim() ? text.trim().split(/\s+/).length : 0;
  }

  /** ~20 Hz voice frames from the microphone analyser. */
  ingestAudio(f: AudioFrame) {
    this.frames.push(f);
    if (this.frames.length > 400) this.frames.shift();
    if (!f.speaking) {
      // Track ambient noise to calibrate energy.
      this.noiseFloor = this.noiseFloor * 0.98 + Math.max(0.002, f.rms) * 0.02;
      if (this.silenceStart === null) this.silenceStart = f.t;
    } else {
      if (this.silenceStart !== null && this.hasSpoken) {
        const len = f.t - this.silenceStart;
        if (len >= 600 && len <= 2500) {
          this.pauseCount++;
          this.fresh.pause = (this.fresh.pause || 0) + 1;
        } else if (len > 4000) this.longSilenceCount++;
      }
      this.silenceStart = null;
      if (this.chunkStart === null) this.chunkStart = f.t;
      this.hasSpoken = true;
      this.lastSpeechT = f.t;
      this.energyEma = this.energyEma * 0.95 + energyScore(f.rms, this.noiseFloor) * 0.05;
      if (f.pitch) {
        this.voicedPitches.push({ t: f.t, hz: f.pitch });
        if (this.voicedPitches.length > 600) this.voicedPitches.shift();
        if (this.baselinePitch === null && this.voicedPitches.length > 80) {
          const sorted = this.voicedPitches.map((p) => p.hz).sort((a, b) => a - b);
          this.baselinePitch = sorted[Math.floor(sorted.length / 2)];
        }
      }
    }
  }

  ingestMotion(m: number) {
    this.motion = this.motion === null ? m : this.motion * 0.8 + m * 0.2;
    this.motionSamples.push(m);
    if (m > 0.6) this.fresh.fidget = (this.fresh.fidget || 0) + 1;
  }

  private avgWpm() {
    const secs = Math.max(1, this.t / 1000);
    return this.words.length ? (this.words.length / secs) * 60 : 0;
  }

  private call(t: number, text: string, tone: EarpieceCall["tone"], key: string, cooldownSec: number, coachId?: CoachId) {
    const last = this.lastGenericCall.get(key);
    if (last !== undefined && (t - last) / 1000 < cooldownSec) return;
    // The earpiece is a radio, not a feed: at most one generic call every 2.5s.
    if (t - this.lastAnyCall < 2500) return;
    this.lastAnyCall = t;
    this.lastGenericCall.set(key, t);
    this.pendingCalls.push({ id: id("call"), t, text, tone, coachId });
  }

  snapshot(tMs: number): LiveSnapshot {
    const elapsedSec = tMs / 1000;
    const windowMs = 20000;
    const recent = this.words.filter((w) => w.t > tMs - windowMs);
    const firstT = recent[0]?.t ?? this.chunkStart ?? tMs;
    const span = Math.max(4000, Math.min(windowMs, tMs - Math.min(firstT, this.chunkStart ?? firstT))) / 60000;
    const wpm = (recent.length + this.interimWords) / span;
    const recentPitches = this.voicedPitches.filter((p) => p.t > tMs - 15000).map((p) => p.hz);
    const total = this.words.length;
    const silenceMs = this.silenceStart !== null ? tMs - this.silenceStart : 0;
    const sl = this.sentenceLens;
    return {
      t: tMs,
      elapsedSec,
      totalWords: total,
      wpm,
      avgWpm: this.avgWpm(),
      fillerCount: this.counts.filler,
      fillerRate: total ? (this.counts.filler / total) * 100 : 0,
      hedgeCount: this.counts.hedge,
      questionCount: this.counts.question,
      storyCount: this.counts.story,
      dataCount: this.counts.data,
      purposeCount: this.counts.purpose,
      jargonCount: this.counts.jargon,
      youCount: this.counts.you,
      iCount: this.counts.i,
      weCount: this.counts.we,
      ctaCount: this.counts.cta,
      overshareCount: this.counts.overshare,
      exampleCount: this.counts.example,
      avgSentenceLen: sl.length ? sl.reduce((a, b) => a + b, 0) / sl.length : 0,
      currentSentenceLen: this.currentSentenceLen,
      pitchVariety: pitchVariety(recentPitches),
      energy: this.energyEma,
      silenceMs,
      pauseCount: this.pauseCount,
      longSilenceCount: this.longSilenceCount,
      openingWords: this.words.slice(0, 25).map((w) => w.text),
      openingWeak: this.openingWeak,
      motion: this.motion,
      fresh: { ...this.fresh },
      recent: this.recentWindow(tMs),
      recentText: this.words.slice(-40).map((w) => w.text).join(" "),
    };
  }

  private recentWindow(tMs: number) {
    this.recentEvents = this.recentEvents.filter((e) => e.t > tMs - 6000);
    const out: Partial<Record<SignalKey, number>> = {};
    for (const e of this.recentEvents) out[e.k] = (out[e.k] || 0) + e.n;
    for (const [k, n] of Object.entries(this.fresh) as [SignalKey, number][]) out[k] = (out[k] || 0) + n;
    return out;
  }

  /** Advance the room. Call ~4x per second. */
  tick(tMs: number): TickResult {
    this.t = tMs;
    const dt = Math.max(0, (tMs - this.lastTickT) / 1000);
    this.lastTickT = tMs;
    const snap = this.snapshot(tMs);
    const speaking = snap.silenceMs < 600;

    // Derived, state-like signals (rate-limited so they act like events).
    const derived = (k: SignalKey, cond: boolean, every = 8) => {
      if (!cond) return;
      const key = `sig.${k}`;
      const last = this.lastGenericCall.get(key);
      if (last === undefined || (tMs - last) / 1000 >= every) {
        this.lastGenericCall.set(key, tMs);
        snap.fresh[k] = (snap.fresh[k] || 0) + 1;
      }
    };
    const [lo, hi] = MODES[this.opts.mode].idealWpm;
    derived("monotone", snap.pitchVariety < 0.18 && snap.elapsedSec > 15 && speaking);
    derived("lowEnergy", snap.energy < 0.16 && snap.elapsedSec > 10 && speaking);
    derived("highEnergy", snap.energy > 0.55 && snap.pitchVariety > 0.4 && speaking);
    derived("tooFast", snap.wpm > hi + 20 && snap.totalWords > 30);
    derived("tooSlow", snap.wpm < lo - 35 && snap.totalWords > 30 && speaking);

    // Audience.
    const prevAvg = this.audienceAvg();
    this.audience = stepAudience(this.audience, snap, dt, speaking);
    const avg = this.audienceAvg();
    const lastSample = this.attentionSeries[this.attentionSeries.length - 1];
    if (!lastSample || tMs - lastSample.t >= 1000) this.attentionSeries.push({ t: tMs, avg });
    const tenAgo = this.attentionSeries.find((p) => p.t >= tMs - 10000);
    if (tenAgo && snap.elapsedSec - this.lastAttentionMark > 20) {
      if (tenAgo.avg - avg > 9) {
        this.lastAttentionMark = snap.elapsedSec;
        this.timeline.push({ t: tMs, kind: "attention-drop", label: "Audience attention drops", detail: `${Math.round(tenAgo.avg)} → ${Math.round(avg)}` });
        this.call(tMs, "You're losing attention", "fix", "losing", 20);
      } else if (avg - tenAgo.avg > 9 && avg > 65) {
        this.lastAttentionMark = snap.elapsedSec;
        this.timeline.push({ t: tMs, kind: "attention-peak", label: "Audience leans in", detail: `${Math.round(tenAgo.avg)} → ${Math.round(avg)}` });
      }
    }
    void prevAvg;

    // Generic F1-style radio calls that don't belong to a single coach.
    if (snap.wpm > hi + 15 && snap.totalWords > 25) this.call(tMs, "Slow down", "fix", "slow", 18);
    if (snap.currentSentenceLen > 30 && speaking && snap.pauseCount < snap.elapsedSec / 30) this.call(tMs, "Pause", "fix", "pause", 22);
    if (snap.fresh.question) this.call(tMs, "Good — you asked a question", "praise", "askq", 30);
    if (snap.elapsedSec > 40 && snap.questionCount === 0) this.call(tMs, "Ask a question", "info", "askq-hint", 60);
    if (snap.energy < 0.22 && speaking && ["networking", "podcast-guest", "podcast-host", "sales-call"].includes(this.opts.mode)) this.call(tMs, "Smile — warm it up", "info", "smile", 45);
    const recentP = this.voicedPitches.filter((p) => p.t > tMs - 5000).map((p) => p.hz).sort((a, b) => a - b);
    if (this.baselinePitch && recentP.length > 30) {
      const med = recentP[Math.floor(recentP.length / 2)];
      if (hzToSemitone(med) - hzToSemitone(this.baselinePitch) > 3) this.call(tMs, "Lower your pitch", "fix", "pitch", 30);
    }
    if (snap.fresh.pause && snap.elapsedSec > 10) this.call(tMs, "Nice pause", "praise", "nicepause", 40);

    // Coaches propose, the moderator disposes.
    const { interrupt, radio } = this.moderator.evaluate(snap);
    let interruption: Interruption | null = null;
    if (interrupt) {
      const variants = interrupt.lines;
      const lines = variants[(this.interruptions.length + interrupt.id.length) % variants.length].map((l) => fill(l, snap));
      interruption = { id: id("int"), coachId: interrupt.coachId, t: tMs, lines, triggerId: interrupt.id, severity: interrupt.severity, polarity: interrupt.polarity, source: "engine" };
      this.interruptions.push(interruption);
      this.timeline.push({ t: tMs, kind: interrupt.polarity, label: interrupt.label, coachId: interrupt.coachId, detail: lines.join(" ") });
    }
    for (const r of radio) {
      this.pendingCalls.push({ id: id("call"), t: tMs, text: r.radio, tone: r.polarity === "praise" ? "praise" : "fix", coachId: r.coachId });
      this.timeline.push({ t: tMs, kind: r.polarity, label: r.label, coachId: r.coachId, detail: `Earpiece: ${r.radio}` });
    }

    for (const [k, n] of Object.entries(snap.fresh) as [SignalKey, number][]) if (n) this.recentEvents.push({ t: tMs, k, n });
    this.fresh = {};
    const calls = this.pendingCalls;
    this.pendingCalls = [];
    return { snapshot: snap, audience: this.audience, attentionAvg: avg, interruption, calls };
  }

  /** Replace an engine interruption's text with a richer version (e.g. from Claude). */
  rewriteInterruption(interruptionId: string, lines: string[]) {
    const it = this.interruptions.find((i) => i.id === interruptionId);
    if (!it) return;
    it.lines = lines;
    it.source = "claude";
    const ev = this.timeline.find((e) => e.t === it.t && e.coachId === it.coachId);
    if (ev) ev.detail = lines.join(" ");
  }

  private audienceAvg() {
    return this.audience.reduce((a, b) => a + b.attention, 0) / Math.max(1, this.audience.length);
  }

  get transcript() {
    return this.words;
  }

  /** Close the session and produce a scored, persisted-ready record. */
  finish(tMs: number): SessionRecord {
    this.t = tMs;
    const snap = this.snapshot(tMs);
    const series = this.attentionSeries;
    const avgAttention = series.length ? series.reduce((a, b) => a + b.avg, 0) / series.length : 55;
    const richness = vocabularyRichness(this.words);
    const motionAvg = this.motionSamples.length ? this.motionSamples.reduce((a, b) => a + b, 0) / this.motionSamples.length : null;
    const { metrics, overall } = computeMetrics({
      mode: this.opts.mode, durationSec: snap.elapsedSec, totalWords: snap.totalWords, avgWpm: snap.avgWpm,
      fillerCount: snap.fillerCount, hedgeCount: snap.hedgeCount, questionCount: snap.questionCount,
      storyCount: snap.storyCount, dataCount: snap.dataCount, purposeCount: snap.purposeCount,
      jargonCount: snap.jargonCount, ctaCount: snap.ctaCount, exampleCount: snap.exampleCount,
      youCount: snap.youCount, overshareCount: snap.overshareCount, longSentences: this.counts.longSentence,
      ramblingCount: this.counts.rambling, avgSentenceLen: snap.avgSentenceLen, pauseCount: snap.pauseCount,
      longSilenceCount: snap.longSilenceCount, pitchVariety: pitchVariety(this.voicedPitches.map((p) => p.hz)),
      energy: this.energyEma, motion: motionAvg, vocabularyRichness: richness, avgAttention,
    });
    const fired = Object.fromEntries(this.moderator.fired);
    const { strengths, fixes } = strengthsAndFixes(metrics);
    const techniques: Record<string, number> = {};
    const tk = (k: string, n: number) => n > 0 && (techniques[k] = n);
    tk("Personal story", snap.storyCount); tk("Rhetorical question", snap.questionCount); tk("Hard numbers", snap.dataCount);
    tk("Purpose statement", snap.purposeCount); tk("Concrete example", snap.exampleCount); tk("Deliberate pause", snap.pauseCount);
    tk("Call to action", snap.ctaCount);

    return {
      id: id("ses"),
      createdAt: Date.now(),
      mode: this.opts.mode,
      title: this.opts.title || MODES[this.opts.mode].label,
      durationSec: Math.round(snap.elapsedSec),
      transcript: this.words,
      coaches: this.opts.coaches,
      audience: this.opts.audience,
      interruptions: this.interruptions,
      timeline: this.timeline.slice().sort((a, b) => a.t - b.t),
      attentionSeries: series,
      metrics,
      overall,
      stats: {
        avgWpm: Math.round(snap.avgWpm), fillerCount: snap.fillerCount, fillerRate: +snap.fillerRate.toFixed(2),
        hedgeCount: snap.hedgeCount, questionCount: snap.questionCount, storyCount: snap.storyCount,
        dataCount: snap.dataCount, pauseCount: snap.pauseCount, pitchVariety: +pitchVariety(this.voicedPitches.map((p) => p.hz)).toFixed(2),
        energy: +this.energyEma.toFixed(2), motion: motionAvg === null ? null : +motionAvg.toFixed(2),
        vocabularyRichness: +richness.toFixed(2), totalWords: snap.totalWords,
      },
      triggerCounts: fired,
      techniques,
      strengths,
      fixes,
      debrief: localDebrief(this.opts.coaches, fired, metrics),
    };
  }

  get openingVerdict() {
    return { weak: this.openingWeak, reason: this.openingReason };
  }
}
