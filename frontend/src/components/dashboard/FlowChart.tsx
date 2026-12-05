"use client";

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/design-system/Button';
import { Card } from '@/design-system/Card';
import { TOKENS } from '@/design-system/tokens';
import { compactMoney, niceTicks, type ChartBucket } from '@/lib/dashboard';
import { formatCents } from '@/lib/format';

const HEIGHT = 240;
const PAD_LEFT = 64;
const PAD_RIGHT = 8;
const PAD_TOP = 8;
const PAD_BOTTOM = 28;
const MAX_COLUMN = 24;
const PAIR_GAP = 2;
const RADIUS = 4;
const LABEL_SPACE = 52;

function columnPath(x: number, y: number, width: number, height: number): string {
  if (height <= 0) return '';
  const r = Math.min(RADIUS, width / 2, height);
  const bottom = y + height;
  return `M${x},${bottom} V${y + r} Q${x},${y} ${x + r},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${bottom} Z`;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

function Legend() {
  return (
    <div className={TOKENS.dashboard.legend}>
      <span className={TOKENS.dashboard.legendItem}>
        <span aria-hidden="true" className={TOKENS.dashboard.swatchInflow} />
        Entradas
      </span>
      <span className={TOKENS.dashboard.legendItem}>
        <span aria-hidden="true" className={TOKENS.dashboard.swatchOutflow} />
        Saídas
      </span>
    </div>
  );
}

function FlowTable({ buckets }: { buckets: ChartBucket[] }) {
  return (
    <div className={TOKENS.dashboard.tableWrap}>
      <table className={TOKENS.dashboard.table}>
        <thead>
          <tr>
            <th className={TOKENS.dashboard.th}>Período</th>
            <th className={TOKENS.dashboard.thNumber}>Entradas</th>
            <th className={TOKENS.dashboard.thNumber}>Saídas</th>
            <th className={TOKENS.dashboard.thNumber}>Saldo</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((bucket) => (
            <tr key={bucket.key}>
              <td className={TOKENS.dashboard.td}>{bucket.title}</td>
              <td className={TOKENS.dashboard.tdNumber}>{formatCents(bucket.inflow)}</td>
              <td className={TOKENS.dashboard.tdNumber}>{formatCents(bucket.outflow)}</td>
              <td className={TOKENS.dashboard.tdNumber}>{formatCents(bucket.net)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Columns({ buckets, width }: { buckets: ChartBucket[]; width: number }) {
  const [active, setActive] = useState<number | null>(null);
  const plotWidth = Math.max(0, width - PAD_LEFT - PAD_RIGHT);
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const ticks = niceTicks(buckets.reduce((top, bucket) => Math.max(top, bucket.inflow, bucket.outflow), 0));
  const top = ticks[ticks.length - 1] || 1;
  const band = buckets.length > 0 ? plotWidth / buckets.length : 0;
  const column = Math.max(1, Math.min(MAX_COLUMN, (band * 0.7 - PAIR_GAP) / 2));
  const labelEvery = Math.max(1, Math.ceil(buckets.length / Math.max(1, Math.floor(plotWidth / LABEL_SPACE))));
  const y = (cents: number) => PAD_TOP + plotHeight - (cents / top) * plotHeight;
  const activeBucket = active === null ? null : buckets[active];

  return (
    <div onMouseLeave={() => setActive(null)}>
      <svg
        width={width}
        height={HEIGHT}
        className={TOKENS.dashboard.chartSvg}
        role="img"
        aria-label="Gráfico de entradas e saídas no período. Use Ver tabela para os valores."
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={PAD_LEFT} x2={width - PAD_RIGHT} y1={y(tick)} y2={y(tick)} className={TOKENS.dashboard.grid} strokeWidth={1} />
            <text x={PAD_LEFT - 8} y={y(tick)} dy="0.32em" textAnchor="end" className={TOKENS.dashboard.axisText}>
              {compactMoney(tick)}
            </text>
          </g>
        ))}
        {buckets.map((bucket, index) => {
          const left = PAD_LEFT + index * band;
          const center = left + band / 2;
          const inflowHeight = (bucket.inflow / top) * plotHeight;
          const outflowHeight = (bucket.outflow / top) * plotHeight;
          return (
            <g key={bucket.key}>
              <rect
                x={left}
                y={PAD_TOP}
                width={band}
                height={plotHeight}
                className={active === index ? TOKENS.dashboard.bandActive : TOKENS.dashboard.bandIdle}
                onMouseEnter={() => setActive(index)}
                onClick={() => setActive(index)}
              />
              <path
                d={columnPath(center - PAIR_GAP / 2 - column, y(bucket.inflow), column, inflowHeight)}
                className={TOKENS.dashboard.columnInflow}
                pointerEvents="none"
              />
              <path
                d={columnPath(center + PAIR_GAP / 2, y(bucket.outflow), column, outflowHeight)}
                className={TOKENS.dashboard.columnOutflow}
                pointerEvents="none"
              />
              {index % labelEvery === 0 && (
                <text x={center} y={HEIGHT - 8} textAnchor="middle" className={TOKENS.dashboard.axisText}>
                  {bucket.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {activeBucket && active !== null && (
        <div
          className={TOKENS.dashboard.tooltip}
          style={{
            left: Math.min(Math.max(PAD_LEFT + (active + 0.5) * band, 90), width - 90),
            top: y(Math.max(activeBucket.inflow, activeBucket.outflow)) - 8,
          }}
        >
          <p className={TOKENS.dashboard.tooltipTitle}>{activeBucket.title}</p>
          <p className={TOKENS.dashboard.tooltipLine}>
            <span>Entradas</span>
            <span>{formatCents(activeBucket.inflow)}</span>
          </p>
          <p className={TOKENS.dashboard.tooltipLine}>
            <span>Saídas</span>
            <span>{formatCents(activeBucket.outflow)}</span>
          </p>
          <p className={TOKENS.dashboard.tooltipLine}>
            <span>Saldo</span>
            <span>{formatCents(activeBucket.net)}</span>
          </p>
        </div>
      )}
    </div>
  );
}

export function FlowChart({ buckets }: { buckets: ChartBucket[] }) {
  const [showTable, setShowTable] = useState(false);
  const { ref, width } = useWidth();

  return (
    <Card title="Entradas e saídas">
      <div className={TOKENS.dashboard.chartHeader}>
        <Legend />
        <Button type="button" variant="outline" size="sm" aria-pressed={showTable} onClick={() => setShowTable((value) => !value)}>
          {showTable ? 'Ver gráfico' : 'Ver tabela'}
        </Button>
      </div>
      <div ref={ref} className={TOKENS.dashboard.chartBox}>
        {showTable ? <FlowTable buckets={buckets} /> : width > 0 && <Columns buckets={buckets} width={width} />}
      </div>
    </Card>
  );
}
