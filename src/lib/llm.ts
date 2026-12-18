import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/**
 * Server-side Claude access. Every coach, the moderator and the debrief
 * analyst are separate calls with their own persona system prompt, so each
 * agent reasons independently (no shared hidden context between coaches).
 *
 * Responses use structured outputs (json_schema) so the UI never has to
 * parse free text, and server-side refusal fallbacks so a declined request
 * is re-run on a fallback model inside the same call.
 */

export const MODEL = process.env.BOARDROOM_MODEL || "claude-opus-5-5";

let client: Anthropic | null = null;
export function claude(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) return null;
  client ??= new Anthropic();
  return client;
}

export function llmAvailable() {
  return !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

type Effort = "low" | "medium" | "high";

/** One structured call. Returns parsed JSON or null (refusal, parse failure, no key). */
export async function structured<T>(opts: {
  system: string;
  user: string;
  schema: Record<string, unknown>;
  effort: Effort;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<T | null> {
  const c = claude();
  if (!c) return null;
  try {
    const res = await c.beta.messages.create(
      {
        model: MODEL,
        max_tokens: opts.maxTokens ?? 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: opts.system,
        messages: [{ role: "user", content: opts.user }],
        output_config: { effort: opts.effort, format: { type: "json_schema", schema: opts.schema } },
      },
      { timeout: opts.timeoutMs ?? 60_000, maxRetries: opts.timeoutMs && opts.timeoutMs < 10_000 ? 0 : 2 },
    );
    if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") return null;
    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    return JSON.parse(text) as T;
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) console.warn("[boardroom] rate limited");
    else if (err instanceof Anthropic.APIConnectionError) console.warn("[boardroom] connection error");
    else if (err instanceof Anthropic.APIError) console.warn("[boardroom] API error", err.status, err.message);
    else console.warn("[boardroom] LLM call failed", (err as Error).message);
    return null;
  }
}
