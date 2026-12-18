"use client";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { COACHES, COACH_IDS } from "@/lib/coaches";
import { AUDIENCE_IDS, initialAudience } from "@/lib/audience";
import { MODES, MODE_IDS } from "@/lib/modes";
import { SessionEngine } from "@/lib/engine/session";
import { DEMO_PITCH, DemoSpeaker } from "@/lib/demo";
import { CameraMotion, MicAnalyser, Recogniser, silenceCoaches, speakAs } from "@/lib/media";
import { deriveInsights, memory, memoryBrief } from "@/lib/memory";
import type { AudienceId, AudienceState, CoachId, EarpieceCall, Intensity, Interruption, LiveSnapshot, ModeId } from "@/lib/types";
import { BoardTable } from "@/components/boardroom/BoardTable";
import { InterruptionCard } from "@/components/boardroom/InterruptionCard";
import { Earpiece } from "@/components/boardroom/Earpiece";
import { AudiencePanel } from "@/components/boardroom/AudiencePanel";
import { Waveform } from "@/components/boardroom/Waveform";
import { LiveMeters } from "@/components/boardroom/LiveMeters";
import { Transcript } from "@/components/boardroom/Transcript";
import { Button } from "@/components/ui/primitives";
import { Logo } from "@/components/ui/Nav";

const CARD_MS = 6500;
const CALL_MS = 7000;

function parseList<T extends string>(v: string | null, allowed: readonly T[], fallback: T[]): T[] {
  const l = (v ?? "").split(",").filter((x): x is T => (allowed as readonly string[]).includes(x));
  return l.length ? l : fallback;
}

