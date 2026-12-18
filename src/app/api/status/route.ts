import { NextResponse } from "next/server";
import { llmAvailable, MODEL } from "@/lib/llm";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ llm: llmAvailable(), model: llmAvailable() ? MODEL : null });
}
