import type { AudienceId, AudiencePersona, AudienceState, LiveSnapshot, Reaction, SignalKey } from "./types";

/**
 * Simulated audience. Each persona has weights over the live signals: a
 * positive weight raises attention when that signal fires, a negative one
 * lowers it. Attention also decays every second, faster for impatient
 * personas and faster again when the delivery is monotone or low-energy.
 */
export const AUDIENCE: Record<AudienceId, AudiencePersona> = {
  investor: {
    id: "investor", label: "Investor", emoji: "📈", baseline: 62, patience: 1.3,
    weights: { data: 9, callToAction: 7, purpose: 3, story: 3, hedge: -8, filler: -3, rambling: -8, jargon: -2, overshare: -4, concreteExample: 5, longSentence: -3 },
  },
  ceo: {
    id: "ceo", label: "CEO", emoji: "🏛️", baseline: 58, patience: 1.5,
    weights: { purpose: 6, data: 5, callToAction: 6, hedge: -7, rambling: -9, longSentence: -4, filler: -3, tooSlow: -4, youFocus: 2 },
  },
  customer: {
    id: "customer", label: "Customer", emoji: "🛍️", baseline: 60, patience: 1.0,
    weights: { youFocus: 8, story: 6, concreteExample: 7, question: 5, jargon: -7, data: 2, overshare: -2, rambling: -5 },
  },
  student: {
    id: "student", label: "College Student", emoji: "🎓", baseline: 55, patience: 1.2,
    weights: { story: 9, highEnergy: 6, question: 5, purpose: 4, monotone: -6, lowEnergy: -6, jargon: -5, data: -1, longSentence: -3 },
  },
  recruiter: {
    id: "recruiter", label: "Recruiter", emoji: "🧭", baseline: 60, patience: 1.1,
    weights: { concreteExample: 8, data: 6, story: 4, hedge: -6, filler: -4, rambling: -6, purpose: 2 },
  },
  journalist: {
    id: "journalist", label: "Journalist", emoji: "🎙️", baseline: 57, patience: 1.2,
    weights: { story: 7, data: 6, purpose: 3, jargon: -6, hedge: -4, overshare: 4, rambling: -5, question: 2 },
  },
  engineer: {
    id: "engineer", label: "Engineer", emoji: "🛠️", baseline: 56, patience: 0.9,
    weights: { data: 8, concreteExample: 8, jargon: -3, hedge: -3, purpose: 1, story: 2, rambling: -4, highEnergy: -1 },
  },
  founder: {
    id: "founder", label: "Founder", emoji: "🚀", baseline: 61, patience: 1.0,
    weights: { purpose: 7, highEnergy: 6, story: 5, callToAction: 5, data: 4, lowEnergy: -6, hedge: -5, monotone: -4 },
  },
};

export const AUDIENCE_IDS = Object.keys(AUDIENCE) as AudienceId[];

export function initialAudience(ids: AudienceId[]): AudienceState[] {
  return ids.map((id) => ({ id, attention: AUDIENCE[id].baseline, reaction: "Interested" as Reaction }));
}

const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

/** Advance every audience member by `dtSec` given the latest snapshot. */
export function stepAudience(prev: AudienceState[], snap: LiveSnapshot, dtSec: number, speaking: boolean): AudienceState[] {
  return prev.map((a) => {
    const p = AUDIENCE[a.id];
    let att = a.attention;
    let dominant: { key: SignalKey; impact: number } | null = null;

    for (const [k, count] of Object.entries(snap.fresh) as [SignalKey, number][]) {
      const w = p.weights[k];
      if (!w || !count) continue;
      const impact = w * Math.min(count, 2);
      att += impact;
      if (!dominant || Math.abs(impact) > Math.abs(dominant.impact)) dominant = { key: k, impact };
    }

    // Continuous pressures.
    let decay = 0.22 * p.patience;
    if (snap.pitchVariety < 0.22 && snap.elapsedSec > 15) decay += 0.3 * p.patience;
    if (snap.energy < 0.18 && speaking) decay += 0.2;
    if (snap.wpm > 185) decay += 0.25;
    if (snap.currentSentenceLen > 38) decay += 0.3;
    if (!speaking && snap.silenceMs > 4000 && snap.elapsedSec > 5) decay += 0.9; // dead air
    // A deliberate pause is the one silence that *pulls attention in*.
    if (snap.fresh.pause) att += 2.5;
    // Natural regression toward the persona's baseline when nothing is happening.
    att += (p.baseline - att) * 0.004;
    att -= decay * dtSec;
    att = clamp(att, 4, 99);

    return { id: a.id, attention: att, reaction: reactionFor(att, dominant, snap) };
  });
}

function reactionFor(att: number, dominant: { key: SignalKey; impact: number } | null, snap: LiveSnapshot): Reaction {
  if (dominant && dominant.impact < 0) {
    if (dominant.key === "jargon" || dominant.key === "longSentence" || dominant.key === "rambling") return "Confused";
    if (dominant.key === "hedge" || dominant.key === "overshare") return "Skeptical";
  }
  if (dominant && dominant.impact > 0) {
    if (dominant.key === "purpose" || dominant.key === "story") return att > 70 ? "Inspired" : "Interested";
    if (dominant.key === "highEnergy" || dominant.key === "callToAction") return "Excited";
  }
  if (att < 32) return "Bored";
  if (att < 45) return snap.jargonCount > 3 || snap.avgSentenceLen > 28 ? "Confused" : "Skeptical";
  if (att > 82) return snap.energy > 0.45 ? "Excited" : "Inspired";
  return "Interested";
}

export const REACTION_COLOR: Record<Reaction, string> = {
  Interested: "#38BDF8",
  Confused: "#FBBF24",
  Inspired: "#A78BFA",
  Skeptical: "#FB923C",
  Bored: "#6B7280",
  Excited: "#34D399",
};
