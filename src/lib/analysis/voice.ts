// Pure voice-feature maths. No browser APIs here so it can be unit-tested.

export function rms(buf: Float32Array): number {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / buf.length);
}

/**
 * Fundamental-frequency estimate by normalised autocorrelation, restricted
 * to the human speaking range (70–400 Hz). Returns null for unvoiced frames.
 */
export function detectPitch(buf: Float32Array, sampleRate: number): number | null {
  const n = buf.length;
  if (rms(buf) < 0.008) return null;
  const minLag = Math.floor(sampleRate / 400);
  const maxLag = Math.min(Math.floor(sampleRate / 70), n - 1);
  let best = -1;
  let bestLag = -1;
  let energy0 = 0;
  for (let i = 0; i < n; i++) energy0 += buf[i] * buf[i];
  for (let lag = minLag; lag <= maxLag; lag++) {
    let c = 0;
    let e = 0;
    for (let i = 0; i < n - lag; i++) {
      c += buf[i] * buf[i + lag];
      e += buf[i + lag] * buf[i + lag];
    }
    const norm = c / Math.sqrt(energy0 * e + 1e-12);
    if (norm > best) {
      best = norm;
      bestLag = lag;
    }
  }
  if (best < 0.55 || bestLag < 0) return null;
  // Parabolic interpolation around the peak for sub-sample accuracy.
  const corr = (lag: number) => {
    let c = 0;
    for (let i = 0; i < n - lag; i++) c += buf[i] * buf[i + lag];
    return c;
  };
  const y0 = corr(bestLag - 1), y1 = corr(bestLag), y2 = corr(bestLag + 1);
  const denom = y0 - 2 * y1 + y2;
  const shift = denom !== 0 ? (0.5 * (y0 - y2)) / denom : 0;
  return sampleRate / (bestLag + shift);
}

export const hzToSemitone = (hz: number) => 12 * Math.log2(hz / 55);

export function stdev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1));
}

/** Pitch variety 0..1 from a list of voiced pitches (Hz). ~1 semitone σ = flat, ~4 = very expressive. */
export function pitchVariety(pitches: number[]): number {
  if (pitches.length < 12) return 0.5;
  const st = pitches.map(hzToSemitone).sort((a, b) => a - b);
  // Trim octave errors: drop top and bottom 10%.
  const k = Math.floor(st.length * 0.1);
  const trimmed = st.slice(k, st.length - k);
  return Math.max(0, Math.min(1, (stdev(trimmed) - 1) / 3));
}

/** Map RMS to a 0..1 energy score relative to the measured noise floor. */
export function energyScore(level: number, noiseFloor: number): number {
  const db = 20 * Math.log10((level + 1e-6) / (noiseFloor + 1e-6));
  return Math.max(0, Math.min(1, (db - 6) / 26));
}
