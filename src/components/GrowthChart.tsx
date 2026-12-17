import type { CompoundRow } from "../lib/finance";
import { formatBRL } from "../lib/finance";

export function GrowthChart({ rows }: { rows: CompoundRow[] }) {
  if (rows.length < 2) return null;

  const width = 640;
  const height = 240;
  const padL = 12;
  const padR = 12;
  const padT = 18;
  const padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxVal = Math.max(
    1,
    ...rows.map((r) => Math.max(r.nominalTotal, r.invested, r.realTotal))
  );

  const xFor = (i: number) => padL + (i / (rows.length - 1)) * innerW;
  const yFor = (v: number) => padT + innerH - (v / maxVal) * innerH;

  const linePath = (getter: (r: CompoundRow) => number) =>
    rows
      .map(
        (r, i) =>
          `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(1)} ${yFor(getter(r)).toFixed(1)}`
      )
      .join(" ");

  const areaPath = (getter: (r: CompoundRow) => number) => {
    const line = linePath(getter);
    const lastX = xFor(rows.length - 1).toFixed(1);
    const baseY = (padT + innerH).toFixed(1);
    return `${line} L ${lastX} ${baseY} L ${padL} ${baseY} Z`;
  };

  const tickIndices = [
    0,
    Math.floor((rows.length - 1) / 3),
    Math.floor(((rows.length - 1) * 2) / 3),
    rows.length - 1,
  ].filter((v, idx, arr) => arr.indexOf(v) === idx);

  const last = rows[rows.length - 1];

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#141715]">
            <span className="h-2 w-3 rounded-xs bg-[#1C5D3A]" />
            Nominal ({formatBRL(last.nominalTotal, 0)})
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#4B534E]">
            <span className="h-0.5 w-3.5 bg-[#B45309]" />
            Real pós-IPCA ({formatBRL(last.realTotal, 0)})
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#646D67]">
            <span className="h-2 w-3 rounded-xs bg-[#C8CEC9]" />
            Aportado ({formatBRL(last.invested, 0)})
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="Evolução patrimonial nominal, real e total aportado ao longo dos anos"
      >
        <defs>
          <linearGradient id="nexoNominalGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1C5D3A" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#1C5D3A" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal grid hairlines */}
        {[0.25, 0.5, 0.75, 1].map((frac) => {
          const y = padT + innerH * (1 - frac);
          return (
            <line
              key={frac}
              x1={padL}
              y1={y}
              x2={width - padR}
              y2={y}
              stroke="#E2E0D8"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
          );
        })}

        {/* Nominal area & stroke */}
        <path d={areaPath((r) => r.nominalTotal)} fill="url(#nexoNominalGrad)" />
        <path
          d={linePath((r) => r.nominalTotal)}
          fill="none"
          stroke="#1C5D3A"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Real purchasing power line (Fisher / IPCA adjusted) */}
        <path
          d={linePath((r) => r.realTotal)}
          fill="none"
          stroke="#B45309"
          strokeWidth="2"
          strokeDasharray="5 4"
          strokeLinecap="round"
        />

        {/* Invested principal line */}
        <path
          d={linePath((r) => r.invested)}
          fill="none"
          stroke="#959D97"
          strokeWidth="1.6"
          strokeLinecap="round"
        />

        {/* End dots */}
        <circle
          cx={xFor(rows.length - 1)}
          cy={yFor(last.nominalTotal)}
          r="4"
          fill="#1C5D3A"
        />
        <circle
          cx={xFor(rows.length - 1)}
          cy={yFor(last.realTotal)}
          r="3.5"
          fill="#B45309"
        />

        {/* X axis ticks */}
        {tickIndices.map((idx) => (
          <text
            key={idx}
            x={xFor(idx)}
            y={height - 6}
            textAnchor={
              idx === 0 ? "start" : idx === rows.length - 1 ? "end" : "middle"
            }
            fill="#6E7670"
            fontSize="11"
            fontFamily="JetBrains Mono, monospace"
          >
            {idx === 0 ? "Hoje" : `Ano ${rows[idx].year}`}
          </text>
        ))}
      </svg>
    </div>
  );
}