function Live() {
  const q = useSearchParams();
  const router = useRouter();
  const mode = (MODE_IDS.includes(q.get("mode") as ModeId) ? q.get("mode") : "investor-pitch") as ModeId;
  const m = MODES[mode];
  const [cfg] = useState(() => ({
    coaches: parseList<CoachId>(q.get("coaches"), COACH_IDS, m.coaches),
    audience: parseList<AudienceId>(q.get("audience"), AUDIENCE_IDS, m.audience),
    input: q.get("input") === "demo" ? "demo" : "mic",
    camera: q.get("camera") === "1",
    claude: q.get("claude") === "1",
  }));
  const [voice, setVoice] = useState(q.get("voice") !== "0");
  const [intensity, setIntensity] = useState<Intensity>((["gentle", "standard", "drill"].includes(q.get("intensity") ?? "") ? q.get("intensity") : "standard") as Intensity);

  const [phase, setPhase] = useState<"ready" | "countdown" | "live" | "ending">("ready");
  const [count, setCount] = useState(3);
  const [error, setError] = useState<string | null>(null);
  const [snap, setSnap] = useState<LiveSnapshot | null>(null);
  const [audience, setAudience] = useState<AudienceState[]>(() => initialAudience(cfg.audience));
  const [series, setSeries] = useState<number[]>([]);
  const [calls, setCalls] = useState<EarpieceCall[]>([]);
  const [card, setCard] = useState<Interruption | null>(null);
  const [pendingCoach, setPendingCoach] = useState<CoachId | null>(null);
  const [moods, setMoods] = useState<Partial<Record<CoachId, "fix" | "praise" | null>>>({});
  const [finalText, setFinalText] = useState("");
  const [interim, setInterim] = useState("");
  const [now, setNow] = useState(0);

  const engine = useRef<SessionEngine | null>(null);
  const t0 = useRef(0);
  const mic = useRef<MicAnalyser | null>(null);
  const rec = useRef<Recogniser | null>(null);
  const cam = useRef<CameraMotion | null>(null);
  const demo = useRef<DemoSpeaker | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const level = useRef(0);
  const ttsBusy = useRef(false);
  const voiceRef = useRef(voice);
  const endedRef = useRef(false);
  const brief = useRef("");
  const lastSeriesT = useRef(-1000);
  voiceRef.current = voice;

  const clock = () => performance.now() - t0.current;

  // ── presenting an interruption ──
  const present = useCallback(async (it: Interruption) => {
    setMoods((md) => ({ ...md, [it.coachId]: it.polarity }));
    setTimeout(() => setMoods((md) => ({ ...md, [it.coachId]: null })), 4000);
    let shown = it;
    if (cfg.claude) {
      setPendingCoach(it.coachId);
      try {
        const ctrl = new AbortController();
        const to = setTimeout(() => ctrl.abort(), 2600);
        const r = await fetch("/api/coach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify({ coachId: it.coachId, mode, issue: it.triggerId, polarity: it.polarity, draft: it.lines, recentText: engine.current?.snapshot(clock()).recentText ?? "", memory: brief.current }),
        });
        clearTimeout(to);
        const j = await r.json();
        if (Array.isArray(j.lines) && j.lines.length) {
          engine.current?.rewriteInterruption(it.id, j.lines);
          shown = { ...it, lines: j.lines, source: "claude" };
        }
      } catch {
        /* keep the engine's line */
      }
      setPendingCoach(null);
    }
    if (endedRef.current) return;
    setCard(shown);
    setTimeout(() => setCard((c) => (c?.id === shown.id ? null : c)), CARD_MS);
    if (voiceRef.current) {
      ttsBusy.current = true;
      speakAs(shown.coachId, shown.lines.join(" "), () => (ttsBusy.current = false));
    }
  }, [cfg.claude, mode]);

  // ── lifecycle ──
  const begin = async () => {
    setError(null);
    const all = memory.list();
    const ins = deriveInsights(all);
    brief.current = memoryBrief(ins);
    engine.current = new SessionEngine({ mode, coaches: cfg.coaches, audience: cfg.audience, intensity, habits: ins.habits, sessionCount: ins.sessionCount, title: m.label });

    try {
      if (cfg.input === "mic") {
        mic.current = new MicAnalyser();
        await mic.current.start((f) => {
          level.current = level.current * 0.6 + Math.min(1, f.rms * 8) * 0.4;
          engine.current?.ingestAudio(f);
        }, clock);
      }
      if (cfg.camera && video.current) {
        cam.current = new CameraMotion();
        await cam.current.start(video.current, (mm) => engine.current?.ingestMotion(mm)).catch(() => setError("Camera unavailable: continuing without presence tracking."));
      }
    } catch {
      setError("Microphone access was blocked. Allow it in your browser, or switch to the demo speaker.");
      return;
    }

    setPhase("countdown");
    for (let i = 3; i > 0; i--) {
      setCount(i);
      await new Promise((r) => setTimeout(r, 800));
    }
    t0.current = performance.now();
    setPhase("live");

    if (cfg.input === "mic") {
      rec.current = new Recogniser();
      rec.current.start({
        onInterim: (txt) => {
          setInterim(txt);
          engine.current?.ingestInterim(txt);
        },
        onFinal: (txt) => {
          if (ttsBusy.current) return; // don't coach the coaches' own voices
          engine.current?.ingestSpeech(txt, clock());
          setFinalText((f) => `${f} ${txt}`.trim());
        },
        onError: (e) => setError(e === "not-allowed" ? "Speech recognition was blocked." : `Speech recognition: ${e}`),
      });
    } else {
      demo.current = new DemoSpeaker(DEMO_PITCH, {
        onInterim: (txt) => {
          setInterim(txt);
          engine.current?.ingestInterim(txt);
        },
        onFinal: (txt, t) => {
          engine.current?.ingestSpeech(txt, t);
          setFinalText((f) => `${f} ${txt}`.trim());
        },
        onFrame: (f) => {
          level.current = level.current * 0.6 + Math.min(1, f.rms * 8) * 0.4;
          engine.current?.ingestAudio(f);
        },
        onDone: () => end(),
      }, clock);
      demo.current.start();
    }
  };

  const stopMedia = () => {
    demo.current?.stop();
    rec.current?.stop();
    mic.current?.stop();
    cam.current?.stop();
    silenceCoaches();
  };

  const end = useCallback(() => {
    if (endedRef.current || !engine.current) return;
    endedRef.current = true;
    setPhase("ending");
    stopMedia();
    const record = engine.current.finish(clock());
    memory.save(record);
    setTimeout(() => router.push(`/replay/${record.id}`), 900);
  }, [router]);

  // tick loop
  useEffect(() => {
    if (phase !== "live") return;
    const iv = setInterval(() => {
      const e = engine.current;
      if (!e) return;
      const t = clock();
      const r = e.tick(t);
      setNow(t);
      setSnap(r.snapshot);
      setAudience(r.audience);
      if (t - lastSeriesT.current >= 1000) {
        lastSeriesT.current = t;
        setSeries((s) => [...s.slice(-120), r.attentionAvg]);
      }
      if (r.calls.length) setCalls((c) => [...c, ...r.calls].slice(-12));
      if (r.interruption) present(r.interruption);
    }, 250);
    return () => clearInterval(iv);
  }, [phase, present]);

  useEffect(() => {
    engine.current?.setIntensity(intensity);
  }, [intensity]);
  useEffect(() => () => stopMedia(), []);
  useEffect(() => {
    if (!voice) silenceCoaches();
  }, [voice]);

  const visibleCalls = calls.filter((c) => now - c.t < CALL_MS);
  const speaking = card?.coachId ?? pendingCoach;
  const mm = Math.floor(now / 60000);
  const ss = Math.floor((now % 60000) / 1000).toString().padStart(2, "0");

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      {/* top bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b hairline px-5">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="text-sm font-medium">{m.label}</span>
          <span className="hidden text-xs text-faint md:inline">· {m.prompt}</span>
        </div>
        <div className="flex items-center gap-3">
          {phase === "live" && (
            <span className="tabular flex items-center gap-2 rounded-full border hairline px-3 py-1 text-xs">
              <span className="h-2 w-2 animate-pulse rounded-full bg-bad" /> {mm}:{ss}
            </span>
          )}
          <div className="hidden items-center rounded-full border hairline p-0.5 text-xs sm:flex">
            {(["gentle", "standard", "drill"] as Intensity[]).map((i) => (
              <button key={i} onClick={() => setIntensity(i)} className={clsx("rounded-full px-2.5 py-1 capitalize", intensity === i ? "bg-white/10" : "text-faint")}>{i}</button>
            ))}
          </div>
          <button onClick={() => setVoice((v) => !v)} className="rounded-full border hairline px-3 py-1 text-xs text-muted" aria-pressed={voice}>
            {voice ? "🔊 Voices on" : "🔇 Voices off"}
          </button>
          {phase === "live" ? (
            <Button variant="danger" className="!py-1.5" onClick={end}>End session</Button>
          ) : (
            <Button variant="ghost" className="!py-1.5" onClick={() => router.push("/boardroom")}>Leave</Button>
          )}
        </div>
      </header>

      {error && <div className="border-b border-bad/30 bg-bad/10 px-5 py-2 text-sm text-bad">{error}</div>}

      {/* room */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[260px_1fr_290px]">
        <aside className="glass hidden min-h-0 overflow-hidden rounded-2xl p-4 lg:block">
          <Earpiece calls={visibleCalls} />
          <div className="mt-6 border-t hairline pt-4">
            <div className="label mb-2">Board</div>
            <ul className="space-y-1.5 text-[12px] text-muted">
              {cfg.coaches.map((c) => (
                <li key={c} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: COACHES[c].color }} />
                  {COACHES[c].name} <span className="text-faint">· {COACHES[c].framework.split(/[.·→]/)[0].trim()}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <section className="relative min-h-[420px]">
          <BoardTable
            seated={cfg.coaches}
            speaking={speaking}
            moods={moods}
            you={
              <div className="flex flex-col items-center gap-1">
                <div className={clsx("relative overflow-hidden rounded-2xl border hairline bg-ink-2", cfg.camera ? "h-24 w-32" : "h-16 w-16 rounded-full")}>
                  <video ref={video} muted playsInline className={clsx("h-full w-full scale-x-[-1] object-cover", !cfg.camera && "hidden")} />
                  {!cfg.camera && <div className="breathe absolute inset-2 rounded-full bg-gradient-to-br from-[#7cc0ff] to-[#a78bfa]" />}
                </div>
                <span className="text-[11px] text-muted">You</span>
              </div>
            }
          />
          <div className="absolute inset-x-0 top-[44%] z-40 mx-auto max-w-xl px-4">
            <AnimatePresence>
              {pendingCoach && !card && (
                <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="glass mx-auto w-fit rounded-full px-4 py-2 text-sm">
                  <span style={{ color: COACHES[pendingCoach].color }}>{COACHES[pendingCoach].name.split(" ")[0]}</span> is cutting in…
                </motion.div>
              )}
            </AnimatePresence>
            <InterruptionCard it={card} />
          </div>

          <AnimatePresence>
            {phase !== "live" && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.02 }} className="absolute inset-0 z-50 flex items-center justify-center bg-ink-0/60 backdrop-blur-sm">
                {phase === "ready" && (
                  <div className="glass max-w-md rounded-3xl p-8 text-center">
                    <div className="label">Your brief</div>
                    <p className="mt-3 text-xl font-medium leading-snug tracking-tight">{m.prompt}</p>
                    <p className="mt-3 text-sm text-muted">{cfg.coaches.length} coaches and {cfg.audience.length} audience members are listening. {cfg.input === "demo" ? "A demo speaker will take the floor." : "Speak naturally; the board will interrupt when it matters."}</p>
                    <Button className="mt-6 h-11 w-full" onClick={begin}>{cfg.input === "demo" ? "Start demo" : "Start speaking"}</Button>
                  </div>
                )}
                {phase === "countdown" && (
                  <motion.div key={count} initial={{ scale: 1.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-8xl font-semibold tracking-tighter">{count}</motion.div>
                )}
                {phase === "ending" && <div className="text-center"><div className="text-2xl font-semibold tracking-tight">The board is deliberating…</div><div className="mt-2 text-sm text-muted">Building your replay</div></div>}
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        <aside className="glass hidden min-h-0 overflow-y-auto rounded-2xl p-4 lg:block">
          <AudiencePanel audience={audience} series={series} />
        </aside>
      </div>

      {/* dock */}
      <footer className="shrink-0 border-t hairline px-5 py-3">
        <div className="grid gap-3 lg:grid-cols-[1fr_1.4fr]">
          <div className="flex flex-col gap-2">
            <Waveform getLevel={() => level.current} getWave={cfg.input === "mic" ? () => mic.current?.wave ?? null : undefined} height={40} />
            <Transcript finalText={finalText} interim={interim} />
          </div>
          <LiveMeters s={snap} ideal={m.idealWpm} />
        </div>
      </footer>
    </div>
  );
}

export default function LivePage() {
  return (
    <Suspense fallback={<div className="p-10 text-muted">Preparing the room…</div>}>
      <Live />
    </Suspense>
  );
}
