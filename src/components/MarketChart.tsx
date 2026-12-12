import React, { useState } from 'react';
import type { OhlcCandle } from '../types/solana';

function formatPriceSmart(p: number): string {
  if (!Number.isFinite(p)) return '—';
  if (p >= 100) return `$${p.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (p >= 1) return `$${p.toFixed(4)}`;
  if (p >= 0.001) return `$${p.toFixed(6)}`;
  return `$${p.toPrecision(4)}`;
}

export function MiniSparkline({
  prices,
  positive,
}: {
  prices: number[];
  positive: boolean;
}) {
  if (!prices || prices.length < 3) {
    return <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>—</span>;
  }
  const w = 96;
  const h = 28;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = max - min || 1;

  const pts = prices
    .map((v, idx) => {
      const x = (idx / (prices.length - 1)) * w;
      const y = h - 3 - ((v - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const stroke = positive ? '#14f195' : '#f87171';
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: 'block' }}>
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export function InteractiveCoinGeckoChart({
  symbol,
  sparkline,
  ohlc,
  change7dPct,
  volatility7dPct,
  athChangePct,
}: {
  symbol: string;
  sparkline: number[];
  ohlc: OhlcCandle[];
  change7dPct: number | null;
  volatility7dPct: number | null;
  athChangePct: number | null;
}) {
  const [mode, setMode] = useState<'area' | 'ohlc'>(ohlc.length > 4 ? 'ohlc' : 'area');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const w = 620;
  const h = 215;
  const padX = 12;
  const padY = 18;

  const hasOhlc = ohlc && ohlc.length > 3;
  const hasArea = sparkline && sparkline.length > 3;

  if (!hasOhlc && !hasArea) {
    return (
      <div style={{ padding: 24, color: 'var(--text-muted)', fontSize: 13.5 }}>
        7-day historical chart data is not yet available on CoinGecko for this mint.
      </div>
    );
  }

  const activeIsOhlc = mode === 'ohlc' && hasOhlc;
  const isUp = (change7dPct ?? 0) >= 0;
  const mainColor = isUp ? '#14f195' : '#f87171';

  let minVal = 0;
  let maxVal = 1;
  if (activeIsOhlc) {
    minVal = Math.min(...ohlc.map((c) => c.low));
    maxVal = Math.max(...ohlc.map((c) => c.high));
  } else {
    minVal = Math.min(...sparkline);
    maxVal = Math.max(...sparkline);
  }
  const range = maxVal - minVal || maxVal * 0.01 || 1;
  const yFor = (val: number) => h - padY - ((val - minVal) / range) * (h - padY * 2);

  const hoveredCandle =
    activeIsOhlc && hoverIdx !== null && ohlc[hoverIdx] ? ohlc[hoverIdx] : null;
  const hoveredPoint =
    !activeIsOhlc && hoverIdx !== null && sparkline[hoverIdx] !== undefined
      ? sparkline[hoverIdx]
      : null;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          marginBottom: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span className={`badge-pill ${isUp ? '' : 'danger'}`}>
            7D: {change7dPct !== null ? `${change7dPct >= 0 ? '+' : ''}${change7dPct.toFixed(2)}%` : '—'}
          </span>
          {volatility7dPct !== null && (
            <span className="badge-pill purple">7D Volatility: {volatility7dPct}%</span>
          )}
          {athChangePct !== null && (
            <span className="badge-pill amber">From ATH: {athChangePct.toFixed(1)}%</span>
          )}
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          {hasOhlc && (
            <button
              type="button"
              className={`btn-ghost ${activeIsOhlc ? 'active' : ''}`}
              style={{ padding: '5px 11px', fontSize: 11.5 }}
              onClick={() => {
                setMode('ohlc');
                setHoverIdx(null);
              }}
            >
              4H Candlesticks
            </button>
          )}
          {hasArea && (
            <button
              type="button"
              className={`btn-ghost ${!activeIsOhlc ? 'active' : ''}`}
              style={{ padding: '5px 11px', fontSize: 11.5 }}
              onClick={() => {
                setMode('area');
                setHoverIdx(null);
              }}
            >
              7D Price Curve
            </button>
          )}
        </div>
      </div>

      {/* Hover Readout Strip */}
      <div
        className="mono"
        style={{
          fontSize: 12,
          color: 'var(--text-secondary)',
          minHeight: 20,
          marginBottom: 6,
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        {hoveredCandle ? (
          <span>
            {new Date(hoveredCandle.timestamp).toLocaleString()} · O:{' '}
            {formatPriceSmart(hoveredCandle.open)} · H: {formatPriceSmart(hoveredCandle.high)} · L:{' '}
            {formatPriceSmart(hoveredCandle.low)} ·{' '}
            <strong style={{ color: '#f3f6fc' }}>C: {formatPriceSmart(hoveredCandle.close)}</strong>
          </span>
        ) : hoveredPoint !== null ? (
          <span>
            {symbol} Hourly Sample #{(hoverIdx ?? 0) + 1} ·{' '}
            <strong style={{ color: '#f3f6fc' }}>{formatPriceSmart(hoveredPoint)}</strong>
          </span>
        ) : (
          <span>
            7D Range: Low {formatPriceSmart(minVal)} — High {formatPriceSmart(maxVal)} (hover chart
            to inspect)
          </span>
        )}
      </div>

      {/* Interactive Responsive SVG */}
      <div
        style={{
          background: 'rgba(5, 7, 13, 0.72)',
          border: '1px solid rgba(255,255,255,0.07)',
          borderRadius: 14,
          padding: '8px 10px',
        }}
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          style={{ width: '100%', height: 215, display: 'block', cursor: 'crosshair' }}
          onMouseLeave={() => setHoverIdx(null)}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            const count = activeIsOhlc ? ohlc.length : sparkline.length;
            setHoverIdx(Math.min(count - 1, Math.floor(relX * count)));
          }}
        >
          <defs>
            <linearGradient id="cgAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={mainColor} stopOpacity="0.32" />
              <stop offset="100%" stopColor={mainColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines */}
          {[0.2, 0.5, 0.8].map((g) => (
            <line
              key={g}
              x1={padX}
              x2={w - padX}
              y1={h * g}
              y2={h * g}
              stroke="rgba(255,255,255,0.05)"
              strokeDasharray="4 4"
            />
          ))}

          {activeIsOhlc ? (
            ohlc.map((c, idx) => {
              const step = (w - padX * 2) / ohlc.length;
              const cx = padX + idx * step + step / 2;
              const candleW = Math.max(3, Math.min(10, step * 0.62));
              const up = c.close >= c.open;
              const col = up ? '#14f195' : '#ef4444';
              const yTop = yFor(Math.max(c.open, c.close));
              const yBot = yFor(Math.min(c.open, c.close));
              const bodyH = Math.max(2, yBot - yTop);
              return (
                <g key={c.timestamp} opacity={hoverIdx === null || hoverIdx === idx ? 1 : 0.65}>
                  <line
                    x1={cx}
                    x2={cx}
                    y1={yFor(c.high)}
                    y2={yFor(c.low)}
                    stroke={col}
                    strokeWidth="1.4"
                  />
                  <rect
                    x={cx - candleW / 2}
                    y={yTop}
                    width={candleW}
                    height={bodyH}
                    rx="1.5"
                    fill={col}
                  />
                </g>
              );
            })
          ) : (
            <>
              <polygon
                fill="url(#cgAreaGrad)"
                points={[
                  `${padX},${h - padY}`,
                  ...sparkline.map((v, idx) => {
                    const x = padX + (idx / (sparkline.length - 1)) * (w - padX * 2);
                    return `${x.toFixed(1)},${yFor(v).toFixed(1)}`;
                  }),
                  `${w - padX},${h - padY}`,
                ].join(' ')}
              />
              <polyline
                fill="none"
                stroke={mainColor}
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={sparkline
                  .map((v, idx) => {
                    const x = padX + (idx / (sparkline.length - 1)) * (w - padX * 2);
                    return `${x.toFixed(1)},${yFor(v).toFixed(1)}`;
                  })
                  .join(' ')}
              />
              {hoverIdx !== null && sparkline[hoverIdx] !== undefined && (
                <circle
                  cx={padX + (hoverIdx / (sparkline.length - 1)) * (w - padX * 2)}
                  cy={yFor(sparkline[hoverIdx])}
                  r="4.5"
                  fill="#ffffff"
                  stroke={mainColor}
                  strokeWidth="2.5"
                />
              )}
            </>
          )}
        </svg>
      </div>
    </div>
  );
}
