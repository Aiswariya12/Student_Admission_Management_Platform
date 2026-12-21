import React from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { fadeInScale, staggerItem } from '../../lib/motion.ts';

export function PageHeader({
  title,
  subtitle,
  actions,
  badge,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <motion.div
      variants={fadeInScale}
      initial="initial"
      animate="animate"
      className="glass-panel rounded-2xl p-3.5 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4 relative overflow-hidden"
    >
      <div className="pointer-events-none absolute -right-14 -top-14 w-56 h-56 rounded-full bg-gradient-to-br from-white/75 via-sky-200/35 to-transparent blur-xl" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent" />
      <div className="space-y-1 min-w-0 relative z-10">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight">{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="text-xs text-slate-600 leading-relaxed">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0 relative z-10">{actions}</div>}
    </motion.div>
  );
}

export function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  accent = 'blue',
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon?: React.ComponentType<{ className?: string }>;
  accent?: 'blue' | 'teal' | 'cyan' | 'emerald' | 'amber' | 'violet' | 'slate' | 'rose' | 'indigo';
}) {
  const accentMap = {
    blue: {
      val: 'text-slate-900',
      iconBg: 'bg-gradient-to-br from-sky-400 via-blue-500 to-blue-700 text-white glass-sphere',
      ribbonFrom: 'from-sky-300/45',
      ribbonTo: 'via-blue-400/25',
      shard: 'bg-sky-400/25',
      borderTint: 'border-white/95',
    },
    cyan: {
      val: 'text-slate-900',
      iconBg: 'bg-gradient-to-br from-cyan-400 via-sky-500 to-blue-600 text-white glass-sphere',
      ribbonFrom: 'from-cyan-300/45',
      ribbonTo: 'via-sky-400/25',
      shard: 'bg-cyan-400/25',
      borderTint: 'border-white/95',
    },
    teal: {
      val: 'text-slate-900',
      iconBg: 'bg-gradient-to-br from-emerald-400 via-teal-500 to-emerald-700 text-white glass-sphere',
      ribbonFrom: 'from-emerald-300/45',
      ribbonTo: 'via-teal-400/25',
      shard: 'bg-emerald-400/25',
      borderTint: 'border-white/95',
    },
    emerald: {
      val: 'text-slate-900',
      iconBg: 'bg-gradient-to-br from-emerald-400 via-teal-500 to-emerald-700 text-white glass-sphere',
      ribbonFrom: 'from-emerald-300/45',
      ribbonTo: 'via-teal-400/25',
      shard: 'bg-emerald-400/25',
      borderTint: 'border-white/95',
    },
    violet: {
      val: 'text-slate-900',
      iconBg: 'bg-gradient-to-br from-violet-400 via-indigo-500 to-purple-700 text-white glass-sphere',
      ribbonFrom: 'from-violet-300/45',
      ribbonTo: 'via-purple-400/25',
      shard: 'bg-violet-400/25',
      borderTint: 'border-white/95',
    },
    indigo: {
      val: 'text-slate-900',
      iconBg: 'bg-gradient-to-br from-indigo-400 via-blue-500 to-indigo-700 text-white glass-sphere',
      ribbonFrom: 'from-indigo-300/45',
      ribbonTo: 'via-blue-400/25',
      shard: 'bg-indigo-400/25',
      borderTint: 'border-white/95',
    },
    amber: {
      val: 'text-slate-900',
      iconBg: 'bg-gradient-to-br from-amber-300 via-amber-500 to-orange-500 text-white glass-sphere',
      ribbonFrom: 'from-amber-300/50',
      ribbonTo: 'via-orange-300/30',
      shard: 'bg-amber-400/25',
      borderTint: 'border-white/95',
    },
    slate: {
      val: 'text-slate-900',
      iconBg: 'bg-gradient-to-br from-sky-400 via-blue-500 to-blue-700 text-white glass-sphere',
      ribbonFrom: 'from-blue-300/40',
      ribbonTo: 'via-sky-300/20',
      shard: 'bg-blue-400/20',
      borderTint: 'border-white/95',
    },
    rose: {
      val: 'text-slate-900',
      iconBg: 'bg-gradient-to-br from-rose-400 via-rose-500 to-pink-600 text-white glass-sphere',
      ribbonFrom: 'from-rose-300/45',
      ribbonTo: 'via-pink-400/25',
      shard: 'bg-rose-400/25',
      borderTint: 'border-white/95',
    },
  }[accent];

  return (
    <motion.div
      variants={staggerItem}
      whileHover={{ y: -3, scale: 1.01 }}
      className={`glass-card rounded-2xl px-3.5 sm:px-4 py-3.5 h-full flex items-center relative overflow-hidden transition-all duration-200 hover:shadow-xl ${accentMap.borderTint}`}
    >
      {/* Machined diagonal brushed-chrome reflection bands */}
      <div
        className={`pointer-events-none absolute -right-6 -bottom-4 w-36 h-24 bg-gradient-to-tl ${accentMap.ribbonFrom} ${accentMap.ribbonTo} to-transparent -skew-x-[28deg] opacity-90`}
      />
      <div
        className={`pointer-events-none absolute right-2 -bottom-6 w-16 h-24 ${accentMap.shard} -skew-x-[34deg] border-l border-white/80`}
      />
      <div className="pointer-events-none absolute -left-8 -top-10 w-44 h-24 bg-gradient-to-br from-white/85 via-white/30 to-transparent -rotate-12" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/70 to-transparent rounded-t-2xl" />
      <div className="flex items-center gap-3 relative z-10 w-full">
        {Icon && (
          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${accentMap.iconBg}`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold text-slate-700 truncate">{label}</div>
          <div className={`text-xl sm:text-2xl font-extrabold font-mono mt-0.5 leading-tight truncate ${accentMap.val}`}>
            {value}
          </div>
          {sub && <div className="text-[11px] text-slate-500 mt-0.5 truncate">{sub}</div>}
        </div>
      </div>
    </motion.div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = status.toUpperCase();
  let cls = 'bg-slate-100/80 text-slate-700 border-slate-200';
  if (['VERIFIED', 'ENROLLED', 'SEAT_ALLOTTED', 'CONFIRMED', 'OFFERED'].includes(s)) {
    cls = 'bg-emerald-50/90 text-emerald-700 border-emerald-200/90';
  } else if (['QUERY_RAISED', 'WAITLISTED', 'DOC_PENDING'].includes(s)) {
    cls = 'bg-amber-50/90 text-amber-800 border-amber-200/90';
  } else if (['REJECTED', 'EXPIRED', 'FAILED'].includes(s)) {
    cls = 'bg-rose-50/90 text-rose-700 border-rose-200/90';
  } else if (['SUBMITTED', 'CREATED'].includes(s)) {
    cls = 'bg-blue-50/90 text-blue-700 border-blue-200/90';
  }
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border backdrop-blur-sm ${cls}`}>
      {status}
    </span>
  );
}

export function AlertBanner({
  type,
  message,
}: {
  type: 'ok' | 'err';
  message: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2.5 backdrop-blur-md shadow-sm ${
        type === 'ok'
          ? 'bg-emerald-50/85 border-emerald-200 text-emerald-800'
          : 'bg-rose-50/85 border-rose-200 text-rose-800'
      }`}
    >
      {type === 'ok' ? (
        <CheckCircle2 className="w-4 h-4 shrink-0" />
      ) : (
        <AlertCircle className="w-4 h-4 shrink-0" />
      )}
      <span>{message}</span>
    </motion.div>
  );
}

export function FilterChips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (val: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {options.map((opt) => (
        <motion.button
          key={opt.value}
          whileTap={{ scale: 0.96 }}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
            value === opt.value
              ? 'glass-btn-primary'
              : 'glass-pill text-slate-700 hover:bg-white/95 hover:text-blue-700'
          }`}
        >
          {opt.label}
        </motion.button>
      ))}
    </div>
  );
}
