import { COACHES } from "../coaches";
import { MODES } from "../modes";
import type { CoachId, MetricKey, ModeId, SessionRecord } from "../types";
import { RULES } from "./rules";

export const METRIC_LABEL: Record<MetricKey, string> = {
  confidence: "Confidence",
  clarity: "Clarity",
  persuasion: "Persuasion",
  energy: "Energy",
  storytelling: "Storytelling",
  executivePresence: "Executive Presence",
  vocabulary: "Vocabulary",
  speakingSpeed: "Speaking Speed",
  fillerWords: "Filler Words",
  emotionalImpact: "Emotional Impact",
  trust: "Trust",
  authority: "Authority",
};

export const METRIC_KEYS = Object.keys(METRIC_LABEL) as MetricKey[];

const ADVICE: Record<MetricKey, string> = {
  confidence: "Cut qualifiers (\"I think\", \"maybe\") and replace fillers with a silent breath.",
  clarity: "One idea per sentence. Aim for 12–20 words, then stop.",
  persuasion: "Pair every claim with a number, then make a specific ask.",
  energy: "Let your pitch climb on the important word and project to the back wall.",
  storytelling: "Start in a scene: a person, a place, a moment where something was at stake.",
  executivePresence: "Headline first, then three supporting points, then stop talking.",
  vocabulary: "Swap generic words for precise, concrete ones. Kill the jargon.",
  speakingSpeed: "Find your pace: slower for weight, faster for momentum, never rushed.",
  fillerWords: "Record yourself and pause instead of 'um'. Silence sounds smarter.",
  emotionalImpact: "Name a feeling and show why it matters to them, not just to you.",
  trust: "Give specific, verifiable examples and admit what you don't know.",
  authority: "Lower, slower and certain on your key lines. Fewer words, more weight.",
};

const clamp = (v: number) => Math.round(Math.max(3, Math.min(99, v)));

export interface ScoreInput {
  mode: ModeId;
  durationSec: number;
  totalWords: number;
  avgWpm: number;
  fillerCount: number;
  hedgeCount: number;
  questionCount: number;
  storyCount: number;
  dataCount: number;
  purposeCount: number;
  jargonCount: number;
  ctaCount: number;
  exampleCount: number;
  youCount: number;
  overshareCount: number;
  longSentences: number;
  ramblingCount: number;
  avgSentenceLen: number;
  pauseCount: number;
  longSilenceCount: number;
  pitchVariety: number;
  energy: number;
  motion: number | null;
  vocabularyRichness: number;
  avgAttention: number;
}

export function computeMetrics(x: ScoreInput): { metrics: Record<MetricKey, number>; overall: number } {
  const min = Math.max(0.5, x.durationSec / 60);
  const per = (n: number) => n / min; // per-minute rate
  const fillerRate = x.totalWords ? (x.fillerCount / x.totalWords) * 100 : 0;
  const [lo, hi] = MODES[x.mode].idealWpm;
  const speedOff = x.avgWpm < lo ? lo - x.avgWpm : x.avgWpm > hi ? x.avgWpm - hi : 0;
  const sentencePenalty = x.avgSentenceLen > 22 ? (x.avgSentenceLen - 22) * 2.2 : x.avgSentenceLen < 6 ? 10 : 0;
  const motionPenalty = x.motion === null ? 0 : x.motion > 0.5 ? (x.motion - 0.5) * 40 : 0;

  const speakingSpeed = clamp(x.totalWords < 10 ? 50 : 98 - speedOff * 1.6);
  const fillerWords = clamp(98 - fillerRate * 11);
  const vocabulary = clamp(((x.vocabularyRichness - 0.45) / 0.4) * 100 - per(x.jargonCount) * 6);
  const energy = clamp(20 + x.energy * 50 + x.pitchVariety * 35);
  const clarity = clamp(88 - sentencePenalty - per(x.jargonCount) * 7 - per(x.ramblingCount) * 10 - per(x.longSentences) * 6 - fillerRate * 2 + Math.min(per(x.exampleCount), 2) * 4);
  const storytelling = clamp(22 + Math.min(per(x.storyCount), 3) * 22 + Math.min(per(x.purposeCount), 2) * 9 + Math.min(per(x.exampleCount), 2) * 7);
  const persuasion = clamp(30 + Math.min(per(x.dataCount), 3) * 9 + Math.min(x.ctaCount, 2) * 12 + Math.min(per(x.questionCount), 2) * 6 + Math.min(per(x.purposeCount), 2) * 6 + Math.min(per(x.youCount), 6) * 1.5 - per(x.hedgeCount) * 6);
  const confidence = clamp(78 - per(x.hedgeCount) * 7 - fillerRate * 4 + Math.min(per(x.pauseCount), 3) * 3 + x.energy * 16 - per(x.longSilenceCount) * 6 - motionPenalty);
  const emotionalImpact = clamp(25 + Math.min(per(x.storyCount), 3) * 12 + Math.min(per(x.purposeCount), 2) * 12 + x.pitchVariety * 30 + (x.avgAttention - 50) * 0.4);
  const trust = clamp(58 + Math.min(per(x.exampleCount), 2) * 8 + Math.min(per(x.dataCount), 3) * 5 - per(x.hedgeCount) * 3 - per(x.jargonCount) * 6 - x.overshareCount * 2 + Math.min(per(x.youCount), 6) * 1.2);
  const authority = clamp(62 - per(x.hedgeCount) * 8 - fillerRate * 4 + Math.min(per(x.dataCount), 3) * 5 + x.energy * 10 + Math.min(per(x.pauseCount), 3) * 3 - x.overshareCount * 4 - motionPenalty);
  const executivePresence = clamp((authority + confidence + clarity) / 3 + (x.ctaCount > 0 ? 4 : -2));

  const metrics: Record<MetricKey, number> = {
    confidence, clarity, persuasion, energy, storytelling, executivePresence,
    vocabulary, speakingSpeed, fillerWords, emotionalImpact, trust, authority,
  };
  const focus = new Set(MODES[x.mode].focus);
  let sum = 0;
  let w = 0;
  for (const k of METRIC_KEYS) {
    const wk = focus.has(k) ? 2 : 1;
    sum += metrics[k] * wk;
    w += wk;
  }
  const overall = clamp(sum / w * 0.85 + x.avgAttention * 0.15);
  return { metrics, overall };
}

