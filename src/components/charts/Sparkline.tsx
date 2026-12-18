"use client";
/** Single-series live sparkline (attention). One hue, no legend, recessive baseline. */
export function Sparkline({ values, height = 40, max = 100 }: { values: number[]; height?: number; max?: number }) {
  const w = 240;
  const v = values.slice(-90);
  if (v.length < 2) return <div style={{ height }} className="rounded-md bg-white/[0.02]" />;
  const pts = v.map((y, i) => [(i / (v.length - 1)) * w, height - 2 - (y / max) * (height - 4)] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="w-full" style={{ height }} preserveAspectRatio="none" role="img" aria-label={`Attention ${Math.round(v[v.length - 1])}`}>
      <defs>
        <linearGradient id="spk" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#338ced" stopOpacity="0.28" />
          <stop offset="1" stopColor="#338ced" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" x2={w} y1={height - 2 - 0.5 * (height - 4)} y2={height - 2 - 0.5 * (height - 4)} stroke="rgba(255,255,255,0.08)" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
      <path d={`${d}L${w},${height}L0,${height}Z`} fill="url(#spk)" />
      <path d={d} fill="none" stroke="#338ced" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}
