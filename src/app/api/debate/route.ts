import { z } from "zod";
import { COACHES, COACH_IDS } from "@/lib/coaches";
import { structured, llmAvailable } from "@/lib/llm";
import { MODES, MODE_IDS } from "@/lib/modes";
import type { CoachId, DebateTurn, ModeId } from "@/lib/types";

/**
 * Debate Mode as a genuine multi-agent exchange, streamed as NDJSON:
 *
 *   Round 1  every coach forms a position independently (parallel calls,
 *            each with only its own persona, so no coach anchors on another)
 *   Round 2  every coach reads the others' positions and rebuts, or concedes
 *   Summary  the moderator agent reads the transcript and reports agreement,
 *            disagreement and a synthesis for this speaker.
 *
 * Each event line: {"type":"turn","turn":{...}} | {"type":"summary",...} | {"type":"done"}
 */

const Body = z.object({
  topic: z.string().min(3).max(400),
  coaches: z.array(z.enum(COACH_IDS as [CoachId, ...CoachId[]])).min(2).max(8),
  mode: z.enum(MODE_IDS as [ModeId, ...ModeId[]]),
  memory: z.string().max(800).optional(),
});

const positionSchema = {
  type: "object",
  properties: {
    claim: { type: "string", description: "Your position in at most 10 words." },
    reasoning: { type: "string", description: "Why, in at most 35 words, in your voice." },
  },
  required: ["claim", "reasoning"],
  additionalProperties: false,
};

const rebuttalSchema = {
  type: "object",
  properties: {
    kind: { type: "string", enum: ["rebuttal", "concession"] },
    target: { type: "string", enum: COACH_IDS },
    text: { type: "string", description: "At most 40 words, addressed to the target coach by first name." },
  },
  required: ["kind", "target", "text"],
  additionalProperties: false,
};

const summarySchema = {
  type: "object",
  properties: {
    agreements: { type: "array", items: { type: "string" } },
    disagreements: {
      type: "array",
      items: {
        type: "object",
        properties: {
          issue: { type: "string" },
          positions: {
            type: "array",
            items: {
              type: "object",
              properties: { coachId: { type: "string", enum: COACH_IDS }, stance: { type: "string" } },
              required: ["coachId", "stance"],
              additionalProperties: false,
            },
          },
        },
        required: ["issue", "positions"],
        additionalProperties: false,
      },
    },
    recommendation: { type: "string" },
  },
  required: ["agreements", "disagreements", "recommendation"],
  additionalProperties: false,
};

const first = (id: CoachId) => COACHES[id].name.split(" ")[0];

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid body" }, { status: 400 });
  if (!llmAvailable()) return Response.json({ error: "no-llm" }, { status: 503 });
  const { topic, coaches, mode, memory } = parsed.data;
  const ctx = `Session type: ${MODES[mode].label}. ${memory ? `About the speaker: ${memory}` : ""}`;
  const enc = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      const transcript: { coachId: CoachId; text: string }[] = [];

      // Round 1: independent positions, emitted in the order they finish.
      const positions = new Map<CoachId, { claim: string; reasoning: string }>();
      await Promise.all(
        coaches.map(async (id) => {
          const c = COACHES[id];
          const p = await structured<{ claim: string; reasoning: string }>({
            effort: "low",
            maxTokens: 2000,
            system: `${c.persona}\nYour framework: ${c.framework}\nYou are one of several expert coaches in a boardroom debate. Take a clear, opinionated position that only you would take. Be concise and speak in your own voice.`,
            user: `${ctx}\nThe speaker asks the board: "${topic}"\nGive your position.`,
            schema: positionSchema,
          });
          if (!p) return;
          positions.set(id, p);
          const turn: DebateTurn = { coachId: id, kind: "opening", text: `${p.claim}\n${p.reasoning}` };
          transcript.push({ coachId: id, text: turn.text });
          send({ type: "turn", turn });
        }),
      );

      if (positions.size < 2) {
        send({ type: "error", error: "not enough positions" });
        controller.close();
        return;
      }

      // Round 2: each coach reads the table and responds to one colleague.
      const table = [...positions.entries()].map(([id, p]) => `${first(id)} (${COACHES[id].title}, id "${id}"): ${p.claim} — ${p.reasoning}`).join("\n");
      const responders = coaches.filter((id) => positions.has(id));
      await Promise.all(
        responders.map(async (id) => {
          const c = COACHES[id];
          const r = await structured<{ kind: "rebuttal" | "concession"; target: CoachId; text: string }>({
            effort: "low",
            maxTokens: 2000,
            system: `${c.persona}\nYour framework: ${c.framework}\nYou are in a live debate with other coaches. Respond to exactly one colleague. Rebut where you genuinely disagree; concede only if their point truly improves yours. Never agree just to be polite.`,
            user: `${ctx}\nTopic: "${topic}"\nPositions at the table:\n${table}\n\nYou are ${first(id)}. Respond to one colleague (not yourself).`,
            schema: rebuttalSchema,
          });
          if (!r || r.target === id || !positions.has(r.target)) return;
          const turn: DebateTurn = { coachId: id, kind: r.kind, targetCoachId: r.target, text: r.text };
          transcript.push({ coachId: id, text: `(to ${first(r.target)}) ${r.text}` });
          send({ type: "turn", turn });
        }),
      );

      // Moderator.
      const s = await structured<{ agreements: string[]; disagreements: { issue: string; positions: { coachId: CoachId; stance: string }[] }[]; recommendation: string }>({
        effort: "medium",
        maxTokens: 6000,
        system: "You are the Moderator of The Communication Boardroom. You are neutral, precise and brief. You summarise a debate between communication coaches for the speaker: where they genuinely agree, where they differ (with each coach's stance in under 12 words), and a concrete synthesis the speaker can rehearse today.",
        user: `${ctx}\nTopic: "${topic}"\nDebate transcript:\n${transcript.map((t) => `${first(t.coachId)}: ${t.text}`).join("\n")}\n\nAt most 3 agreements, at most 2 disagreements, and a recommendation under 60 words.`,
        schema: summarySchema,
      });
      if (s) send({ type: "summary", ...s });
      send({ type: "done" });
      controller.close();
    },
  });

  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
