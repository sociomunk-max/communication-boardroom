"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { COACHES, COACH_IDS } from "@/lib/coaches";
import { MODES, MODE_IDS } from "@/lib/modes";
import type { CoachId, Interruption } from "@/lib/types";
import { BoardTable } from "@/components/boardroom/BoardTable";
import { InterruptionCard } from "@/components/boardroom/InterruptionCard";
import { Avatar } from "@/components/boardroom/Avatar";
import { Button, Glass } from "@/components/ui/primitives";
import { PLANS } from "@/lib/pricing";

const HERO_SEATS: CoachId[] = ["storyteller", "presenter", "negotiator", "leader", "charisma"];
const HERO_LINES: { coachId: CoachId; lines: string[]; polarity: "fix" | "praise" }[] = [
  { coachId: "storyteller", lines: ["Stop.", "You're explaining instead of creating curiosity."], polarity: "fix" },
  { coachId: "presenter", lines: ["That opening is weak.", "You've not created tension."], polarity: "fix" },
  { coachId: "negotiator", lines: ["You're giving away information too early."], polarity: "fix" },
  { coachId: "leader", lines: ["You sound informative.", "Not inspiring."], polarity: "fix" },
  { coachId: "charisma", lines: ["Beautiful pause.", "You owned that silence."], polarity: "praise" },
];
const CALLS = ["Slow down", "Pause", "Great story", "Ask a question", "Lower your pitch", "Excellent transition", "You're losing attention"];

function HeroRoom() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => setI((x) => x + 1), 3600);
    return () => clearInterval(iv);
  }, []);
  const h = HERO_LINES[i % HERO_LINES.length];
  const it: Interruption = { id: `hero${i}`, coachId: h.coachId, t: 0, lines: h.lines, triggerId: "", severity: 3, polarity: h.polarity, source: "engine" };
  return (
    <div className="relative h-[460px] w-full">
      <BoardTable seated={HERO_SEATS} speaking={h.coachId} moods={{ [h.coachId]: h.polarity }} />
      <div className="absolute inset-x-0 top-[46%] z-30 mx-auto max-w-md px-6"><InterruptionCard it={it} /></div>
      <motion.div key={`c${i}`} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} className="glass absolute bottom-16 left-2 z-30 rounded-xl px-3.5 py-2 text-sm font-medium">
        <span className="mr-2 text-[10px] text-accent">◆</span>{CALLS[i % CALLS.length]}
      </motion.div>
      <motion.div key={`a${i}`} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="glass absolute bottom-24 right-2 z-30 rounded-xl px-3.5 py-2 text-[12px]">
        📈 Investor · <span className="text-muted">{["Skeptical", "Interested", "Inspired", "Confused", "Excited"][i % 5]}</span>
      </motion.div>
    </div>
  );
}

const FEATURES = [
  { k: "Live Coach Mode", t: "Coaches who interrupt, intelligently.", d: "Eight expert agents listen to every word, pause and pitch. A moderator decides who speaks and when: one voice at a time, at a breath, only when it matters." },
  { k: "The Earpiece", t: "Your race engineer, in real time.", d: "Slow down. Pause. Great story. Short radio calls arrive the instant they're useful, and vanish before they're noise." },
  { k: "AI Audience", t: "Watch attention rise and fall.", d: "An investor, a CEO, a student, an engineer. Each reacts differently, live: interested, confused, skeptical, inspired, bored." },
  { k: "Debate Mode", t: "Experts who disagree.", d: "Story or statistic? Each coach is an independent agent with its own framework. They argue it out, then the moderator shows you the consensus and the split." },
  { k: "Replay", t: "Every second, analysed.", d: "A full timeline of what worked and what didn't, attention over time, twelve scored dimensions and a written debrief from every coach." },
  { k: "Long-term memory", t: "Coaching that knows you.", d: "Your habits, your best techniques, your confidence over months. Recurring mistakes get flagged sooner; every session is more personal than the last." },
];

