import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, ArrowRight, ArrowDown, Download, MoreHorizontal } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { AnimatedNumber } from '../common/components/UiPrimitives.tsx';

export interface SparkKpiProps {
  label: string;
  value: string | number;
  unit?: string;
  badgeText?: string;
  badgeTone?: 'emerald' | 'gold' | 'neutral' | 'rose';
  subCaption?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'emerald' | 'gold';
  sparkValues?: number[];
}

export function SparkKpiCard({
  label,
  value,
  unit,
  badgeText,
  badgeTone = 'emerald',
  subCaption,
  icon: Icon,
  tone = 'emerald',
  sparkValues = [20, 32, 28, 46, 40, 62, 58, 76],
}: SparkKpiProps) {
  const isGold = tone === 'gold';
  const strokeColor = isGold ? '#C69F3D' : '#0B7A57';
  const gradId = `spark-${label.replace(/[^a-zA-Z0-9]/g, '')}-${tone}`;

  const safeVals = sparkValues.length >= 2 ? sparkValues : [10, 14, 18];
  const min = Math.min(...safeVals);
  const max = Math.max(...safeVals);
  const span = Math.max(1, max - min);
  const w = 112;
  const h = 34;
  const pts = safeVals.map((v, idx) => {
    const x = (idx / (safeVals.length - 1)) * w;
    const y = h - 4 - ((v - min) / span) * (h - 9);
    return { x, y };
  });
  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${w},${h} L0,${h} Z`;

  const badgeCls =
    badgeTone === 'gold'
      ? 'bg-[#FAF2DB] text-[#8E6A18] border-[#EAD79F]'
      : badgeTone === 'rose'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : badgeTone === 'neutral'
      ? 'bg-slate-100 text-slate-600 border-slate-200'
      : 'bg-[#E6F5EE] text-[#0B6B4F] border-[#C6E8D8]';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -3 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className="glass-card rounded-2xl p-4 sm:p-4.5 flex flex-col justify-between gap-3 h-full"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            isGold ? 'bg-[#FAF1D7] text-[#B38620]' : 'bg-[#E5F4EC] text-[#0B6B4F]'
          }`}
        >
          <Icon className="w-5 h-5" />
        </div>
        <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#4E645D] truncate">
          {label}
        </div>
      </div>

      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-2xl sm:text-[1.75rem] font-extrabold tracking-tight text-[#08211A] leading-none tabular-nums">
              <AnimatedNumber value={value} />
            </span>
            {unit && (
              <span className="text-xs font-bold uppercase text-[#567067]">{unit}</span>
            )}
          </div>
          {subCaption && (
            <div className="text-[11px] text-[#667F76] mt-1.5 truncate">{subCaption}</div>
          )}
        </div>

        <div className="flex flex-col items-end shrink-0 gap-1">
          {badgeText && (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-bold border whitespace-nowrap ${badgeCls}`}
            >
              {badgeText}
            </span>
          )}
          <svg
            viewBox={`0 0 ${w} ${h}`}
            className="w-[88px] sm:w-[98px] h-7 overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={areaPath} fill={`url(#${gradId})`} />
            <motion.path
              d={linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
        </div>
      </div>
    </motion.div>
  );
}

export interface FunnelBarStep {
  label: string;
  count: number;
  pctOfBase: number;
  convFromPrev?: number | null;
  icon: React.ComponentType<{ className?: string }>;
  gradient: string;
  isGold?: boolean;
}

export function FunnelBarList({
  title,
  subtitle,
  actionLabel,
  actionTo,
  steps,
  summaryText,
}: {
  title: string;
  subtitle: string;
  actionLabel?: string;
  actionTo?: string;
  steps: FunnelBarStep[];
  summaryText?: string;
}) {
  const maxCount = Math.max(1, ...steps.map((s) => s.count));

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36 }}
      className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 h-full"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-extrabold text-[#08211A] tracking-tight">{title}</h2>
          <p className="text-[11px] text-[#667F76] mt-0.5">{subtitle}</p>
        </div>
        {actionLabel && actionTo && (
          <Link
            to={actionTo}
            className="text-[11px] font-bold text-[#0B6B4F] hover:text-[#063F2E] inline-flex items-center gap-1 shrink-0 transition-colors"
          >
            {actionLabel} <ArrowRight className="w-3 h-3" />
          </Link>
        )}
      </div>

      <div className="space-y-1.5 flex-1 flex flex-col justify-center py-1">
        {steps.map((st, idx) => {
          const Icon = st.icon;
          const barWidth = st.count === 0 ? 12 : Math.max(18, Math.round((st.count / maxCount) * 100));
          return (
            <div key={st.label} className="space-y-1">
              {idx > 0 && st.convFromPrev !== null && st.convFromPrev !== undefined && (
                <div className="flex items-center gap-1 pl-24 text-[10px] font-semibold text-[#5E786E]">
                  <ArrowDown className="w-2.5 h-2.5 text-[#0B7A57]" />
                  <span>{st.convFromPrev.toFixed(1)}% conversion</span>
                </div>
              )}
              <div className="flex items-center gap-2.5">
                <div className="w-[92px] sm:w-[100px] flex items-center gap-2 shrink-0 min-w-0">
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      st.isGold ? 'text-[#B88E2A]' : 'text-[#0B6B4F]'
                    }`}
                  />
                  <span className="text-[11.5px] font-semibold text-[#233B33] truncate">
                    {st.label}
                  </span>
                </div>

                <div className="flex-1 flex items-center gap-2 min-w-0">
                  <div className="flex-1 h-7 rounded-lg bg-[#F1F6F3] overflow-hidden relative">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${barWidth}%` }}
                      transition={{ duration: 0.65, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                      className={`h-full rounded-lg flex items-center justify-end pr-2.5 shadow-sm ${st.gradient}`}
                    >
                      <span
                        className={`text-[11px] font-extrabold font-mono leading-none ${
                          st.isGold ? 'text-[#06211A]' : 'text-white'
                        }`}
                      >
                        {st.count.toLocaleString('en-IN')}
                      </span>
                    </motion.div>
                  </div>
                  <span className="text-[11px] font-bold font-mono text-[#385249] w-11 text-right shrink-0">
                    {st.pctOfBase.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {summaryText && (
        <div className="rounded-xl bg-[#EAF5EF] border border-[#CBE7D7] px-3 py-2 text-[11.5px] font-semibold text-[#0B5B42] flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#0B7A57] shrink-0" />
          <span className="truncate">{summaryText}</span>
        </div>
      )}
    </motion.div>
  );
}

export interface IntakeBarGroup {
  label: string;
  primary: number;
  secondary: number;
  meta?: string;
}

export function GroupedIntakeBarChart({
  title,
  subtitle,
  primaryLabel = 'Intake',
  secondaryLabel = 'Filled',
  data,
  valueSuffix = '',
}: {
  title: string;
  subtitle: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  data: IntakeBarGroup[];
  valueSuffix?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(
    1,
    Math.ceil(Math.max(...data.flatMap((d) => [d.primary, d.secondary]), 1) * 1.18)
  );
  const yTicks = [1, 0.75, 0.5, 0.25, 0].map((r) => Math.round(maxVal * r));

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38 }}
      className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 h-full"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-extrabold text-[#08211A] tracking-tight">{title}</h2>
          <p className="text-[11px] text-[#667F76] mt-0.5">{subtitle}</p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold text-[#3C564D] shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#0B6B4F]" />
            {primaryLabel}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#C69F3D]" />
            {secondaryLabel}
          </span>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400">No data available yet.</div>
      ) : (
        <div className="flex-1 flex flex-col justify-end pt-4">
          <div className="flex gap-2">
            <div className="flex flex-col justify-between h-44 text-[10px] font-mono text-[#738B82] text-right pr-1 shrink-0 select-none">
              {yTicks.map((t, i) => (
                <span key={i}>
                  {t}
                  {valueSuffix}
                </span>
              ))}
            </div>
            <div className="relative flex-1 h-44 border-b border-[#D9E5DE]">
              {[0, 25, 50, 75].map((pct) => (
                <div
                  key={pct}
                  className="absolute left-0 right-0 border-t border-dashed border-[#E4EDE8] pointer-events-none"
                  style={{ top: `${pct}%` }}
                />
              ))}
              <div className="h-full flex items-end justify-around gap-1.5 sm:gap-2 px-1">
                {data.map((item, idx) => {
                  const h1 = item.primary > 0 ? Math.max(4, Math.min(92, (item.primary / maxVal) * 100)) : 0;
                  const h2 = item.secondary > 0 ? Math.max(4, Math.min(92, (item.secondary / maxVal) * 100)) : 0;
                  const isHovered = hoveredIdx === idx;
                  return (
                    <div
                      key={item.label}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="relative flex-1 h-full flex items-end justify-center gap-1 cursor-pointer max-w-[60px]"
                    >
                      {isHovered && (
                        <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-20 bg-[#051D17] text-white rounded-xl px-2.5 py-2 shadow-xl text-[10px] whitespace-nowrap border border-emerald-400/25 pointer-events-none">
                          <div className="font-bold text-[#E5C158] mb-0.5">{item.label}</div>
                          <div className="font-mono">{primaryLabel}: {item.primary}{valueSuffix}</div>
                          <div className="font-mono">{secondaryLabel}: {item.secondary}{valueSuffix}</div>
                          {item.meta && <div className="text-emerald-200 mt-0.5">{item.meta}</div>}
                        </div>
                      )}
                      <div className="flex flex-col items-center justify-end h-full flex-1">
                        <span className="text-[9px] font-mono font-bold text-[#2D483F] mb-0.5 leading-none">
                          {item.primary}
                        </span>
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${h1}%` }}
                          transition={{ duration: 0.55, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                          className={`w-full max-w-[16px] rounded-t-md bg-gradient-to-t from-[#064E3B] to-[#0D8A63] transition-opacity ${
                            hoveredIdx !== null && !isHovered ? 'opacity-50' : 'opacity-100'
                          }`}
                        />
                      </div>
                      <div className="flex flex-col items-center justify-end h-full flex-1">
                        <span className="text-[9px] font-mono font-bold text-[#7A611C] mb-0.5 leading-none">
                          {item.secondary}
                        </span>
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${h2}%` }}
                          transition={{ duration: 0.55, delay: idx * 0.05 + 0.05, ease: [0.22, 1, 0.36, 1] }}
                          className={`w-full max-w-[16px] rounded-t-md bg-gradient-to-t from-[#B08A28] to-[#DFBB58] transition-opacity ${
                            hoveredIdx !== null && !isHovered ? 'opacity-50' : 'opacity-100'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="flex gap-2 mt-2">
            <div className="w-7 shrink-0" />
            <div className="flex-1 flex justify-around gap-1 px-1">
              {data.map((d) => (
                <div
                  key={d.label}
                  className="flex-1 text-center text-[10px] font-bold text-[#415C52] truncate"
                >
                  {d.label}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}

export interface DonutSlice {
  label: string;
  value: number;
  subText?: string;
  color: string;
}

export function QuotaDonutCard({
  title,
  subtitle,
  slices,
  centerValue,
  centerLabel,
  utilizationLabel,
  utilizationPct,
}: {
  title: string;
  subtitle: string;
  slices: DonutSlice[];
  centerValue: string | number;
  centerLabel: string;
  utilizationLabel: string;
  utilizationPct: number;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const total = slices.reduce((acc, s) => acc + s.value, 0);
  const denom = Math.max(1, total);
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const clampedUtil = Math.max(0, Math.min(100, Math.round(utilizationPct)));

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 h-full"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-extrabold text-[#08211A] tracking-tight">{title}</h2>
          <p className="text-[11px] text-[#667F76] mt-0.5">{subtitle}</p>
        </div>
        <MoreHorizontal className="w-4 h-4 text-[#738B82] shrink-0" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 lg:grid-cols-12 gap-3 items-center my-auto">
        <div className="sm:col-span-5 lg:col-span-6 flex justify-center">
          <div className="relative w-36 h-36">
            <svg viewBox="0 0 132 132" className="w-full h-full -rotate-90">
              <circle
                cx="66"
                cy="66"
                r={radius}
                fill="none"
                stroke="#E6EFEA"
                strokeWidth="16"
              />
              {slices.map((s, idx) => {
                if (s.value <= 0) return null;
                const dashLen = (s.value / denom) * circumference;
                const dashOff = -offset;
                offset += dashLen;
                return (
                  <motion.circle
                    key={s.label}
                    cx="66"
                    cy="66"
                    r={radius}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={activeIdx === idx ? 19 : 16}
                    strokeDasharray={`${Math.max(1, dashLen - 1.5)} ${circumference}`}
                    strokeDashoffset={dashOff}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: activeIdx !== null && activeIdx !== idx ? 0.4 : 1 }}
                    transition={{ duration: 0.35 }}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onMouseLeave={() => setActiveIdx(null)}
                    className="cursor-pointer transition-all"
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
              <div className="text-lg font-extrabold font-mono text-[#08211A] leading-tight">
                {activeIdx !== null ? slices[activeIdx].value.toLocaleString('en-IN') : centerValue}
              </div>
              <div className="text-[10px] font-semibold text-[#667F76] leading-tight mt-0.5 truncate max-w-[78px]">
                {activeIdx !== null ? slices[activeIdx].label : centerLabel}
              </div>
            </div>
          </div>
        </div>

        <div className="sm:col-span-7 lg:col-span-6 space-y-2">
          {slices.map((s, idx) => {
            const pct = total > 0 ? Math.round((s.value / denom) * 100) : 0;
            return (
              <div
                key={s.label}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
                className={`flex items-center justify-between gap-2 text-[11px] px-1.5 py-0.5 rounded-lg cursor-pointer transition-colors ${
                  activeIdx === idx ? 'bg-[#EEF6F2]' : ''
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0 font-semibold text-[#2E483F]">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="truncate">{s.label}</span>
                </span>
                <span className="text-right font-mono shrink-0 leading-tight">
                  <span className="font-bold text-[#08211A] block">{pct}%</span>
                  <span className="text-[9.5px] text-[#738B82] block">
                    {s.subText ?? s.value.toLocaleString('en-IN')}
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl bg-[#EEF6F2] border border-[#D4E6DC] px-3 py-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-[#2C473E]">{utilizationLabel}</span>
          <span className="font-mono font-extrabold text-[#0B6B4F]">{clampedUtil}%</span>
        </div>
        <div className="h-2 rounded-full bg-white overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${clampedUtil}%` }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            className="h-full rounded-full bg-gradient-to-r from-[#0B6B4F] via-[#10B981] to-[#C69F3D]"
          />
        </div>
      </div>
    </motion.div>
  );
}

export interface InsightBullet {
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'emerald' | 'gold';
  content: React.ReactNode;
}

export function InsightsBannerRow({
  insights,
  bannerTitle,
  bannerSubtitle,
  primaryActionLabel,
  onPrimaryAction,
  primaryActionTo,
  secondaryActionLabel,
  secondaryActionTo,
}: {
  insights: InsightBullet[];
  bannerTitle: string;
  bannerSubtitle: string;
  primaryActionLabel: string;
  onPrimaryAction?: () => void;
  primaryActionTo?: string;
  secondaryActionLabel?: string;
  secondaryActionTo?: string;
}) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
      <div className="xl:col-span-7 glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-center gap-3">
        <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#08211A]">
          <Sparkles className="w-4 h-4 text-[#C69F3D]" />
          Key Insights
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {insights.map((item, i) => {
            const Icon = item.icon;
            const isGold = item.tone === 'gold';
            return (
              <div key={i} className="flex items-start gap-2.5 text-[11.5px] leading-snug text-[#395249]">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    isGold ? 'bg-[#FAF1D7] text-[#B38620]' : 'bg-[#E6F5EE] text-[#0B6B4F]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">{item.content}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="xl:col-span-5 hero-obsidian rounded-2xl p-4 sm:p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0 relative z-10">
          <div className="w-11 h-11 rounded-xl bg-white/10 border border-[#E5C158]/35 flex items-center justify-center shrink-0">
            <Download className="w-5 h-5 text-[#E5C158]" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-white leading-tight">{bannerTitle}</div>
            <div className="text-[11px] text-emerald-100/75 mt-0.5 leading-snug">
              {bannerSubtitle}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 relative z-10">
          {primaryActionTo ? (
            <Link
              to={primaryActionTo}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-gold text-xs font-extrabold whitespace-nowrap"
            >
              {primaryActionLabel}
            </Link>
          ) : (
            <button
              type="button"
              onClick={onPrimaryAction}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-gold text-xs font-extrabold whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              {primaryActionLabel}
            </button>
          )}
          {secondaryActionLabel && secondaryActionTo && (
            <Link
              to={secondaryActionTo}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-bold text-white hover:bg-white/18 transition-colors whitespace-nowrap"
            >
              {secondaryActionLabel}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
