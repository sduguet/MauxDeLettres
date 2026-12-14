/** Graphiques SVG maison : courbe et barres horizontales. Le chiffre clé est toujours écrit à côté. */
import { useId, useState } from 'react';
import { shortDate } from '../lib/dates';

export interface Point {
  date: string;
  value: number;
}

export function LineChart({
  points,
  unit = '',
  min,
  max,
  height = 200,
  label,

}: {
  points: Point[];
  unit?: string;
  min?: number;
  max?: number;
  height?: number;
  label: string;


}) {
  const [hover, setHover] = useState<number | null>(null);
  const id = useId();
  const W = 560;
  const H = height;
  const pad = { l: 44, r: 16, t: 14, b: 28 };
  const vals = points.map((p) => p.value);
  const lo = min ?? Math.floor(Math.min(...vals) * 0.95);
  const hi = max ?? Math.ceil(Math.max(...vals) * 1.05);
  const span = hi - lo || 1;
  const x = (i: number) => pad.l + (points.length === 1 ? (W - pad.l - pad.r) / 2 : (i / (points.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - (v - lo) / span) * (H - pad.t - pad.b);
  const ticks = [lo, lo + span / 2, hi].map((v) => Math.round(v));
  // Moyenne mobile sur 5 points, pour lisser.
  const smooth = points.map((_, i) => {
    const w = points.slice(Math.max(0, i - 4), i + 1);
    return w.reduce((s, p) => s + p.value, 0) / w.length;
  });
  const path = (arr: number[]) => arr.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <figure className="mdl-chart" aria-labelledby={id}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-hidden className="mdl-chart__svg" onMouseLeave={() => setHover(null)}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="mdl-chart__grid" />
            <text x={pad.l - 8} y={y(t) + 5} textAnchor="end" className="mdl-chart__axis">
              {t}
              {unit}
            </text>
          </g>
        ))}
        {points.length > 0 && (
          <>
            <text x={pad.l} y={H - 6} className="mdl-chart__axis">
              {shortDate(points[0].date)}
            </text>
            <text x={W - pad.r} y={H - 6} textAnchor="end" className="mdl-chart__axis">
              {shortDate(points[points.length - 1].date)}
            </text>
          </>
        )}
        {points.length > 4 && <path d={path(smooth)} className="mdl-chart__smooth" />}
        <path d={path(vals)} className="mdl-chart__line" />
        {points.map((p, i) => (
          <g key={i} onMouseEnter={() => setHover(i)}>
            <rect x={x(i) - 10} y={pad.t} width={20} height={H - pad.t - pad.b} fill="transparent" />
            <circle cx={x(i)} cy={y(p.value)} r={hover === i ? 6 : 4} className="mdl-chart__dot" />
          </g>
        ))}
        {hover !== null && (
          <g className="mdl-chart__tip">
            <rect x={Math.min(W - 130, Math.max(0, x(hover) - 60))} y={Math.max(0, y(points[hover].value) - 40)} width={120} height={28} rx={6} />
            <text x={Math.min(W - 70, Math.max(60, x(hover)))} y={Math.max(19, y(points[hover].value) - 21)} textAnchor="middle">
              {shortDate(points[hover].date)} : {Math.round(points[hover].value * 10) / 10}
              {unit}
            </text>
          </g>
        )}
      </svg>
      <figcaption id={id} className="sr-only">
        {label}
      </figcaption>
      <table className="sr-only">
        <tbody>
          {points.map((p, i) => (
            <tr key={i}>
              <td>{shortDate(p.date)}</td>
              <td>
                {Math.round(p.value * 10) / 10}
                {unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function HBars({ rows }: { rows: { label: string; value: number; detail?: string }[] }) {
  return (
    <ul className="mdl-hbars">
      {rows.map((r) => (
        <li key={r.label} className="mdl-hbars__row">
          <span className="mdl-hbars__label">{r.label}</span>
          <span className="mdl-hbars__track" aria-hidden>
            <span className="mdl-hbars__fill" style={{ width: `${Math.max(0, Math.min(100, r.value))}%` }} />
          </span>
          <span className="mdl-hbars__value">
            {Math.round(r.value)} %{r.detail && <span className="mdl-hint"> {r.detail}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Regroupe des valeurs par jour (moyenne). */
export function byDay<T>(items: T[], date: (t: T) => string, value: (t: T) => number): Point[] {
  const m = new Map<string, { s: number; n: number }>();
  for (const it of items) {
    const d = date(it);
    const cur = m.get(d) ?? { s: 0, n: 0 };
    m.set(d, { s: cur.s + value(it), n: cur.n + 1 });
  }
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([d, { s, n }]) => ({ date: d, value: s / n }));
}