export default function Landing() {
  return (
    <main>
      {/* Hero */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-6 pb-16 pt-14 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="label">Real-time communication coaching</motion.div>
          <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="mt-4 text-5xl font-semibold leading-[1.02] tracking-tighter md:text-6xl">
            Eight world-class coaches.<br />One table.<br /><span className="bg-gradient-to-r from-[#7cc0ff] to-[#a78bfa] bg-clip-text text-transparent">Every word you say.</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mt-6 max-w-lg text-lg text-muted">
            Step into The Communication Boardroom. Speak, and a table of AI coaches listens, interrupts, argues with each other and makes you a better communicator in real time.
          </motion.p>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mt-8 flex flex-wrap gap-3">
            <Link href="/boardroom"><Button className="h-12 px-7 text-base">Enter the Boardroom</Button></Link>
            <Link href="/boardroom/live?mode=investor-pitch&input=demo&voice=1"><Button variant="ghost" className="h-12 px-7 text-base">▶ Watch a live demo</Button></Link>
          </motion.div>
          <p className="mt-4 text-[12px] text-faint">Free to try. Runs in your browser. No sign-up for your first session.</p>
        </div>
        <HeroRoom />
      </section>

      {/* Not a chatbot */}
      <section className="border-y hairline bg-white/[0.015]">
        <div className="mx-auto grid max-w-7xl gap-8 px-6 py-14 md:grid-cols-3">
          {[["Not a chatbot.", "You don't type to it. You speak, and it coaches you while you're still speaking."], ["Not one voice.", "Eight independent coaches with different philosophies, memories and opinions."], ["Not after the fact.", "Feedback lands in the moment, like an engineer in a driver's ear at 300 km/h."]].map(([a, b]) => (
            <div key={a}><div className="text-xl font-semibold tracking-tight">{a}</div><p className="mt-2 text-muted">{b}</p></div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <motion.div key={f.k} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }}>
              <Glass className="h-full p-6">
                <div className="label text-accent">{f.k}</div>
                <div className="mt-3 text-xl font-semibold tracking-tight">{f.t}</div>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{f.d}</p>
              </Glass>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Coaches */}
      <section className="mx-auto max-w-7xl px-6 pb-20">
        <div className="label">The board</div>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight">No two coaches sound alike.</h2>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {COACH_IDS.map((id) => (
            <Glass key={id} className="p-5">
              <Avatar id={id} size={44} />
              <div className="mt-3 text-sm font-medium">{COACHES[id].name}</div>
              <div className="text-[12px]" style={{ color: COACHES[id].color }}>{COACHES[id].title}</div>
              <p className="mt-2 text-[13px] italic text-text/80">“{COACHES[id].philosophy}”</p>
            </Glass>
          ))}
        </div>
      </section>

      {/* Modes */}
      <section className="border-y hairline bg-white/[0.015]">
        <div className="mx-auto max-w-7xl px-6 py-14">
          <div className="label">Twelve rooms</div>
          <div className="mt-5 flex flex-wrap gap-2">
            {MODE_IDS.map((m) => (
              <Link key={m} href="/boardroom" className="glass rounded-full px-4 py-2 text-sm text-text/85 transition hover:text-text">
                <span className="mr-2 text-accent">{MODES[m].icon}</span>{MODES[m].label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-7xl px-6 py-20">
        <div className="text-center">
          <div className="label">Pricing</div>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">Cheaper than one hour with a human coach.</h2>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((p) => (
            <Glass key={p.id} className={p.highlight ? "relative p-6 !border-white/30" : "p-6"}>
              {p.highlight && <span className="absolute -top-2.5 left-6 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-black">MOST POPULAR</span>}
              <div className="text-sm font-medium">{p.name}</div>
              <div className="mt-3 flex items-baseline gap-1"><span className="text-4xl font-semibold tracking-tight">{p.price}</span><span className="text-sm text-faint">{p.per}</span></div>
              <p className="mt-2 text-[13px] text-muted">{p.blurb}</p>
              <ul className="mt-5 space-y-2 text-[13px]">{p.features.map((f) => <li key={f} className="flex gap-2"><span className="text-good">✓</span>{f}</li>)}</ul>
              <Link href="/boardroom"><Button variant={p.highlight ? "primary" : "ghost"} className="mt-6 w-full">{p.cta}</Button></Link>
            </Glass>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-6 pb-24 text-center">
        <h2 className="text-4xl font-semibold tracking-tight">The best communicators practise.<br />Now you have a board.</h2>
        <Link href="/boardroom"><Button className="mt-8 h-12 px-8 text-base">Enter the Boardroom</Button></Link>
      </section>

      <footer className="border-t hairline py-8 text-center text-[12px] text-faint">The Communication Boardroom · Practise anything. Fear nothing.</footer>
    </main>
  );
}
