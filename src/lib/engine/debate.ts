import { COACHES } from "../coaches";
import { MODES } from "../modes";
import type { CoachId, DebateResult, DebateTurn, ModeId } from "../types";

/**
 * On-device debate generator. Used when no Claude key is configured and as
 * an instant first draft while Claude's debate streams in. Each coach holds
 * a stance per topic family; the generator sequences openings, targeted
 * rebuttals and a concession, then the moderator summarises.
 */

type Family = "opening" | "structure" | "closing" | "objections" | "delivery" | "content";

const FAMILY_KEYWORDS: [Family, string[]][] = [
  ["opening", ["open", "start", "begin", "first line", "hook", "intro"]],
  ["closing", ["close", "end", "finish", "last line", "call to action", "ask"]],
  ["objections", ["objection", "question", "q&a", "push back", "pushback", "hostile", "tough", "difficult", "price"]],
  ["delivery", ["nervous", "nerves", "voice", "body", "confidence", "anxious", "pace", "eye contact", "stage"]],
  ["structure", ["structure", "organize", "organise", "outline", "slides", "flow", "order"]],
];

export function familyOf(topic: string): Family {
  const t = topic.toLowerCase();
  for (const [f, kws] of FAMILY_KEYWORDS) if (kws.some((k) => t.includes(k))) return f;
  return "content";
}

interface Stance {
  claim: string; // one-liner
  why: string;
}

