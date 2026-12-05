'use client';
import { useMemo, useState } from 'react';
import type { DashboardData } from '@/lib/ui-types';

export function chartDays(data: DashboardData['chart'], timezone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (name: string) => Number(parts.find((p) => p.type === name)?.value);
  const today = Date.UTC(part('year'), part('month') - 1, part('day'));
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today - (6 - i) * 86400000);
    const day = date.toISOString().slice(0, 10);
    const found = data.find((row) => row.day === day);
    return {
      day,
      label: new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' }).format(date),
      opens: found?.opens || 0,
      clicks: found?.clicks || 0,
    };
  });
}
export default function ActivityChart({
  data,
  timezone,
}: {
  data: DashboardData['chart'];
  timezone: string;
}) {
  const rows = useMemo(() => chartDays(data, timezone), [data, timezone]);
  const [active, setActive] = useState(6);
  const [opens, setOpens] = useState(true);
  const [clicks, setClicks] = useState(true);
  const maximum = Math.max(
    4,
    ...rows.flatMap((row) => [opens ? row.opens : 0, clicks ? row.clicks : 0]),
  );
  const step = Math.max(1, Math.ceil(maximum / 4)),
    top = step * 4;
  const x = (i: number) => 48 + i * 98;
  const y = (n: number) => 180 - (n / top) * 152;
  const path = (key: 'opens' | 'clicks') =>
    rows.map((row, i) => `${i ? 'L' : 'M'}${x(i)},${y(row[key])}`).join(' ');
  return (
    <div className="engagement-chart">
      <div className="chart-controls" aria-label="Chart series">
        <button aria-pressed={opens} onClick={() => setOpens(!opens)}>
          <i className="series-dot opens" />
          Opens <strong>{rows.reduce((sum, r) => sum + r.opens, 0)}</strong>
        </button>
        <button aria-pressed={clicks} onClick={() => setClicks(!clicks)}>
          <i className="series-dot clicks" />
          Clicks <strong>{rows.reduce((sum, r) => sum + r.clicks, 0)}</strong>
        </button>
        <span>7 days · {timezone}</span>
      </div>
      <div className="line-chart">
        <svg
          viewBox="0 0 684 220"
          role="img"
          aria-label="Daily open and click counts. Use the day buttons or data table for exact values."
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <line x1="48" x2="636" y1={y(i * step)} y2={y(i * step)} className="plot-grid" />
              <text x="34" y={y(i * step) + 4} textAnchor="end">
                {i * step}
              </text>
            </g>
          ))}
          {opens && <path d={`${path('opens')} L636,180 L48,180 Z`} className="plot-area" />}
          <line x1={x(active)} x2={x(active)} y1="24" y2="180" className="plot-cursor" />
          {opens && <path d={path('opens')} className="plot-line opens" />}
          {clicks && <path d={path('clicks')} className="plot-line clicks" />}
          {rows.map((row, i) => (
            <g key={row.day}>
              {opens && (
                <circle
                  cx={x(i)}
                  cy={y(row.opens)}
                  r={active === i ? 4 : 2.5}
                  className="plot-dot opens"
                />
              )}
              {clicks && (
                <circle
                  cx={x(i)}
                  cy={y(row.clicks)}
                  r={active === i ? 4 : 2.5}
                  className="plot-dot clicks"
                />
              )}
              <text x={x(i)} y="208" textAnchor="middle">
                {row.label}
              </text>
            </g>
          ))}
        </svg>
        <div className="chart-day-targets">
          {rows.map((r, i) => (
            <button
              key={r.day}
              aria-label={`${r.day}: ${r.opens} opens, ${r.clicks} clicks`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setActive(i)}
              aria-pressed={active === i}
            />
          ))}
        </div>
      </div>
      <div className="chart-readout" aria-live="polite">
        <span>{rows[active].day}</span>
        <span>
          <i className="series-dot opens" />
          {rows[active].opens} opens
        </span>
        <span>
          <i className="series-dot clicks" />
          {rows[active].clicks} clicks
        </span>
      </div>
      <details className="chart-data">
        <summary>View data table</summary>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Opens</th>
              <th>Clicks</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.day}>
                <td>{r.day}</td>
                <td>{r.opens}</td>
                <td>{r.clicks}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
