import type { CoachId, LiveSnapshot } from "../types";

/**
 * Each coach watches the live snapshot through its own lens. A rule fires
 * when its condition holds; the moderator (orchestrator.ts) then decides
 * whether it is worth interrupting the speaker.
 *
 * Lines are written in each coach's voice so no two coaches sound alike.
 * `{x}` placeholders are filled from the snapshot by `fill()`.
 */
export interface CoachRule {
  id: string;
  coachId: CoachId;
  severity: 1 | 2 | 3; // 3 = worth stopping the speaker
  polarity: "fix" | "praise";
  cooldownSec: number;
  /** Fire at most once per session. */
  once?: boolean;
  /** Priority multiplier for moments that must be caught as they happen. */
  boost?: number;
  /** Earliest second in the session the rule may fire. */
  after?: number;
  when: (s: LiveSnapshot, ctx: RuleContext) => boolean;
  lines: string[][];
  /** Short earpiece call for the F1 radio. */
  radio: string;
  /** Timeline label for the replay. */
  label: string;
}

export interface RuleContext {
  idealWpm: [number, number];
  /** Habits from long-term memory: trigger id → times seen in past sessions. */
  habits: Record<string, number>;
  sessionCount: number;
}

const R = (r: CoachRule) => r;

export const RULES: CoachRule[] = [
  // ───────────── Storyteller: Mira ─────────────
  R({
    id: "story.explaining", coachId: "storyteller", severity: 3, polarity: "fix", cooldownSec: 60, after: 25,
    when: (s) => s.elapsedSec > 25 && s.storyCount === 0 && s.questionCount === 0 && s.totalWords > 70,
    lines: [["Stop.", "You're explaining instead of creating curiosity."], ["Pause there.", "I have facts but no person. Give me someone to follow."], ["Stop.", "Where's the scene? Put me in a room, on a day, with a problem."]],
    radio: "Tell a story", label: "Explaining, not creating curiosity",
  }),
  R({
    id: "story.great", coachId: "storyteller", severity: 2, polarity: "praise", cooldownSec: 90, boost: 1.3,
    when: (s) => (s.recent.story || 0) > 0 && s.storyCount >= 1,
    lines: [["Yes. That's a story.", "Now slow down and let it breathe."], ["There it is.", "I can see the room you're describing. Keep me there."]],
    radio: "Great story", label: "Great story",
  }),
  R({
    id: "story.no-stakes", coachId: "storyteller", severity: 2, polarity: "fix", cooldownSec: 80, after: 60,
    when: (s) => s.storyCount >= 1 && s.purposeCount === 0 && s.elapsedSec > 60 && s.dataCount === 0,
    lines: [["Lovely scene.", "But what was at risk? Without stakes, it's just an anecdote."]],
    radio: "Raise the stakes", label: "Story without stakes",
  }),
  R({
    id: "story.abstract", coachId: "storyteller", severity: 2, polarity: "fix", cooldownSec: 70,
    when: (s) => (s.recent.jargon || 0) > 0 && s.jargonCount >= 2,
    lines: [["That word means nothing to a human.", "Show me what it looks like on a Tuesday morning."]],
    radio: "Be concrete", label: "Abstract language",
  }),

  // ───────────── Presenter: Julian ─────────────
  R({
    id: "present.weak-open", coachId: "presenter", severity: 3, polarity: "fix", cooldownSec: 999, once: true, after: 6,
    when: (s) => s.openingWeak === true && s.elapsedSec < 40,
    lines: [["That opening is weak.", "You've not created tension."], ["Weak open.", "Nobody leans in for an agenda. Hit me with a number or a provocation."]],
    radio: "Stronger open", label: "Weak opening",
  }),
  R({
    id: "present.strong-open", coachId: "presenter", severity: 1, polarity: "praise", cooldownSec: 999, once: true, after: 6,
    when: (s) => s.openingWeak === false && s.elapsedSec < 40,
    lines: [["Good open.", "You've got their heads up. Now don't waste it."]],
    radio: "Strong open", label: "Strong opening",
  }),
  R({
    id: "present.too-fast", coachId: "presenter", severity: 2, polarity: "fix", cooldownSec: 45, after: 15,
    when: (s, c) => s.wpm > c.idealWpm[1] + 22 && s.totalWords > 40,
    lines: [["You're at {wpm} words a minute.", "The slides can't keep up and neither can they."]],
    radio: "Slow down", label: "Rushing",
  }),
  R({
    id: "present.long-sentence", coachId: "presenter", severity: 2, polarity: "fix", cooldownSec: 60,
    when: (s) => (s.recent.longSentence || 0) > 0 || (s.recent.rambling || 0) > 0,
    lines: [["Full stop.", "That sentence had three ideas in it. Give me one."], ["You're chaining with 'and… and… and'.", "Land a point, then move."]],
    radio: "Shorter sentences", label: "Run-on sentence",
  }),
  R({
    id: "present.no-signpost", coachId: "presenter", severity: 1, polarity: "fix", cooldownSec: 120, after: 90,
    when: (s) => s.elapsedSec > 90 && s.questionCount === 0 && s.dataCount === 0,
    lines: [["Ninety seconds in and I can't see your structure.", "Signpost: 'Three things…'"]],
    radio: "Signpost", label: "No visible structure",
  }),

  // ───────────── Negotiator: Viktor ─────────────
  R({
    id: "neg.overshare", coachId: "negotiator", severity: 3, polarity: "fix", cooldownSec: 40, boost: 1.5,
    when: (s) => (s.recent.overshare || 0) > 0,
    lines: [["You're giving away information too early."], ["Stop.", "You just told them your floor."], ["That was leverage.", "You handed it over for free."]],
    radio: "Hold information", label: "Revealed leverage early",
  }),
  R({
    id: "neg.hedging", coachId: "negotiator", severity: 2, polarity: "fix", cooldownSec: 55,
    when: (s) => (s.recent.hedge || 0) > 0 && s.hedgeCount >= 3,
    lines: [["'Maybe.' 'I think.' 'Hopefully.'", "They hear: push harder."], ["Drop the qualifiers.", "Soft words invite hard counters."]],
    radio: "No hedging", label: "Hedging weakens position",
  }),
  R({
    id: "neg.calibrated-q", coachId: "negotiator", severity: 1, polarity: "praise", cooldownSec: 90,
    when: (s) => (s.recent.question || 0) > 0 && s.questionCount >= 2,
    lines: [["Good.", "Questions make them do the work."]],
    radio: "Good question", label: "Calibrated question",
  }),
  R({
    id: "neg.silence", coachId: "negotiator", severity: 1, polarity: "praise", cooldownSec: 120,
    when: (s) => (s.recent.pause || 0) > 0 && s.pauseCount >= 3,
    lines: [["That silence.", "Use it again."]],
    radio: "Hold the pause", label: "Strategic silence",
  }),

  // ───────────── Leader: Amara ─────────────
  R({
    id: "lead.informative", coachId: "leader", severity: 3, polarity: "fix", cooldownSec: 80, after: 45,
    when: (s) => s.elapsedSec > 45 && s.purposeCount === 0 && s.totalWords > 100,
    lines: [["You sound informative.", "Not inspiring."], ["I know what is happening.", "I still don't know why it matters to us."]],
    radio: "Lead with why", label: "Informative, not inspiring",
  }),
  R({
    id: "lead.i-not-we", coachId: "leader", severity: 2, polarity: "fix", cooldownSec: 90, after: 30,
    when: (s) => s.iCount > 12 && s.iCount > s.weCount * 3,
    lines: [["'I', 'I', 'I'.", "Who else is in this with you?"]],
    radio: "Say 'we'", label: "'I' over 'we'",
  }),
  R({
    id: "lead.purpose", coachId: "leader", severity: 2, polarity: "praise", cooldownSec: 100,
    when: (s) => (s.recent.purpose || 0) > 0,
    lines: [["That's the line.", "That's what they'll repeat at dinner."], ["Now you're leading.", "Say that again at the end."]],
    radio: "Excellent — purpose", label: "Clear purpose",
  }),
  R({
    id: "lead.no-ask", coachId: "leader", severity: 2, polarity: "fix", cooldownSec: 120, after: 120,
    when: (s) => s.elapsedSec > 120 && s.ctaCount === 0,
    lines: [["Two minutes in.", "What do you want them to do on Monday?"]],
    radio: "Make the ask", label: "No call to action",
  }),

  // ───────────── Charisma: Leo ─────────────
  R({
    id: "char.monotone", coachId: "charisma", severity: 2, polarity: "fix", cooldownSec: 50, after: 20,
    when: (s) => s.pitchVariety < 0.18 && s.elapsedSec > 20 && s.totalWords > 40,
    lines: [["You're on one note.", "Let your voice climb on the word that matters."], ["Flat line, my friend.", "Play the melody. Up on the question, down on the verdict."]],
    radio: "Vary pitch", label: "Monotone delivery",
  }),
  R({
    id: "char.low-energy", coachId: "charisma", severity: 2, polarity: "fix", cooldownSec: 50, after: 15,
    when: (s) => s.energy < 0.16 && s.elapsedSec > 15 && s.totalWords > 30,
    lines: [["Where did you go?", "Fill the room. Speak to the back wall."]],
    radio: "More energy", label: "Low energy",
  }),
  R({
    id: "char.serious-light", coachId: "charisma", severity: 2, polarity: "fix", cooldownSec: 120, after: 20,
    when: (s) => s.purposeCount > 0 && s.energy > 0.75 && s.pitchVariety > 0.85,
    lines: [["You're bouncing through something serious.", "Lower, slower. Let the weight land."]],
    radio: "Match the tone", label: "Tone mismatch",
  }),
  R({
    id: "char.fidget", coachId: "charisma", severity: 1, polarity: "fix", cooldownSec: 70,
    when: (s) => s.motion !== null && s.motion > 0.55,
    lines: [["Plant your feet.", "Stillness reads as confidence."]],
    radio: "Be still", label: "Fidgeting",
  }),
  R({
    id: "char.great-pause", coachId: "charisma", severity: 1, polarity: "praise", cooldownSec: 75,
    when: (s) => (s.recent.pause || 0) > 0 && s.pitchVariety > 0.35,
    lines: [["Beautiful pause.", "You owned that silence."]],
    radio: "Great pause", label: "Powerful pause",
  }),

  // ───────────── Interview: Priya ─────────────
  R({
    id: "int.no-evidence", coachId: "interview", severity: 2, polarity: "fix", cooldownSec: 70, after: 35,
    when: (s) => s.elapsedSec > 35 && s.dataCount === 0 && s.exampleCount === 0,
    lines: [["Lovely claim.", "Now prove it: what was the measurable result?"], ["I need evidence.", "A number, a name, a before-and-after."]],
    radio: "Give a result", label: "Claims without evidence",
  }),
  R({
    id: "int.fillers", coachId: "interview", severity: 2, polarity: "fix", cooldownSec: 55,
    when: (s, c) => (s.recent.filler || 0) > 0 && s.fillerRate > (c.habits["int.fillers"] ? 3 : 4) && s.totalWords > 40,
    lines: [["{fillers} fillers so far.", "Replace every 'um' with a breath."], ["Hear that 'um'?", "Silence sounds smarter."]],
    radio: "Fewer fillers", label: "Filler words",
  }),
  R({
    id: "int.evidence", coachId: "interview", severity: 1, polarity: "praise", cooldownSec: 90,
    when: (s) => (s.recent.data || 0) > 0 && s.dataCount >= 2,
    lines: [["That number just did more than a minute of adjectives."]],
    radio: "Great evidence", label: "Strong evidence",
  }),

  // ───────────── Executive: Catherine ─────────────
  R({
    id: "exec.no-bluf", coachId: "executive", severity: 3, polarity: "fix", cooldownSec: 999, once: true, after: 30,
    when: (s) => s.elapsedSec > 30 && s.dataCount === 0 && s.ctaCount === 0 && s.purposeCount === 0,
    lines: [["Bottom line?", "Thirty seconds in and I don't know your point."], ["Decision?", "Headline first. Then the detail."]],
    radio: "Headline first", label: "Buried the lead",
  }),
  R({
    id: "exec.hedge", coachId: "executive", severity: 2, polarity: "fix", cooldownSec: 70,
    when: (s) => (s.recent.hedge || 0) > 0 && s.hedgeCount >= 2,
    lines: [["Cut 'I think'.", "You're the one in the room who knows."]],
    radio: "Own it", label: "Hedging",
  }),
  R({
    id: "exec.authority", coachId: "executive", severity: 1, polarity: "praise", cooldownSec: 120, after: 25,
    when: (s) => s.elapsedSec > 25 && s.hedgeCount === 0 && s.fillerRate < 2 && s.dataCount >= 1,
    lines: [["Clean.", "That's how a board hears authority."]],
    radio: "Authority", label: "Authoritative delivery",
  }),

  // ───────────── Sales: Dex ─────────────
  R({
    id: "sales.features", coachId: "sales", severity: 2, polarity: "fix", cooldownSec: 70, after: 30,
    when: (s) => s.elapsedSec > 30 && s.youCount < 3 && s.questionCount === 0 && s.totalWords > 70,
    lines: [["You're feature-dumping.", "Where's their pain?"], ["Nobody's buying a spec sheet.", "Ask what it's costing them today."]],
    radio: "Ask a question", label: "Feature dumping",
  }),
  R({
    id: "sales.you-focus", coachId: "sales", severity: 1, polarity: "praise", cooldownSec: 100,
    when: (s) => (s.recent.youFocus || 0) > 0 && s.youCount > s.iCount,
    lines: [["Now it's about them.", "That's where deals live."]],
    radio: "Customer focus", label: "Customer-centric language",
  }),
  R({
    id: "sales.no-next", coachId: "sales", severity: 2, polarity: "fix", cooldownSec: 120, after: 100,
    when: (s) => s.elapsedSec > 100 && s.ctaCount === 0,
    lines: [["Great chat, no deal.", "What's the next step? Put a date on it."]],
    radio: "Next step", label: "No next step",
  }),
];

export function fill(line: string, s: LiveSnapshot): string {
  return line
    .replace("{wpm}", String(Math.round(s.wpm)))
    .replace("{fillers}", String(s.fillerCount));
}