export function strengthsAndFixes(metrics: Record<MetricKey, number>) {
  const sorted = METRIC_KEYS.slice().sort((a, b) => metrics[b] - metrics[a]);
  return {
    strengths: sorted.slice(0, 3).map((k) => `${METRIC_LABEL[k]} (${metrics[k]})`),
    fixes: sorted.slice(-3).reverse().map((k) => `${METRIC_LABEL[k]}: ${ADVICE[k]}`),
  };
}

/** One debrief note per seated coach, in that coach's voice. */
export function localDebrief(coaches: CoachId[], fired: Record<string, number>, m: Record<MetricKey, number>): SessionRecord["debrief"] {
  const top = (id: CoachId, polarity: "fix" | "praise") =>
    RULES.filter((r) => r.coachId === id && r.polarity === polarity && fired[r.id])
      .sort((a, b) => (fired[b.id] ?? 0) - (fired[a.id] ?? 0))[0];

  const voice: Record<CoachId, (fix?: string, praise?: string) => string> = {
    storyteller: (f, p) => `${p ? `I felt it when you hit "${p}". ` : ""}${f ? `But ${f.toLowerCase()} cost you the room. ` : ""}Storytelling ${m.storytelling}. Next time, open inside a moment and make me wait for the point.`,
    presenter: (f, p) => `Verdict: ${f ? f.toLowerCase() : "solid structure"}. ${p ? `${p} worked. ` : ""}Clarity ${m.clarity}, pace ${m.speakingSpeed}. Tighten the open, signpost three points, call back at the close.`,
    negotiator: (f, p) => `${f ? `${f}.` : "You held your position."} ${p ? `${p}: good.` : ""} Authority ${m.authority}. Say less. Ask more. Let silence work.`,
    leader: (f, p) => `${p ? `${p} — that's what people will remember.` : "I heard what, not why."} ${f ? `Watch for: ${f.toLowerCase()}.` : ""} Presence ${m.executivePresence}. Tell us what we believe and what we do next.`,
    charisma: (f, p) => `${p ? `${p}, lovely! ` : ""}${f ? `${f} though: ` : ""}energy ${m.energy}. Play with pitch, land your last words, and enjoy the pauses.`,
    interview: (f, p) => `${f ? `${f}.` : "Good evidence overall."} ${p ? `${p} stood out.` : ""} Trust ${m.trust}. Answer first, then a STAR story with a number in it.`,
    executive: (f, p) => `Bottom line: ${f ? f.toLowerCase() : "clean delivery"}. ${p ? `${p}.` : ""} Executive presence ${m.executivePresence}. Headline, three points, ask. Done.`,
    sales: (f, p) => `${f ? `${f}, that kills deals.` : "You kept it about them."} ${p ? `${p}, nice.` : ""} Persuasion ${m.persuasion}. Find the pain, price it, ask for the next step.`,
  };
  return coaches.map((id) => ({ coachId: id, note: voice[id](top(id, "fix")?.label, top(id, "praise")?.label).replace(/\s+/g, " ").trim() }));
}

export function coachName(id: CoachId) {
  return COACHES[id].name;
}
