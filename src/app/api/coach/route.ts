import { NextResponse } from "next/server";
import { z } from "zod";
import { COACHES, COACH_IDS } from "@/lib/coaches";
import { structured } from "@/lib/llm";
import { MODES, MODE_IDS } from "@/lib/modes";
import type { CoachId, ModeId } from "@/lib/types";

/**
 * Live interruption, written in-character by one coach agent.
 * The on-device engine already decided *that* this coach should speak and
 * *about what*; Claude decides *how*, quoting the speaker's actual words.
 * Tight timeout: if Claude is slow, the client keeps the engine's line.
 */

const Body = z.object({
  coachId: z.enum(COACH_IDS as [CoachId, ...CoachId[]]),
  mode: z.enum(MODE_IDS as [ModeId, ...ModeId[]]),
  issue: z.string().max(200),
  polarity: z.enum(["fix", "praise"]),
  draft: z.array(z.string().max(300)).max(4),
  recentText: z.string().max(2000),
  memory: z.string().max(800).optional(),
});

const schema = {
  type: "object",
  properties: { lines: { type: "array", items: { type: "string" } } },
  required: ["lines"],
  additionalProperties: false,
};

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid body" }, { status: 400 });
  const b = parsed.data;
  const c = COACHES[b.coachId];

  const out = await structured<{ lines: string[] }>({
    effort: "low",
    maxTokens: 1000,
    timeoutMs: 6000,
    system: `${c.persona}

You are seated at a live coaching table in a session called "${MODES[b.mode].label}". The speaker is talking right now and you are interrupting them, like a race engineer on the radio. Your framework: ${c.framework}

Rules for an interruption:
- 1 to 2 lines. Each line at most 12 words. Total under 22 words.
- Speak in your own distinctive voice; never sound like a generic coach.
- Quote or point at something the speaker actually just said when it helps.
- ${b.polarity === "fix" ? "Name the problem and the fix." : "Name exactly what worked so they repeat it."}
- No greetings, no emojis, no markdown.`,
    user: `Issue the engine detected: ${b.issue}
Engine's draft line: ${b.draft.join(" ")}
What the speaker just said: "${b.recentText.slice(-600)}"
${b.memory ? `Speaker history: ${b.memory}` : ""}

Write your interruption.`,
    schema,
  });

  const lines = out?.lines?.filter((l) => typeof l === "string" && l.trim()).slice(0, 2);
  if (!lines?.length) return NextResponse.json({ lines: null });
  return NextResponse.json({ lines });
}
