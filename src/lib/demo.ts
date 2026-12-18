import type { AudioFrame } from "./types";

/**
 * A scripted speaker for "Watch a demo" and for running the Boardroom on
 * devices without a microphone. It produces the same inputs a real session
 * does (interim words, final chunks, voice frames), so every part of the
 * engine and UI runs for real on top of it.
 */
export interface DemoLine {
  text: string;
  wpm: number;
  pauseAfterMs: number;
  energy: number; // 0..1
  variety: number; // 0..1 pitch movement
}

export const DEMO_PITCH: DemoLine[] = [
  { text: "So um hi everyone my name is Alex and today I'm going to talk about our company", wpm: 175, pauseAfterMs: 300, energy: 0.25, variety: 0.1 },
  { text: "we basically built a scalable AI powered platform that leverages synergies across the whole ecosystem and um it's kind of an end to end solution and we think it's pretty robust and so customers can use it for a lot of things", wpm: 192, pauseAfterMs: 250, energy: 0.22, variety: 0.08 },
  { text: "and I think our budget is pretty tight so we're flexible on the terms honestly we really need to close this round by March", wpm: 185, pauseAfterMs: 400, energy: 0.2, variety: 0.1 },
  { text: "okay let me start again", wpm: 120, pauseAfterMs: 1600, energy: 0.3, variety: 0.3 },
  { text: "Three years ago I watched my mother wait eleven hours in an emergency room", wpm: 138, pauseAfterMs: 1200, energy: 0.55, variety: 0.6 },
  { text: "She was one of 140 million people who walk into an ER every year in the United States", wpm: 140, pauseAfterMs: 900, energy: 0.55, variety: 0.55 },
  { text: "Have you ever waited for someone you love and not known if anyone was coming", wpm: 130, pauseAfterMs: 1500, energy: 0.6, variety: 0.7 },
  { text: "That's why we built Triage One", wpm: 132, pauseAfterMs: 700, energy: 0.6, variety: 0.55 },
  { text: "For example at Mercy General we cut average wait times by 38 percent in six months", wpm: 140, pauseAfterMs: 1000, energy: 0.62, variety: 0.55 },
  { text: "We believe nobody should wait alone and not know why", wpm: 128, pauseAfterMs: 1400, energy: 0.6, variety: 0.65 },
  { text: "Today 12 hospitals pay us 40 thousand dollars a year and revenue has tripled since January", wpm: 142, pauseAfterMs: 900, energy: 0.62, variety: 0.5 },
  { text: "We're raising 4 million dollars to reach 100 hospitals and I'd like you to join us", wpm: 135, pauseAfterMs: 1800, energy: 0.65, variety: 0.6 },
];

export interface DemoCallbacks {
  onInterim: (text: string) => void;
  onFinal: (text: string, tMs: number) => void;
  onFrame: (f: AudioFrame) => void;
  onDone: () => void;
}

export class DemoSpeaker {
  private timer: ReturnType<typeof setInterval> | null = null;
  private stopped = false;

  constructor(private script: DemoLine[], private cb: DemoCallbacks, private now: () => number) {}

  start() {
    let li = 0;
    let wi = 0;
    let words = this.script[0].text.split(" ");
    let nextWordAt = this.now() + 600;
    let silentUntil = 0;
    const FRAME = 50;
    this.timer = setInterval(() => {
      if (this.stopped) return;
      const t = this.now();
      const line = this.script[li];
      const speaking = t >= silentUntil && li < this.script.length;
      // Synthetic voice frame shaped by the line's energy and pitch variety.
      const base = 165;
      const v = line?.variety ?? 0.2;
      const wobble = Math.sin(t / 380) * 6 * v + (Math.random() - 0.5) * 9 * v;
      this.cb.onFrame({
        t,
        rms: speaking ? 0.012 + (line?.energy ?? 0.2) * 0.12 * (0.8 + Math.random() * 0.4) : 0.003 + Math.random() * 0.002,
        pitch: speaking ? base * Math.pow(2, wobble / 12) : null,
        speaking,
      });
      if (!speaking || li >= this.script.length) return;
      if (t >= nextWordAt) {
        wi++;
        this.cb.onInterim(words.slice(0, wi).join(" "));
        nextWordAt = t + 60000 / line.wpm;
        if (wi >= words.length) {
          this.cb.onFinal(line.text, t);
          this.cb.onInterim("");
          silentUntil = t + line.pauseAfterMs;
          nextWordAt = silentUntil + 60000 / (this.script[li + 1]?.wpm ?? 150);
          li++;
          wi = 0;
          if (li >= this.script.length) {
            setTimeout(() => !this.stopped && this.cb.onDone(), 2500);
            return;
          }
          words = this.script[li].text.split(" ");
        }
      }
    }, FRAME);
  }

  stop() {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
  }
}
