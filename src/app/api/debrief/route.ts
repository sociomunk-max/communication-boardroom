import { NextResponse } from "next/server";
import { z } from "zod";
import { COACHES, COACH_IDS } from "@/lib/coaches";
import { structured } from "@/lib/llm";
import { MODES, MODE_IDS } from "@/lib/modes";
import type { CoachId, ModeId } from "@/lib/types";

/**
 * Post-session debrief. Each seated coach writes its own note in parallel
 * (independent observations), then the analyst writes a headline and three
 * drills for the next session, informed by long-term memory.
 */

const Body = z.object({
  mode: z.enum(MODE_IDS as [ModeId, ...ModeId[]]),
  coaches: z.array(z.enum(COACH_IDS as [CoachId, ...CoachId[]])).min(1).max(8),
  transcript: z.string().max(20000),
  metrics: z.record(z.string(), z.number()),
  timeline: z.array(z.string().max(300)).max(80),
  memory: z.string().max(800).optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid body" }, { status: 400 });
  const b = parsed.data;
  const facts = `Session: ${MODES[b.mode].label}\nScores (0-100): ${Object.entries(b.metrics).map(([k, v]) => `${k} ${v}`).join(", ")}\nTimeline:\n${b.timeline.join("\n")}\n${b.memory ? `History: ${b.memory}\n` : ""}Transcript:\n"${b.transcript}"`;

  const notes = await Promise.all(
    b.coaches.map(async (id) => {
      const c = COACHES[id];
      const r = await structured<{ note: string }>({
        effort: "low",
        maxTokens: 2000,
        system: `${c.persona}\nYour framework: ${c.framework}\nWrite your private debrief for the speaker after their session: what you noticed through your lens only, quoting their words where useful, and the single most important fix. At most 60 words, in your voice. If their history shows a recurring issue, name it.`,
        user: facts,
        schema: { type: "object", properties: { note: { type: "string" } }, required: ["note"], additionalProperties: false },
      });
      return r ? { coachId: id, note: r.note } : null;
    }),
  );

  const summary = await structured<{ headline: string; drills: string[] }>({
    effort: "medium",
    maxTokens: 4000,
    system: "You are the Boardroom's performance analyst. Write one headline sentence (under 18 words) that captures this session, and exactly three practice drills for the next session, each one specific and doable in under five minutes.",
    user: facts,
    schema: {
      type: "object",
      properties: { headline: { type: "string" }, drills: { type: "array", items: { type: "string" } } },
      required: ["headline", "drills"],
      additionalProperties: false,
    },
  });

  return NextResponse.json({ debrief: notes.filter(Boolean), headline: summary?.headline ?? null, drills: summary?.drills ?? [] });
}
