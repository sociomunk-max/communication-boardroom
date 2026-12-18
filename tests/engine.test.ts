import { test } from "node:test";
import assert from "node:assert/strict";
import { SessionEngine } from "../src/lib/engine/session";
import { DEMO_PITCH, type DemoLine } from "../src/lib/demo";
import { detectPitch, pitchVariety } from "../src/lib/analysis/voice";
import { analyseChunk, judgeOpening } from "../src/lib/analysis/language";
import { localDebate } from "../src/lib/engine/debate";
import { deriveInsights } from "../src/lib/memory";
import { MODES } from "../src/lib/modes";
import type { Interruption, SessionRecord } from "../src/lib/types";

/** Drive the engine with a script in simulated time (no timers). */
function simulate(script: DemoLine[], mode: "investor-pitch" | "ted" = "investor-pitch") {
  const m = MODES[mode];
  const eng = new SessionEngine({ mode, coaches: m.coaches, audience: m.audience, intensity: "standard" });
  const interruptions: Interruption[] = [];
  const calls: string[] = [];
  const attention: number[] = [];
  let t = 500;
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const tickTo = (end: number, speaking: boolean, line: DemoLine) => {
    for (; t < end; t += 50) {
      const v = line.variety;
      const st = Math.sin(t / 380) * 6 * v + (rnd() - 0.5) * 9 * v;
      eng.ingestAudio({ t, rms: speaking ? 0.012 + line.energy * 0.12 : 0.003, pitch: speaking ? 165 * 2 ** (st / 12) : null, speaking });
      if (t % 250 === 0) {
        const r = eng.tick(t);
        if (r.interruption) interruptions.push(r.interruption);
        calls.push(...r.calls.map((c) => c.text));
        attention.push(r.attentionAvg);
      }
    }
  };
  for (const line of script) {
    const dur = (line.text.split(" ").length / line.wpm) * 60000;
    tickTo(t + dur, true, line);
    eng.ingestSpeech(line.text, t);
    tickTo(t + line.pauseAfterMs, false, line);
  }
  tickTo(t + 2000, false, script[script.length - 1]);
  return { eng, interruptions, calls, attention, record: eng.finish(t) };
}

test("pitch detector finds the fundamental of a voiced tone", () => {
  const sr = 48000;
  const buf = new Float32Array(2048);
  for (let i = 0; i < buf.length; i++) buf[i] = 0.3 * Math.sin((2 * Math.PI * 180 * i) / sr) + 0.1 * Math.sin((2 * Math.PI * 360 * i) / sr);
  const hz = detectPitch(buf, sr)!;
  assert.ok(Math.abs(hz - 180) < 4, `expected ~180Hz, got ${hz}`);
  assert.equal(detectPitch(new Float32Array(2048), sr), null);
});

test("pitch variety separates monotone from expressive voices", () => {
  const flat = Array.from({ length: 100 }, (_, i) => 160 + (i % 3));
  const lively = Array.from({ length: 100 }, (_, i) => 160 * 2 ** ((Math.sin(i / 4) * 6) / 12));
  assert.ok(pitchVariety(flat) < 0.1);
  assert.ok(pitchVariety(lively) > 0.4);
});

test("language analyser fires the right signals", () => {
  const a = analyseChunk("Um I think our budget is pretty tight so we're flexible");
  assert.ok(a.signals.filler && a.signals.hedge && a.signals.overshare);
  const b = analyseChunk("Three years ago I watched my mother wait eleven hours, one of 140 million people");
  assert.ok(b.signals.story && b.signals.data);
  assert.equal(judgeOpening("So um hi everyone my name is Alex and today".split(" ")).weak, true);
  assert.equal(judgeOpening("Have you ever waited eleven hours for someone you love".split(" ")).weak, false);
});

test("live session: coaches interrupt intelligently and the room reacts", () => {
  const { interruptions, calls, attention, record } = simulate(DEMO_PITCH);
  const ids = interruptions.map((i) => i.triggerId);
  assert.ok(ids.includes("present.weak-open"), `weak opening flagged: ${ids}`);
  assert.ok(ids.includes("neg.overshare") || calls.includes("Hold information"), "negotiator catches leaked leverage");
  // The moderator keeps interruptions spaced: never two within the standard gap (praise gets 0.7x).
  for (let i = 1; i < interruptions.length; i++) assert.ok(interruptions[i].t - interruptions[i - 1].t >= 15000 * 0.7 - 1);
  // Distinct coaches get the floor, not just one.
  assert.ok(new Set(interruptions.map((i) => i.coachId)).size >= 3, `coaches: ${interruptions.map((i) => i.coachId)}`);
  // Attention recovers when the speaker switches to a story.
  const third = Math.floor(attention.length / 3);
  const early = Math.min(...attention.slice(0, third * 1.2));
  const late = attention.slice(-third).reduce((a, b) => a + b, 0) / third;
  assert.ok(late > early + 5, `attention early min ${early.toFixed(1)} → late avg ${late.toFixed(1)}`);
  // A full record with all 12 metrics and a timeline.
  assert.equal(Object.keys(record.metrics).length, 12);
  for (const v of Object.values(record.metrics)) assert.ok(v >= 3 && v <= 99);
  assert.ok(record.timeline.some((e) => e.label === "Weak opening"));
  assert.ok(record.timeline.some((e) => e.label === "First story"));
  assert.equal(record.debrief.length, MODES["investor-pitch"].coaches.length);
});

test("debate: every seated coach takes a different position and the moderator summarises", () => {
  const seated = MODES.ted.coaches;
  const d = localDebate("How should I open my talk?", seated, "ted");
  const openings = d.turns.filter((t) => t.kind === "opening");
  assert.equal(openings.length, seated.length);
  assert.equal(new Set(openings.map((o) => o.text)).size, seated.length);
  assert.ok(d.turns.some((t) => t.kind === "rebuttal"));
  assert.ok(d.agreements.length >= 2 && d.recommendation.length > 20);
});

test("memory: insights, habits and improvement across sessions", () => {
  const recs: SessionRecord[] = [];
  for (let i = 0; i < 4; i++) {
    const r = simulate(i < 2 ? DEMO_PITCH.slice(0, 4).concat(DEMO_PITCH.slice(0, 3)) : DEMO_PITCH.slice(4)).record;
    r.createdAt = Date.now() - (4 - i) * 86400000;
    recs.push(r);
  }
  const ins = deriveInsights(recs);
  assert.equal(ins.sessionCount, 4);
  assert.ok(ins.commonMistakes.length > 0);
  assert.ok(ins.mostImproved[0].delta > 0, "later sessions improve");
  assert.ok(Object.keys(ins.habits).length > 0);
  assert.equal(ins.trends.length, 4);
});
