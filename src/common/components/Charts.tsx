import { useState } from 'react';
import { motion } from 'framer-motion';

export interface BarGroupItem {
  label: string;
  subLabel?: string;
  values: Array<{
    key: string;
    label: string;
    value: number;
    color: string;
  }>;
}

export function GroupedBarChart({
  title,
  subtitle,
  data,
  maxVal,
  referenceLine,
  valueSuffix = '',
}: {
  title: string;
  subtitle?: string;
  data: BarGroupItem[];
  maxVal?: number;
  referenceLine?: { value: number; label: string; color?: string };
  valueSuffix?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const computedMax = Math.max(
    1,
    maxVal ??
      Math.ceil(
        Math.max(
          referenceLine?.value ?? 0,
          ...data.flatMap((d) => d.values.map((v) => v.value))
        ) * 1.15
      )
  );

  const seriesMeta = data[0]?.values ?? [];
  const yTicks = [1, 0.75, 0.5, 0.25, 0].map((ratio) => Math.round(computedMax * ratio));

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        {seriesMeta.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            {seriesMeta.map((s) => (
              <span key={s.key} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: s.color }} />
                {s.label}
              </span>
            ))}
            {referenceLine && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-700">
                <span
                  className="w-3 border-t-2 border-dashed"
                  style={{ borderColor: referenceLine.color ?? '#D97706' }}
                />
                {referenceLine.label}
              </span>
            )}
          </div>
        )}
      </div>

      {data.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400">No chart data available.</div>
      ) : (
        <div className="relative pt-3">
          <div className="flex gap-2 sm:gap-3">
            {/* Y-Axis Labels */}
            <div className="flex flex-col justify-between h-52 sm:h-56 text-[10px] font-mono text-slate-400 text-right pr-1 select-none shrink-0">
              {yTicks.map((t, i) => (
                <span key={i}>
                  {t}
                  {valueSuffix}
                </span>
              ))}
            </div>

            {/* Plot Area */}
            <div className="relative flex-1 h-52 sm:h-56 border-l border-b border-slate-200">
              {/* Horizontal Gridlines */}
              {[0, 25, 50, 75].map((pct) => (
                <div
                  key={pct}
                  className="absolute left-0 right-0 border-t border-dashed border-slate-200/80 pointer-events-none"
                  style={{ top: `${pct}%` }}
                />
              ))}

              {/* Optional Reference Line */}
              {referenceLine && referenceLine.value <= computedMax && (
                <div
                  className="absolute left-0 right-0 border-t-2 border-dashed z-10 pointer-events-none"
                  style={{
                    bottom: `${Math.min(100, (referenceLine.value / computedMax) * 100)}%`,
                    borderColor: referenceLine.color ?? '#D97706',
                  }}
                >
                  <span
                    className="absolute right-1 -top-5 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold text-white shadow-sm"
                    style={{ backgroundColor: referenceLine.color ?? '#D97706' }}
                  >
                    {referenceLine.value}
                    {valueSuffix}
                  </span>
                </div>
              )}

              {/* Bars */}
              <div className="h-full flex items-end justify-around gap-1 sm:gap-3 px-1 sm:px-3">
                {data.map((group, idx) => {
                  const isHovered = hoveredIdx === idx;
                  return (
                    <div
                      key={group.label}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="relative flex-1 h-full flex items-end justify-center gap-1 sm:gap-1.5 group cursor-pointer max-w-[84px]"
                    >
                      {isHovered && (
                        <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-20 bg-slate-900/95 backdrop-blur-md text-white rounded-xl px-2.5 py-2 shadow-xl text-[10px] whitespace-nowrap pointer-events-none border border-blue-400/30">
                          <div className="font-bold text-sky-300 mb-0.5">{group.label}</div>
                          {group.values.map((v) => (
                            <div key={v.key} className="flex items-center justify-between gap-3 font-mono">
                              <span className="text-slate-300">{v.label}:</span>
                              <span className="font-bold text-white">
                                {v.value}
                                {valueSuffix}
                              </span>
                            </div>
                          ))}
                          {group.subLabel && (
                            <div className="text-[9px] text-amber-300 mt-0.5 border-t border-white/10 pt-0.5">
                              {group.subLabel}
                            </div>
                          )}
                        </div>
                      )}

                      {group.values.map((v) => {
                        const heightPct = Math.max(v.value > 0 ? 3 : 0, Math.min(100, (v.value / computedMax) * 100));
                        return (
                          <motion.div
                            key={v.key}
                            initial={{ height: 0 }}
                            animate={{ height: `${heightPct}%` }}
                            transition={{ duration: 0.55, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                            className={`flex-1 max-w-[26px] rounded-t-md transition-opacity ${
                              hoveredIdx !== null && !isHovered ? 'opacity-55' : 'opacity-100'
                            }`}
                            style={{ backgroundColor: v.color }}
                          />
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* X-Axis Labels */}
          <div className="flex gap-2 sm:gap-3 mt-2">
            <div className="w-8 sm:w-10 shrink-0" />
            <div className="flex-1 flex justify-around gap-1 px-1 sm:px-3">
              {data.map((group) => (
                <div key={group.label} className="flex-1 text-center min-w-0">
                  <div className="text-[10px] sm:text-[11px] font-bold text-slate-700 truncate">{group.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}

export interface DonutSegment {
  label: string;
  value: number;
  total?: number;
  color: string;
}

export function DonutRingChart({
  title,
  subtitle,
  segments,
  centerLabel,
  centerValue,
}: {
  title: string;
  subtitle?: string;
  segments: DonutSegment[];
  centerLabel: string;
  centerValue: string | number;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const sum = Math.max(
    1,
    segments.reduce((acc, s) => acc + s.value, 0)
  );
  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4"
    >
      <div>
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
      </div>

      <div className="grid sm:grid-cols-12 gap-4 items-center">
        <div className="sm:col-span-5 flex justify-center">
          <div className="relative w-40 h-40">
            <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="18"
              />
              {segments.map((seg, i) => {
                const dashLen = (seg.value / sum) * circumference;
                const dashOffset = -cumulativeOffset;
                cumulativeOffset += dashLen;
                if (seg.value <= 0) return null;
                return (
                  <motion.circle
                    key={seg.label}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={activeIdx === i ? 22 : 18}
                    strokeDasharray={`${dashLen} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: activeIdx !== null && activeIdx !== i ? 0.45 : 1 }}
                    transition={{ duration: 0.4 }}
                    onMouseEnter={() => setActiveIdx(i)}
                    onMouseLeave={() => setActiveIdx(null)}
                    className="cursor-pointer transition-all"
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {activeIdx !== null ? segments[activeIdx].label : centerLabel}
              </div>
              <div className="text-xl font-extrabold font-mono text-slate-900 mt-0.5">
                {activeIdx !== null ? segments[activeIdx].value : centerValue}
              </div>
            </div>
          </div>
        </div>

        <div className="sm:col-span-7 space-y-2">
          {segments.map((seg, i) => {
            const pct = Math.round((seg.value / sum) * 100);
            return (
              <div
                key={seg.label}
                onMouseEnter={() => setActiveIdx(i)}
                onMouseLeave={() => setActiveIdx(null)}
                className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition-colors cursor-pointer ${
                  activeIdx === i
                    ? 'bg-blue-50/90 border-blue-300 shadow-sm'
                    : 'bg-white/60 border-blue-100/80 hover:bg-white/85'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                  <span className="font-bold text-slate-800 truncate">{seg.label}</span>
                </div>
                <div className="font-mono font-bold text-slate-900 shrink-0">
                  {seg.total !== undefined ? `${seg.value}/${seg.total}` : `${seg.value} (${pct}%)`}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}

export function ScoreBarChart({
  title,
  subtitle,
  items,
}: {
  title: string;
  subtitle?: string;
  items: Array<{ label: string; value: number; max?: number; color: string; hint?: string }>;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4"
    >
      <div>
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
      </div>

      <div className="space-y-3">
        {items.map((item, idx) => {
          const max = item.max ?? 100;
          const pct = Math.max(0, Math.min(100, (item.value / max) * 100));
          return (
            <div key={item.label} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-700 truncate">{item.label}</span>
                <span className="font-mono font-bold text-slate-900 shrink-0">
                  {item.value}
                  {item.hint ? ` ${item.hint}` : '%'}
                </span>
              </div>
              <div className="h-3 rounded-full bg-slate-100 overflow-hidden relative">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.65, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full rounded-full"
                  style={{ backgroundColor: item.color }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-between text-[10px] font-mono text-slate-400 pt-1 border-t border-blue-100/70">
        <span>0</span>
        <span>25</span>
        <span>50</span>
        <span>75</span>
        <span>100</span>
      </div>
    </motion.div>
  );
}
