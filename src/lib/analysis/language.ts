import type { SignalKey, Word } from "../types";
import { CTA, EXAMPLE, FILLERS, HEDGES, JARGON, NUMBER_WORDS, OVERSHARE, PURPOSE, QUESTION_STARTS, STOP_WORDS, STORY, WEAK_OPENINGS, YOU } from "./lexicon";

export const normalise = (s: string) =>
  ` ${s.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9%' ]+/g, " ").replace(/\s+/g, " ").trim()} `;

export function countPhrases(text: string, phrases: string[]): number {
  const t = normalise(text);
  let n = 0;
  for (const p of phrases) {
    const needle = ` ${p} `;
    let i = t.indexOf(needle);
    while (i !== -1) {
      n++;
      i = t.indexOf(needle, i + needle.length - 1);
    }
  }
  return n;
}

export function countNumbers(text: string): number {
  const digits = (text.match(/\b\d[\d,.]*\b%?/g) || []).length;
  return digits + countPhrases(text, NUMBER_WORDS.filter((w) => w !== "x" && w !== "times"));
}

function startsWithAny(text: string, phrases: string[]): string | null {
  const t = normalise(text).trim();
  for (const p of phrases) if (t === p || t.startsWith(p + " ")) return p;
  return null;
}

export interface ChunkSignals {
  words: number;
  signals: Partial<Record<SignalKey, number>>;
  isQuestion: boolean;
  sentenceLen: number;
  you: number;
  i: number;
  we: number;
  fillers: number;
  hedges: number;
  matches: { key: SignalKey; phrase: string }[];
}

/**
 * Analyse one finalised chunk of speech (roughly one sentence or phrase from
 * the recogniser) and return the signals it fires.
 */
export function analyseChunk(text: string): ChunkSignals {
  const words = normalise(text).trim().split(" ").filter(Boolean);
  const s: Partial<Record<SignalKey, number>> = {};
  const matches: { key: SignalKey; phrase: string }[] = [];
  const bump = (k: SignalKey, n: number, phrase?: string) => {
    if (n > 0) {
      s[k] = (s[k] || 0) + n;
      if (phrase) matches.push({ key: k, phrase });
    }
  };
  const first = (list: string[]) => list.find((p) => countPhrases(text, [p]) > 0);

  const fillers = countPhrases(text, FILLERS);
  const hedges = countPhrases(text, HEDGES);
  bump("filler", fillers, first(FILLERS));
  bump("hedge", hedges, first(HEDGES));
  bump("story", Math.min(countPhrases(text, STORY), 2), first(STORY));
  bump("purpose", countPhrases(text, PURPOSE), first(PURPOSE));
  bump("jargon", countPhrases(text, JARGON), first(JARGON));
  bump("callToAction", countPhrases(text, CTA), first(CTA));
  bump("overshare", countPhrases(text, OVERSHARE), first(OVERSHARE));
  bump("concreteExample", countPhrases(text, EXAMPLE.filter((e) => e.includes(" "))), first(EXAMPLE));
  const nums = countNumbers(text);
  bump("data", Math.min(nums, 2), nums ? "numbers" : undefined);

  const you = words.filter((w) => YOU.includes(w)).length;
  const i = words.filter((w) => w === "i" || w === "i'm" || w === "im" || w === "me" || w === "my").length;
  const we = words.filter((w) => w === "we" || w === "we're" || w === "our" || w === "us").length;
  if (you >= 2 && you > i) bump("youFocus", 1);

  const qStart = startsWithAny(text, QUESTION_STARTS);
  const isQuestion = /\?\s*$/.test(text.trim()) || !!qStart || countPhrases(text, ["have you ever", "what if", "how many of you", "raise your hand"]) > 0;
  if (isQuestion) bump("question", 1, qStart || "question");

  const ands = words.filter((w) => w === "and" || w === "so").length;
  if (words.length > 38) bump("longSentence", 1);
  if (ands >= 5 && words.length > 30) bump("rambling", 1);

  return { words: words.length, signals: s, isQuestion, sentenceLen: words.length, you, i, we, fillers, hedges, matches };
}

/** Classify the opening of a talk from its first ~25 words. */
export function judgeOpening(firstWords: string[]): { weak: boolean; reason: string } {
  const text = firstWords.join(" ");
  const weakStart = startsWithAny(text, WEAK_OPENINGS);
  const strong =
    countPhrases(text, STORY) + countPhrases(text, PURPOSE) + countNumbers(text) + (startsWithAny(text, QUESTION_STARTS) ? 1 : 0);
  if (weakStart && strong === 0) return { weak: true, reason: `opened with "${weakStart}"` };
  if (strong === 0) return { weak: true, reason: "no hook: no question, story, number or stakes" };
  return { weak: false, reason: "opened with a hook" };
}

/** Moving-average type–token ratio over a 50-word window (0..1). */
export function vocabularyRichness(words: Word[]): number {
  const toks = words.map((w) => w.text.toLowerCase().replace(/[^a-z']/g, "")).filter((w) => w && !STOP_WORDS.has(w));
  if (toks.length < 8) return 0.6;
  const W = Math.min(50, toks.length);
  let sum = 0;
  let n = 0;
  for (let i = 0; i + W <= toks.length; i += 5) {
    sum += new Set(toks.slice(i, i + W)).size / W;
    n++;
  }
  return n ? sum / n : 0.6;
}

/** Split a recogniser result into timestamped words spread across its duration. */
export function timestampWords(text: string, tEnd: number, wpmGuess = 150): Word[] {
  const parts = text.trim().split(/\s+/).filter(Boolean);
  const gap = 60000 / wpmGuess;
  const t0 = tEnd - gap * parts.length;
  return parts.map((p, i) => ({ text: p, t: Math.max(0, Math.round(t0 + gap * (i + 1))) }));
}
