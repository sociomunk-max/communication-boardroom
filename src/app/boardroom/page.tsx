"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import clsx from "clsx";
import { COACHES, COACH_IDS } from "@/lib/coaches";
import { AUDIENCE, AUDIENCE_IDS } from "@/lib/audience";
import { MODES, MODE_IDS } from "@/lib/modes";
import { METRIC_LABEL } from "@/lib/engine/scoring";
import { memoryBrief } from "@/lib/memory";
import { useInsights } from "@/lib/hooks/useMemory";
import { useLlmStatus } from "@/lib/hooks/useStatus";
import { speechRecognitionSupported } from "@/lib/media";
import type { AudienceId, CoachId, Intensity, ModeId } from "@/lib/types";
import { Avatar } from "@/components/boardroom/Avatar";
import { Button, Glass, Pill } from "@/components/ui/primitives";

export default function BoardroomSetup() {
  const router = useRouter();
  const insights = useInsights();
  const status = useLlmStatus();
  const [mode, setMode] = useState<ModeId>("investor-pitch");
  const [coaches, setCoaches] = useState<CoachId[]>(MODES["investor-pitch"].coaches);
  const [audience, setAudience] = useState<AudienceId[]>(MODES["investor-pitch"].audience);
  const [intensity, setIntensity] = useState<Intensity>("standard");
  const [input, setInput] = useState<"mic" | "demo">("mic");
  const [camera, setCamera] = useState(false);
  const [voice, setVoice] = useState(true);
  const [useClaude, setUseClaude] = useState(true);
  const [srOk, setSrOk] = useState(true);

  useEffect(() => {
    const ok = speechRecognitionSupported();
    setSrOk(ok);
    if (!ok) setInput("demo");
  }, []);

  const m = MODES[mode];
  const pickMode = (id: ModeId) => {
    setMode(id);
    setCoaches(MODES[id].coaches);
    setAudience(MODES[id].audience);
  };
  const toggle = <T,>(list: T[], v: T, min: number) => (list.includes(v) ? (list.length > min ? list.filter((x) => x !== v) : list) : [...list, v]);

  const start = () => {
    const q = new URLSearchParams({
      mode,
      coaches: coaches.join(","),
      audience: audience.join(","),
      intensity,
      input,
      camera: camera ? "1" : "0",
      voice: voice ? "1" : "0",
      claude: useClaude && status.llm ? "1" : "0",
    });
    router.push(`/boardroom/live?${q}`);
  };

  const brief = useMemo(() => (insights ? memoryBrief(insights) : ""), [insights]);

  return (
    <main className="mx-auto max-w-7xl px-6 pb-24 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="label">Session setup</div>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">Choose your room.</h1>
          <p className="mt-2 max-w-xl text-muted">Pick the moment you&apos;re preparing for. The right coaches take their seats and the right audience fills the room.</p>
        </div>
        {insights && insights.sessionCount > 0 && (
          <Glass className="max-w-md px-5 py-4">
            <div className="label">What the board remembers</div>
            <p className="mt-1.5 text-sm text-text/85">{brief}</p>
            {insights.needsWork.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {insights.needsWork.map((n) => (
                  <span key={n.key} className="rounded-full border hairline px-2 py-0.5 text-[11px] text-muted">Focus: {n.label}</span>
                ))}
              </div>
            )}
          </Glass>
        )}
      </div>

      {/* Modes */}
      <section className="mt-10">
        <div className="label mb-3">Coaching mode</div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-6">
          {MODE_IDS.map((id) => {
            const mm = MODES[id];
            const active = id === mode;
            return (
              <motion.button
                key={id}
                whileHover={{ y: -2 }}
                onClick={() => pickMode(id)}
                className={clsx("glass rounded-2xl p-4 text-left transition", active ? "!border-white/30 bg-white/[0.06]" : "opacity-80 hover:opacity-100")}
                aria-pressed={active}
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-md bg-accent/15 text-[13px] text-accent">{mm.icon}</div>
                <div className="mt-3 text-sm font-medium">{mm.label}</div>
                <div className="mt-0.5 text-[11px] leading-snug text-faint">{mm.tagline}</div>
              </motion.button>
            );
          })}
        </div>
        <Glass className="mt-4 flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div>
            <div className="label">Your brief</div>
            <p className="mt-1 text-[15px]">{m.prompt}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {m.focus.map((f) => (
              <span key={f} className="rounded-full bg-white/[0.05] px-2.5 py-1 text-[11px] text-muted">{METRIC_LABEL[f]}</span>
            ))}
            <span className="rounded-full bg-white/[0.05] px-2.5 py-1 text-[11px] text-muted">{m.idealWpm[0]}–{m.idealWpm[1]} wpm</span>
          </div>
        </Glass>
      </section>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Coaches */}
        <section>
          <div className="label mb-3">At the table · {coaches.length} coaches</div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {COACH_IDS.map((id) => {
              const c = COACHES[id];
              const on = coaches.includes(id);
              return (
                <button
                  key={id}
                  onClick={() => setCoaches((l) => toggle(l, id, 2))}
                  className={clsx("glass flex items-start gap-4 rounded-2xl p-4 text-left transition", on ? "!border-white/25" : "opacity-45 hover:opacity-80")}
                  aria-pressed={on}
                >
                  <Avatar id={id} size={48} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      {c.name}
                      <span className="text-[11px] font-normal" style={{ color: c.color }}>{c.title}</span>
                    </div>
                    <p className="mt-1 text-[12px] italic leading-snug text-text/80">“{c.philosophy}”</p>
                    <p className="mt-1 text-[11px] leading-snug text-faint">{c.framework}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col gap-6">
          <div>
            <div className="label mb-3">In the audience</div>
            <div className="flex flex-wrap gap-2">
              {AUDIENCE_IDS.map((id) => (
                <Pill key={id} active={audience.includes(id)} onClick={() => setAudience((l) => toggle(l, id, 1))}>
                  {AUDIENCE[id].emoji} {AUDIENCE[id].label}
                </Pill>
              ))}
            </div>
          </div>

          <div>
            <div className="label mb-3">Interruption intensity</div>
            <div className="grid grid-cols-3 gap-2">
              {(["gentle", "standard", "drill"] as Intensity[]).map((i) => (
                <button key={i} onClick={() => setIntensity(i)} className={clsx("glass rounded-xl px-3 py-3 text-left", intensity === i ? "!border-white/30" : "opacity-60")}>
                  <div className="text-sm font-medium capitalize">{i}</div>
                  <div className="text-[11px] text-faint">{i === "gentle" ? "Only critical stops" : i === "standard" ? "Race-engineer cadence" : "Every detail, fast"}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="label mb-3">Input</div>
            <div className="grid grid-cols-2 gap-2">
              <button disabled={!srOk} onClick={() => setInput("mic")} className={clsx("glass rounded-xl px-3 py-3 text-left disabled:opacity-30", input === "mic" ? "!border-white/30" : "opacity-60")}>
                <div className="text-sm font-medium">🎙 Microphone</div>
                <div className="text-[11px] text-faint">{srOk ? "Live speech recognition" : "Needs Chrome, Edge or Safari"}</div>
              </button>
              <button onClick={() => setInput("demo")} className={clsx("glass rounded-xl px-3 py-3 text-left", input === "demo" ? "!border-white/30" : "opacity-60")}>
                <div className="text-sm font-medium">▶ Demo speaker</div>
                <div className="text-[11px] text-faint">Watch a scripted pitch get coached</div>
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Pill active={camera} onClick={() => setCamera((v) => !v)}>📷 Camera presence</Pill>
              <Pill active={voice} onClick={() => setVoice((v) => !v)}>🔊 Coach voices</Pill>
              <Pill active={useClaude && status.llm} disabled={!status.llm} onClick={() => setUseClaude((v) => !v)} className="disabled:opacity-40">
                ✦ Claude-written interruptions {status.loaded && !status.llm ? "(add API key)" : ""}
              </Pill>
            </div>
            {voice && input === "mic" && <p className="mt-2 text-[11px] text-faint">Tip: wear headphones so coach voices don&apos;t reach your microphone.</p>}
          </div>

          <Button className="mt-2 h-12 text-base" onClick={start}>Enter the Boardroom →</Button>
        </section>
      </div>
    </main>
  );
}
