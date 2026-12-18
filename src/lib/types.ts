// Core domain types for The Communication Boardroom.

export type CoachId =
  | "storyteller"
  | "presenter"
  | "negotiator"
  | "leader"
  | "charisma"
  | "interview"
  | "executive"
  | "sales";

export type AudienceId =
  | "investor"
  | "ceo"
  | "customer"
  | "student"
  | "recruiter"
  | "journalist"
  | "engineer"
  | "founder";

export type ModeId =
  | "ted"
  | "investor-pitch"
  | "sales-call"
  | "podcast-guest"
  | "podcast-host"
  | "leadership-meeting"
  | "interview"
  | "media-interview"
  | "keynote"
  | "networking"
  | "conflict-resolution"
  | "performance-review";

export type Reaction =
  | "Interested"
  | "Confused"
  | "Inspired"
  | "Skeptical"
  | "Bored"
  | "Excited";

export type Intensity = "gentle" | "standard" | "drill";

export interface Coach {
  id: CoachId;
  name: string; // persona name
  title: string; // e.g. "Storytelling Coach"
  initials: string;
  color: string; // accent hex
  philosophy: string;
  framework: string;
  reasoningStyle: string;
  voice: { pitch: number; rate: number; voiceHint: string[] };
  /** System-prompt persona for the LLM. */
  persona: string;
}

export interface AudiencePersona {
  id: AudienceId;
  label: string;
  emoji: string;
  /** What raises (positive) or lowers (negative) this person's attention. */
  weights: Partial<Record<SignalKey, number>>;
  baseline: number; // starting attention 0-100
  patience: number; // decay multiplier, higher = less patient
}

/** Normalised live signals the engine computes from voice + transcript. */
export type SignalKey =
  | "story"
  | "data"
  | "question"
  | "purpose"
  | "filler"
  | "hedge"
  | "jargon"
  | "longSentence"
  | "monotone"
  | "lowEnergy"
  | "highEnergy"
  | "tooFast"
  | "tooSlow"
  | "pause"
  | "youFocus"
  | "callToAction"
  | "overshare"
  | "concreteExample"
  | "rambling"
  | "fidget";

export interface Word {
  text: string;
  t: number; // ms since session start
}

export interface AudioFrame {
  t: number;
  rms: number; // 0..1
  pitch: number | null; // Hz
  speaking: boolean;
}

export interface LiveSnapshot {
  t: number;
  elapsedSec: number;
  totalWords: number;
  wpm: number; // rolling 20s
  avgWpm: number;
  fillerCount: number;
  fillerRate: number; // per 100 words
  hedgeCount: number;
  questionCount: number;
  storyCount: number;
  dataCount: number;
  purposeCount: number;
  jargonCount: number;
  youCount: number;
  iCount: number;
  weCount: number;
  ctaCount: number;
  overshareCount: number;
  exampleCount: number;
  avgSentenceLen: number;
  currentSentenceLen: number;
  pitchVariety: number; // 0..1 (semitone spread normalised)
  energy: number; // 0..1
  silenceMs: number; // current silence length
  pauseCount: number; // deliberate pauses 0.6-2.5s
  longSilenceCount: number;
  openingWords: string[];
  openingWeak: boolean | null;
  motion: number | null; // 0..1 camera motion energy (null = no camera)
  /** signals that fired since the previous tick */
  fresh: Partial<Record<SignalKey, number>>;
  /** signals that fired in the last ~6 seconds (what coaches react to) */
  recent: Partial<Record<SignalKey, number>>;
  recentText: string; // last ~40 words
}

export interface Interruption {
  id: string;
  coachId: CoachId;
  t: number;
  lines: string[];
  triggerId: string;
  severity: number; // 1..3
  polarity: "fix" | "praise";
  source: "engine" | "claude";
}

export interface EarpieceCall {
  id: string;
  t: number;
  text: string;
  tone: "fix" | "praise" | "info";
  coachId?: CoachId;
}

export interface AudienceState {
  id: AudienceId;
  attention: number;
  reaction: Reaction;
}

export interface TimelineEvent {
  t: number; // ms
  label: string;
  kind: "fix" | "praise" | "attention-drop" | "attention-peak" | "milestone";
  coachId?: CoachId;
  detail?: string;
}

export type MetricKey =
  | "confidence"
  | "clarity"
  | "persuasion"
  | "energy"
  | "storytelling"
  | "executivePresence"
  | "vocabulary"
  | "speakingSpeed"
  | "fillerWords"
  | "emotionalImpact"
  | "trust"
  | "authority";

export interface SessionRecord {
  id: string;
  createdAt: number;
  mode: ModeId;
  title: string;
  durationSec: number;
  transcript: Word[];
  coaches: CoachId[];
  audience: AudienceId[];
  interruptions: Interruption[];
  timeline: TimelineEvent[];
  attentionSeries: { t: number; avg: number }[];
  metrics: Record<MetricKey, number>;
  overall: number;
  stats: {
    avgWpm: number;
    fillerCount: number;
    fillerRate: number;
    hedgeCount: number;
    questionCount: number;
    storyCount: number;
    dataCount: number;
    pauseCount: number;
    pitchVariety: number;
    energy: number;
    motion: number | null;
    vocabularyRichness: number;
    totalWords: number;
  };
  triggerCounts: Record<string, number>;
  techniques: Record<string, number>;
  strengths: string[];
  fixes: string[];
  debrief: { coachId: CoachId; note: string }[];
  headline?: string;
  drills?: string[];
  debriefSource?: "engine" | "claude";
}

export interface DebateTurn {
  coachId: CoachId | "moderator";
  kind: "opening" | "rebuttal" | "concession" | "summary";
  targetCoachId?: CoachId;
  text: string;
}

export interface DebateResult {
  topic: string;
  turns: DebateTurn[];
  agreements: string[];
  disagreements: { issue: string; positions: { coachId: CoachId; stance: string }[] }[];
  recommendation: string;
  source: "engine" | "claude";
}