const STANCES: Record<Family, Record<CoachId, Stance>> = {
  opening: {
    storyteller: { claim: "Begin with a story.", why: "Drop us into one moment, one person, one problem. Curiosity first, context later." },
    presenter: { claim: "Begin with a shocking statistic.", why: "A number that breaks their assumptions earns the next sixty seconds." },
    leader: { claim: "Begin with purpose.", why: "Tell them why this matters before you tell them anything else." },
    negotiator: { claim: "Begin with a question they can't ignore.", why: "Make them commit to the problem out loud. Then you own the frame." },
    charisma: { claim: "Begin with silence.", why: "Walk out, plant, breathe, look at them. Three seconds of presence beats any line." },
    interview: { claim: "Begin with the answer.", why: "They asked you something. Respect the question, then earn the story." },
    executive: { claim: "Begin with the bottom line.", why: "The decision you want, in one sentence. Everything after is support." },
    sales: { claim: "Begin with their pain.", why: "Say the problem the way they'd say it at 11pm. Then they lean in." },
  },
  structure: {
    storyteller: { claim: "Structure it as a journey.", why: "Before, struggle, turn, after. People follow change, not bullet points." },
    presenter: { claim: "Three points. Never more.", why: "Signpost them, deliver them, call back to them. The rule of three is memory." },
    leader: { claim: "Why, then how, then what.", why: "Belief drives behaviour. Detail without belief is a to-do list." },
    negotiator: { claim: "Sequence for leverage.", why: "Hold your strongest card until they've shown theirs." },
    charisma: { claim: "Structure the energy, not the content.", why: "Build peaks and valleys. Flat pacing kills good outlines." },
    interview: { claim: "STAR with a reflection.", why: "Situation, task, action, result, what you learned. Evidence in order." },
    executive: { claim: "Pyramid: answer, then three supports.", why: "Top-down. Busy people should be able to stop listening at any point." },
    sales: { claim: "Pain, value, proof, next step.", why: "Every section should move the buyer one step closer to yes." },
  },
  closing: {
    storyteller: { claim: "Close by returning to the opening story.", why: "Finish the scene you started. The callback is the emotional click." },
    presenter: { claim: "Close with a one-line summary they can repeat.", why: "If they can't quote you, you didn't land it." },
    leader: { claim: "Close with a vision of what's possible.", why: "Leave them seeing the future you want to build together." },
    negotiator: { claim: "Close with a specific, anchored ask.", why: "Name the number first. Whoever anchors shapes the outcome." },
    charisma: { claim: "Close slower and lower.", why: "Drop your pitch on the last word and hold the silence after." },
    interview: { claim: "Close with what you learned.", why: "Reflection shows judgement. That's what they hire." },
    executive: { claim: "Close with the decision you need today.", why: "Don't summarise. Ask." },
    sales: { claim: "Close with a dated next step.", why: "'Let's talk soon' is a no. 'Tuesday at 2' is a deal." },
  },
  objections: {
    storyteller: { claim: "Answer an objection with a story.", why: "A customer who felt the same and changed their mind beats any argument." },
    presenter: { claim: "Pre-empt the top objection in your talk.", why: "Name it before they do and you control its size." },
    leader: { claim: "Thank them and find the shared goal.", why: "Disagreement is a sign they care. Lead from what you both want." },
    negotiator: { claim: "Label it, then ask a calibrated question.", why: "'It sounds like price is the concern. What would make this a no-brainer?'" },
    charisma: { claim: "Slow down and get warmer.", why: "Defensiveness is audible. Warmth under pressure reads as confidence." },
    interview: { claim: "Answer directly, then give evidence.", why: "Dodging looks worse than the weakness itself." },
    executive: { claim: "Concede the true part fast.", why: "Credibility comes from admitting the 10% that's right, then holding the 90%." },
    sales: { claim: "Treat every objection as buying interest.", why: "Dig: 'Compared to what?' Objections are where the real deal is." },
  },
  delivery: {
    storyteller: { claim: "Forget delivery. Relive the moment.", why: "When you're back inside the memory, your voice fixes itself." },
    presenter: { claim: "Rehearse the first ninety seconds ten times.", why: "Nerves fade once the open is automatic." },
    leader: { claim: "Focus on them, not on you.", why: "Anxiety is self-attention. Service is the antidote." },
    negotiator: { claim: "Slow your breathing, slow your speech.", why: "The calmest voice in the room sets the tempo." },
    charisma: { claim: "Use your body first.", why: "Plant your feet, open your chest, then speak. Physiology leads psychology." },
    interview: { claim: "Prepare five proof stories.", why: "Confidence comes from knowing you have evidence ready for anything." },
    executive: { claim: "Fewer words. Longer pauses.", why: "Authority sounds like economy." },
    sales: { claim: "Ask more, talk less.", why: "Pressure drops when they're doing the talking." },
  },
  content: {
    storyteller: { claim: "Lead with a human story.", why: "Data persuades the analyst; story moves the room, analyst included." },
    presenter: { claim: "Lead with one unforgettable number.", why: "Make the abstract measurable, then build around it." },
    leader: { claim: "Lead with what you believe.", why: "People follow conviction, then look for proof." },
    negotiator: { claim: "Reveal less than you think.", why: "Every fact you volunteer is something they can use against you." },
    charisma: { claim: "Lead with energy.", why: "The same words land twice as hard when the voice is alive." },
    interview: { claim: "Lead with evidence.", why: "Specific results beat adjectives every time." },
    executive: { claim: "Lead with the decision.", why: "Context is a cost. Spend it only after the headline." },
    sales: { claim: "Lead with the customer.", why: "Nobody cares about your product until they see their own problem in it." },
  },
};

const AGREEMENTS: Record<Family, string[]> = {
  opening: ["The first ten seconds decide whether anyone listens to the next ten minutes.", "Never open with an agenda, a thank-you or your name.", "Whatever you open with must create a question in their mind."],
  structure: ["Fewer, clearer ideas beat comprehensive coverage.", "Your audience should always know where they are in the talk.", "Every section has to earn its place by moving them toward the point."],
  closing: ["End on purpose, never by running out of time.", "The last thing you say is what they remember.", "A close needs a specific action or idea to carry out of the room."],
  objections: ["Never get defensive.", "Acknowledge before you answer.", "Prepare for the three hardest questions before you walk in."],
  delivery: ["Preparation is what makes calm possible.", "Pausing is a strength, not a gap.", "Your audience wants you to succeed."],
  content: ["Specific beats general.", "Know the one idea you want them to leave with.", "Make it about the audience, not about you."],
};

const OPENERS = ["", "No. ", "Neither. ", "I'd push back on all of that. ", "Hmm. ", "Wrong question. ", "Let's be practical. ", "All of you are half right. "];

