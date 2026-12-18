"use client";
import { useEffect, useMemo, useRef, useState } from "react";

export interface Marker {
  t: number;
  label: string;
  kind: "fix" | "praise" | "attention-drop" | "attention-peak" | "milestone";
}

const MARK = {
  fix: { color: "#f87171", shape: "tri" },
  "attention-drop": { color: "#f87171", shape: "tri" },
  praise: { color: "#34d399", shape: "dot" },
  "attention-peak": { color: "#34d399", shape: "dot" },
  milestone: { color: "#efefef", shape: "dia" },
} as const;

/**
 * Single-series line chart with a hover crosshair + tooltip, optional event
 * markers (shape + colour, never colour alone), recessive grid, one y-axis.
 */
export function LineChart({
  points,
  markers = [],
  height = 200,
  yMax = 100,
  yMin = 0,
  formatX,
  formatY = (v) => `${Math.round(v)}`,
  label,
  playhead,
  onPick,
}: {
  points: { t: number; v: number }[];
  markers?: Marker[];
  height?: number;
  yMax?: number;
  yMin?: number;
  formatX: (t: number) => string;
  formatY?: (v: number) => string;
  label: string;
  playhead?: number;
  onPick?: (t: number) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(800);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const pad = { l: 34, r: 12, t: 14, b: 24 };
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const t0 = points[0]?.t ?? 0;
  const t1 = Math.max(t0 + 1, points[points.length - 1]?.t ?? 1);
  const x = (t: number) => pad.l + ((t - t0) / (t1 - t0)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - yMin) / (yMax - yMin)) * (height - pad.t - pad.b);
  const d = useMemo(() => points.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(""), [points, height, W]);
  const ticks = [yMin, (yMin + yMax) / 2, yMax];
  const nearest = (t: number) => points.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a), points[0]);

  const move = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const t = t0 + ((px - pad.l) / (W - pad.l - pad.r)) * (t1 - t0);
    setHover(Math.max(t0, Math.min(t1, t)));
  };
  const hp = hover !== null && points.length ? nearest(hover) : null;
  const hm = hover !== null ? markers.find((m) => Math.abs(x(m.t) - x(hover)) < 10) : undefined;

  if (points.length < 2) return <div ref={wrap} className="flex items-center justify-center text-sm text-faint" style={{ height }}>Not enough data yet</div>;

  return (
    <div ref={wrap} className="relative">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${height}`}
        className="w-full touch-none select-none"
        style={{ height }}
        role="img"
        aria-label={label}
        onPointerMove={move}
        onPointerLeave={() => setHover(null)}
        onClick={() => hover !== null && onPick?.(hover)}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="rgba(255,255,255,0.06)" />
            <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" fontSize="10" fill="#6b6f78">{formatY(v)}</text>
          </g>
        ))}
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <text key={f} x={pad.l + f * (W - pad.l - pad.r)} y={height - 6} textAnchor={f === 0 ? "start" : f === 1 ? "end" : "middle"} fontSize="10" fill="#6b6f78">
            {formatX(t0 + f * (t1 - t0))}
          </text>
        ))}
        <path d={`${d}L${x(t1)},${y(yMin)}L${x(t0)},${y(yMin)}Z`} fill="#338ced" opacity="0.08" />
        <path d={d} fill="none" stroke="#338ced" strokeWidth="2" strokeLinejoin="round" />
        {markers.map((m, i) => {
          const s = MARK[m.kind];
          const mx = x(m.t);
          const my = y(nearest(m.t)?.v ?? 50);
          return (
            <g key={i} transform={`translate(${mx},${my})`}>
              <circle r="9" fill="#0b0d12" />
              {s.shape === "tri" && <path d="M0,-5 L5,4 L-5,4 Z" fill={s.color} />}
              {s.shape === "dot" && <circle r="4.5" fill={s.color} />}
              {s.shape === "dia" && <path d="M0,-5 L5,0 L0,5 L-5,0 Z" fill={s.color} />}
            </g>
          );
        })}
        {playhead !== undefined && <line x1={x(playhead)} x2={x(playhead)} y1={pad.t} y2={height - pad.b} stroke="#efefef" strokeWidth="1.5" />}
        {hp && (
          <g>
            <line x1={x(hp.t)} x2={x(hp.t)} y1={pad.t} y2={height - pad.b} stroke="rgba(255,255,255,0.35)" strokeDasharray="3 3" />
            <circle cx={x(hp.t)} cy={y(hp.v)} r="4.5" fill="#338ced" stroke="#0b0d12" strokeWidth="2" />
          </g>
        )}
      </svg>
      {hp && (
        <div
          className="glass pointer-events-none absolute top-0 z-10 rounded-lg px-2.5 py-1.5 text-[11px]"
          style={{ left: `${(x(hp.t) / W) * 100}%`, transform: `translateX(${x(hp.t) > W * 0.7 ? "-105%" : "8px"})` }}
        >
          <div className="text-faint">{formatX(hp.t)}</div>
          <div className="tabular font-medium">{formatY(hp.v)}</div>
          {hm && <div className="mt-0.5 max-w-[180px] text-text/80">{hm.label}</div>}
        </div>
      )}
    </div>
  );
}
