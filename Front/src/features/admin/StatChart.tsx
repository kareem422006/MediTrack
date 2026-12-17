export type ChartKind = 'bar' | 'line' | 'donut' | 'table';

export interface ChartDatum {
  label: string;
  value: number;
}

const CHART_COLORS = [
  '#0B5A97',
  '#26DEC0',
  '#0EA5E9',
  '#15803D',
  '#D97706',
  '#6366F1',
  '#EC4899',
  '#64748B',
];

const NUM_FMT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

export function StatChart({
  data,
  kind,
  title,
}: {
  data: ChartDatum[];
  kind: ChartKind;
  title: string;
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]/40 text-sm text-[var(--ink-muted)]">
        No data was returned.
      </div>
    );
  }

  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const totalVal = data.reduce((sum, d) => sum + Math.max(0, d.value), 0);

  if (kind === 'table') {
    return (
      <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--ink-muted)]">
            <tr>
              <th className="px-4 py-3">Metric / Group</th>
              <th className="px-4 py-3 text-right">Value</th>
              <th className="px-4 py-3 text-right">Share</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {data.map((row, idx) => (
              <tr key={`${row.label}-${idx}`}>
                <td className="px-4 py-2.5 font-medium text-[var(--ink-primary)]">
                  {row.label}
                </td>
                <td className="tabular-nums px-4 py-2.5 text-right font-semibold text-[var(--ink-primary)]">
                  {NUM_FMT.format(row.value)}
                </td>
                <td className="tabular-nums px-4 py-2.5 text-right text-xs text-[var(--ink-muted)]">
                  {totalVal > 0
                    ? `${((Math.max(0, row.value) / totalVal) * 100).toFixed(1)}%`
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (kind === 'donut') {
    const positive = data.filter((d) => d.value > 0);
    const sumPos = positive.reduce((s, d) => s + d.value, 0) || 1;
    const radius = 64;
    const circumference = 2 * Math.PI * radius;
    const segments = positive.reduce<
      Array<{ slice: ChartDatum; dash: number; offset: number; idx: number }>
    >((acc, slice, idx) => {
      const prev = acc[acc.length - 1];
      const offset = prev ? prev.offset + prev.dash : 0;
      const dash = (slice.value / sumPos) * circumference;
      acc.push({ slice, dash, offset, idx });
      return acc;
    }, []);

    return (
      <div className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 md:grid-cols-12">
        <div className="flex justify-center md:col-span-5">
          <svg
            viewBox="0 0 180 180"
            className="h-52 w-52"
            role="img"
            aria-label={`${title} donut chart`}
          >
            <circle
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              stroke="var(--surface-subtle)"
              strokeWidth="24"
            />
            {segments.map(({ slice, dash, offset, idx }) => (
              <circle
                key={`${slice.label}-${idx}`}
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke={CHART_COLORS[idx % CHART_COLORS.length]}
                strokeWidth="24"
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 90 90)"
              />
            ))}
            <text
              x="90"
              y="86"
              textAnchor="middle"
              className="fill-[var(--ink-muted)] text-[10px] font-medium"
            >
              Total
            </text>
            <text
              x="90"
              y="104"
              textAnchor="middle"
              className="fill-[var(--ink-primary)] text-[14px] font-bold"
            >
              {NUM_FMT.format(sumPos)}
            </text>
          </svg>
        </div>

        <ul className="space-y-2 md:col-span-7">
          {data.map((item, idx) => {
            const pct = totalVal > 0 ? ((Math.max(0, item.value) / totalVal) * 100).toFixed(1) : '0.0';
            return (
              <li
                key={`${item.label}-${idx}`}
                className="flex items-center justify-between gap-3 rounded-xl bg-[var(--surface-subtle)]/50 px-3 py-2 text-xs"
              >
                <span className="flex items-center gap-2 font-medium text-[var(--ink-primary)]">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                  />
                  {item.label}
                </span>
                <span className="tabular-nums font-semibold text-[var(--ink-primary)]">
                  {NUM_FMT.format(item.value)} ({pct}%)
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  if (kind === 'line') {
    const width = 640;
    const height = 240;
    const padX = 44;
    const padY = 26;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;

    const points = data.map((d, idx) => {
      const x =
        data.length === 1
          ? padX + innerW / 2
          : padX + (idx / (data.length - 1)) * innerW;
      const y = padY + innerH - (Math.max(0, d.value) / maxVal) * innerH;
      return { x, y, ...d };
    });

    const polyPoints = points.map((p) => `${p.x},${p.y}`).join(' ');
    const areaPoints = `${points[0].x},${padY + innerH} ${polyPoints} ${points[points.length - 1].x},${padY + innerH}`;

    return (
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-64 w-full"
          role="img"
          aria-label={`${title} line chart`}
        >
          <line
            x1={padX}
            y1={padY + innerH}
            x2={width - padX}
            y2={padY + innerH}
            stroke="var(--border-strong)"
            strokeWidth="1"
          />
          <polygon points={areaPoints} fill="var(--brand-primary)" opacity="0.12" />
          <polyline
            fill="none"
            stroke="var(--brand-primary)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyPoints}
          />
          {points.map((p, idx) => (
            <g key={`${p.label}-${idx}`}>
              <circle cx={p.x} cy={p.y} r="4.5" fill="var(--brand-accent)" stroke="var(--surface-card)" strokeWidth="2" />
              <text
                x={p.x}
                y={p.y - 10}
                textAnchor="middle"
                className="fill-[var(--ink-primary)] text-[10px] font-semibold"
              >
                {NUM_FMT.format(p.value)}
              </text>
              <text
                x={p.x}
                y={height - 6}
                textAnchor="middle"
                className="fill-[var(--ink-muted)] text-[9px]"
              >
                {p.label.length > 12 ? `${p.label.slice(0, 11)}…` : p.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
      {data.map((item, idx) => {
        const pct = Math.max(0, Math.min(100, (item.value / maxVal) * 100));
        return (
          <div key={`${item.label}-${idx}`} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--ink-primary)]">{item.label}</span>
              <span className="tabular-nums font-semibold text-[var(--ink-primary)]">
                {NUM_FMT.format(item.value)}
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${pct}%`,
                  backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