const REBUT: Record<CoachId, (target: string, theirs: string) => string> = {
  storyteller: (t, c) => `${t}, "${c.replace(/\.$/, "")}" gives them information. A story gives them a reason to care about it.`,
  presenter: (t, c) => `No, ${t}. "${c.replace(/\.$/, "")}" takes too long to land. You've got ten seconds before phones come out.`,
  negotiator: (t) => `${t} is giving the room the answer before they've asked. That's leverage spent.`,
  leader: (t) => `${t}, that's a technique. People don't follow techniques. They follow conviction.`,
  charisma: (t) => `You're all obsessed with words. ${t}, nobody hears your clever line if the voice delivering it is dead.`,
  interview: (t, c) => `${t}, where's the evidence that "${c.replace(/\.$/, "").toLowerCase()}" works for a skeptical room? Show me the result.`,
  executive: (t) => `Bottom line, ${t}: executives don't have time for that. Headline first.`,
  sales: (t) => `${t}, buyers don't care. They care about their problem. Start there.`,
};

const CONCEDE: Record<CoachId, (t: string) => string> = {
  storyteller: (t) => `Fine, ${t}. A story with a number at its turning point hits twice.`,
  presenter: (t) => `I'll give ${t} that: a statistic without stakes is just trivia.`,
  negotiator: (t) => `${t} has a point. Even I start with a question that names their pain.`,
  leader: (t) => `${t} is right that purpose without proof sounds like a slogan.`,
  charisma: (t) => `Okay, ${t}, the words matter. But I'm still choosing the pauses.`,
  interview: (t) => `I concede to ${t}: evidence lands better inside a story.`,
  executive: (t) => `${t}'s point stands for big rooms. For a board of five, I keep mine.`,
  sales: (t) => `Alright, ${t}. If the story is the customer's story, I'm in.`,
};

const first = (name: string) => name.split(" ")[0];

export function localDebate(topic: string, seated: CoachId[], mode: ModeId): DebateResult {
  const fam = familyOf(topic);
  const st = STANCES[fam];
  const weights = MODES[mode].coachWeight;
  const order = seated.slice().sort((a, b) => (weights[b] ?? 1) - (weights[a] ?? 1));
  const turns: DebateTurn[] = [];

  // Round 1: positions, each reacting to the previous speaker.
  order.forEach((c, i) => {
    const opener = i === 0 ? "" : OPENERS[(i % (OPENERS.length - 1)) + 1];
    turns.push({ coachId: c, kind: "opening", text: `${opener}${st[c].claim}\n${st[c].why}` });
  });

  // Round 2: targeted rebuttals among the most contrasting pairs.
  const rebuttals = Math.min(3, order.length - 1);
  for (let i = 0; i < rebuttals; i++) {
    const speaker = order[(i + 1) % order.length];
    let target = order[i % order.length];
    if (target === speaker) target = order[(i + 2) % order.length];
    turns.push({ coachId: speaker, kind: "rebuttal", targetCoachId: target, text: REBUT[speaker](first(COACHES[target].name), st[target].claim) });
  }

  // A concession, so it feels like a real exchange of minds.
  if (order.length >= 2) {
    const c = order[order.length - 1];
    const t = order[0];
    turns.push({ coachId: c, kind: "concession", targetCoachId: t, text: CONCEDE[c](first(COACHES[t].name)) });
  }

  const lead = order[0];
  const second = order[1] ?? order[0];
  const recommendation = `For a ${MODES[mode].label.toLowerCase()}, lean on ${first(COACHES[lead].name)}: ${st[lead].claim.toLowerCase().replace(/\.$/, "")}. Then borrow from ${first(COACHES[second].name)}: ${st[second].claim.toLowerCase().replace(/\.$/, "")}. Rehearse both versions and let the simulated audience decide.`;

  turns.push({ coachId: "moderator", kind: "summary", text: "Here's where everyone agrees, and where opinions differ." });

  const disagreements = [
    {
      issue: topic.trim().replace(/\?*$/, "?"),
      positions: order.map((c) => ({ coachId: c, stance: st[c].claim })),
    },
  ];

  return { topic, turns, agreements: AGREEMENTS[fam], disagreements, recommendation, source: "engine" };
}
