"use client";
import { useEffect, useRef } from "react";

/** Live voice waveform. Reads the mic buffer when present, otherwise synthesises one from level. */
export function Waveform({ getWave, getLevel, color = "#7cc0ff", height = 56 }: { getWave?: () => Float32Array | null; getLevel: () => number; color?: string; height?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext("2d")!;
    let raf = 0;
    let phase = 0;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const wave = getWave?.();
      const lvl = getLevel();
      const bars = 64;
      const bw = w / bars;
      phase += 0.12;
      for (let i = 0; i < bars; i++) {
        let a: number;
        if (wave && wave.length) a = Math.min(1, Math.abs(wave[Math.floor((i / bars) * wave.length)]) * 6);
        else a = lvl * (0.35 + 0.65 * Math.abs(Math.sin(i * 0.45 + phase) * Math.cos(i * 0.13 - phase * 0.7)));
        const bh = Math.max(2, a * (h - 6));
        const x = i * bw + bw * 0.25;
        const centre = 1 - Math.abs(i - bars / 2) / (bars / 2);
        g.fillStyle = color;
        g.globalAlpha = 0.25 + 0.75 * centre;
        g.beginPath();
        g.roundRect(x, (h - bh) / 2, Math.max(1.5, bw * 0.5), bh, 2);
        g.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [getWave, getLevel, color]);
  return <canvas ref={ref} className="w-full" style={{ height }} aria-hidden />;
}
