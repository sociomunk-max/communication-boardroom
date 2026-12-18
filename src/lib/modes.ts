import type { AudienceId, CoachId, MetricKey, ModeId } from "./types";

export interface CoachingMode {
  id: ModeId;
  label: string;
  tagline: string;
  icon: string;
  /** Coaches seated by default (the user can change the seating). */
  coaches: CoachId[];
  audience: AudienceId[];
  /** Multiplier on each coach's interruption priority in this mode. */
  coachWeight: Partial<Record<CoachId, number>>;
  /** Metrics that matter most here; used to weight the overall score. */
  focus: MetricKey[];
  idealWpm: [number, number];
  prompt: string; // what the user is asked to deliver
  targetSec: number;
}

const M = (m: CoachingMode) => m;

export const MODES: Record<ModeId, CoachingMode> = {
  ted: M({
    id: "ted", label: "TED Talk", tagline: "One idea worth spreading", icon: "◉",
    coaches: ["storyteller", "presenter", "charisma", "leader", "executive"],
    audience: ["student", "journalist", "founder", "engineer", "customer", "ceo"],
    coachWeight: { storyteller: 1.4, presenter: 1.3, charisma: 1.2 },
    focus: ["storytelling", "emotionalImpact", "energy", "clarity"],
    idealWpm: [130, 165], targetSec: 300,
    prompt: "Deliver the first two minutes of a talk built around one idea you believe the world needs.",
  }),
  "investor-pitch": M({
    id: "investor-pitch", label: "Investor Pitch", tagline: "Raise the round", icon: "▲",
    coaches: ["presenter", "negotiator", "storyteller", "executive", "leader"],
    audience: ["investor", "founder", "ceo", "engineer", "journalist", "customer"],
    coachWeight: { executive: 1.3, negotiator: 1.25, presenter: 1.3 },
    focus: ["persuasion", "clarity", "authority", "trust"],
    idealWpm: [140, 170], targetSec: 180,
    prompt: "Pitch your company: problem, solution, traction, the market, and the ask.",
  }),
  "sales-call": M({
    id: "sales-call", label: "Sales Call", tagline: "Find the pain, earn the next step", icon: "◆",
    coaches: ["sales", "negotiator", "storyteller", "charisma", "executive"],
    audience: ["customer", "ceo", "engineer", "founder"],
    coachWeight: { sales: 1.5, negotiator: 1.2 },
    focus: ["persuasion", "trust", "clarity", "emotionalImpact"],
    idealWpm: [130, 160], targetSec: 240,
    prompt: "Open a discovery call with a prospect who is unhappy with their current vendor.",
  }),
  "podcast-guest": M({
    id: "podcast-guest", label: "Podcast Guest", tagline: "Be the guest they clip", icon: "◎",
    coaches: ["storyteller", "charisma", "interview", "executive"],
    audience: ["student", "journalist", "founder", "customer"],
    coachWeight: { storyteller: 1.4, charisma: 1.3 },
    focus: ["storytelling", "energy", "emotionalImpact", "vocabulary"],
    idealWpm: [140, 175], targetSec: 240,
    prompt: "The host asks: 'What's the hardest lesson you've learned in your career?'",
  }),
  "podcast-host": M({
    id: "podcast-host", label: "Podcast Host", tagline: "Make the guest shine", icon: "◍",
    coaches: ["charisma", "interview", "storyteller", "leader"],
    audience: ["student", "journalist", "founder", "customer"],
    coachWeight: { charisma: 1.3, interview: 1.2 },
    focus: ["energy", "clarity", "emotionalImpact", "trust"],
    idealWpm: [135, 170], targetSec: 180,
    prompt: "Open your show, introduce today's guest and ask your first question.",
  }),
  "leadership-meeting": M({
    id: "leadership-meeting", label: "Leadership Meeting", tagline: "Align the room on what matters", icon: "▣",
    coaches: ["leader", "executive", "presenter", "negotiator"],
    audience: ["ceo", "engineer", "founder", "recruiter"],
    coachWeight: { leader: 1.5, executive: 1.3 },
    focus: ["authority", "clarity", "executivePresence", "trust"],
    idealWpm: [125, 155], targetSec: 180,
    prompt: "Tell your team about a change in strategy and what it means for them.",
  }),
  interview: M({
    id: "interview", label: "Job Interview", tagline: "Prove it with evidence", icon: "◈",
    coaches: ["interview", "executive", "charisma", "storyteller"],
    audience: ["recruiter", "ceo", "engineer"],
    coachWeight: { interview: 1.6, executive: 1.2 },
    focus: ["clarity", "confidence", "trust", "storytelling"],
    idealWpm: [130, 160], targetSec: 150,
    prompt: "'Tell me about a time you led a project that was failing.'",
  }),
  "media-interview": M({
    id: "media-interview", label: "Media Interview", tagline: "Stay on message under pressure", icon: "◐",
    coaches: ["executive", "negotiator", "storyteller", "charisma"],
    audience: ["journalist", "customer", "investor", "student"],
    coachWeight: { executive: 1.4, negotiator: 1.3 },
    focus: ["authority", "clarity", "trust", "confidence"],
    idealWpm: [135, 165], targetSec: 120,
    prompt: "A reporter asks why your company's product failed last month. Respond on camera.",
  }),
  keynote: M({
    id: "keynote", label: "Keynote", tagline: "Own the stage", icon: "✦",
    coaches: ["presenter", "storyteller", "charisma", "leader", "executive"],
    audience: ["customer", "founder", "student", "journalist", "engineer", "ceo"],
    coachWeight: { presenter: 1.4, charisma: 1.3, storyteller: 1.2 },
    focus: ["energy", "storytelling", "executivePresence", "emotionalImpact"],
    idealWpm: [125, 160], targetSec: 300,
    prompt: "Open your company's annual conference and reveal the year's big launch.",
  }),
  networking: M({
    id: "networking", label: "Networking", tagline: "Be memorable in 30 seconds", icon: "◇",
    coaches: ["charisma", "storyteller", "sales"],
    audience: ["founder", "investor", "recruiter", "customer"],
    coachWeight: { charisma: 1.5 },
    focus: ["energy", "trust", "clarity", "emotionalImpact"],
    idealWpm: [140, 170], targetSec: 60,
    prompt: "Someone at an event asks: 'So, what do you do?'",
  }),
  "conflict-resolution": M({
    id: "conflict-resolution", label: "Conflict Resolution", tagline: "Lower the temperature, raise the trust", icon: "◑",
    coaches: ["negotiator", "leader", "executive", "charisma"],
    audience: ["ceo", "engineer", "customer", "recruiter"],
    coachWeight: { negotiator: 1.4, leader: 1.4 },
    focus: ["trust", "emotionalImpact", "clarity", "confidence"],
    idealWpm: [115, 145], targetSec: 180,
    prompt: "Two of your team leads disagree publicly. Speak to both of them.",
  }),
  "performance-review": M({
    id: "performance-review", label: "Performance Review", tagline: "Candid and caring", icon: "◒",
    coaches: ["leader", "executive", "interview", "negotiator"],
    audience: ["recruiter", "engineer", "ceo"],
    coachWeight: { leader: 1.5, executive: 1.2 },
    focus: ["trust", "clarity", "authority", "emotionalImpact"],
    idealWpm: [115, 145], targetSec: 180,
    prompt: "Deliver difficult feedback to a high performer whose behaviour is hurting the team.",
  }),
};

export const MODE_IDS = Object.keys(MODES) as ModeId[];
