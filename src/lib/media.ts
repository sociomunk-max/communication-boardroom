"use client";
// Browser media adapters: microphone analysis, speech recognition, camera
// motion and text-to-speech. Each degrades gracefully when unsupported.

import { detectPitch, rms } from "./analysis/voice";
import { COACHES } from "./coaches";
import type { AudioFrame, CoachId } from "./types";

// ───────────────────────── Microphone ─────────────────────────
export class MicAnalyser {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private stream: MediaStream | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private buf = new Float32Array(2048);
  private floor = 0.01;
  readonly wave = new Float32Array(128);

  async start(onFrame: (f: AudioFrame) => void, now: () => number) {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
    const src = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    src.connect(this.analyser);
    this.timer = setInterval(() => {
      if (!this.analyser || !this.ctx) return;
      this.analyser.getFloatTimeDomainData(this.buf);
      const level = rms(this.buf);
      for (let i = 0; i < this.wave.length; i++) this.wave[i] = this.buf[i * 16];
      const speaking = level > Math.max(0.012, this.floor * 2.6);
      if (!speaking) this.floor = this.floor * 0.97 + level * 0.03;
      onFrame({ t: now(), rms: level, pitch: speaking ? detectPitch(this.buf, this.ctx.sampleRate) : null, speaking });
    }, 50);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close().catch(() => {});
  }
}

// ───────────────────────── Speech recognition ─────────────────────────
type SR = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

export function speechRecognitionSupported() {
  if (typeof window === "undefined") return false;
  return "SpeechRecognition" in window || "webkitSpeechRecognition" in window;
}

export class Recogniser {
  private rec: SR | null = null;
  private running = false;

  start(cb: { onInterim: (t: string) => void; onFinal: (t: string) => void; onError: (e: string) => void }, lang = "en-US") {
    const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const Ctor = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!Ctor) return cb.onError("unsupported");
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = lang;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) cb.onFinal(r[0].transcript);
        else interim += r[0].transcript;
      }
      cb.onInterim(interim);
    };
    rec.onerror = (e) => {
      if (e.error !== "no-speech" && e.error !== "aborted") cb.onError(e.error);
    };
    // Chrome ends recognition after silences; keep it alive for the session.
    rec.onend = () => {
      if (this.running) {
        try {
          rec.start();
        } catch {
          /* already started */
        }
      }
    };
    this.rec = rec;
    this.running = true;
    rec.start();
  }

  stop() {
    this.running = false;
    try {
      this.rec?.stop();
    } catch {
      /* noop */
    }
  }
}

// ───────────────────────── Camera motion ─────────────────────────
export class CameraMotion {
  private stream: MediaStream | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private prev: Uint8ClampedArray | null = null;

  async start(video: HTMLVideoElement, onMotion: (m: number) => void) {
    this.stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240, facingMode: "user" } });
    video.srcObject = this.stream;
    await video.play().catch(() => {});
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 48;
    const g = canvas.getContext("2d", { willReadFrequently: true })!;
    this.timer = setInterval(() => {
      g.drawImage(video, 0, 0, 64, 48);
      const d = g.getImageData(0, 0, 64, 48).data;
      if (this.prev) {
        let diff = 0;
        for (let i = 0; i < d.length; i += 4) diff += Math.abs(d[i] - this.prev[i]) + Math.abs(d[i + 1] - this.prev[i + 1]);
        const norm = diff / (64 * 48 * 2 * 255);
        onMotion(Math.min(1, norm * 12));
      }
      this.prev = new Uint8ClampedArray(d);
    }, 250);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.stream?.getTracks().forEach((t) => t.stop());
  }
}

// ───────────────────────── Coach voices (TTS) ─────────────────────────
let voicesCache: SpeechSynthesisVoice[] = [];
function voices() {
  if (typeof window === "undefined" || !window.speechSynthesis) return [];
  if (!voicesCache.length) voicesCache = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
  return voicesCache;
}
if (typeof window !== "undefined" && window.speechSynthesis) {
  window.speechSynthesis.onvoiceschanged = () => {
    voicesCache = [];
    voices();
  };
}

export function speakAs(coachId: CoachId | "moderator", text: string, onEnd?: () => void) {
  if (typeof window === "undefined" || !window.speechSynthesis) return onEnd?.();
  const synth = window.speechSynthesis;
  const u = new SpeechSynthesisUtterance(text);
  const vs = voices();
  if (coachId === "moderator") {
    u.pitch = 1;
    u.rate = 1;
  } else {
    const c = COACHES[coachId];
    u.pitch = c.voice.pitch;
    u.rate = c.voice.rate;
    const hinted = c.voice.voiceHint.map((h) => vs.find((v) => v.name.includes(h))).find(Boolean);
    // Fall back to a deterministic, distinct voice per coach.
    u.voice = hinted || vs[Object.keys(COACHES).indexOf(coachId) % Math.max(1, vs.length)] || null;
  }
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  synth.speak(u);
}

export function silenceCoaches() {
  if (typeof window !== "undefined") window.speechSynthesis?.cancel();
}
