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
      className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative overflow-hidden"
    >
      <div className="pointer-events-none absolute -right-14 -top-14 w-48 h-48 rounded-full bg-gradient-to-br from-sky-300/25 via-blue-400/15 to-transparent blur-2xl" />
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
      val: 'text-blue-700',
      iconBg: 'bg-gradient-to-br from-blue-500 to-sky-500 text-white shadow-md shadow-blue-500/30',
      glow: 'from-blue-400/25 via-sky-300/15 to-transparent',
      borderTint: 'border-blue-200/70',
    },
    cyan: {
      val: 'text-sky-700',
      iconBg: 'bg-gradient-to-br from-sky-500 to-cyan-500 text-white shadow-md shadow-sky-500/30',
      glow: 'from-sky-400/25 via-cyan-300/15 to-transparent',
      borderTint: 'border-sky-200/70',
    },
    teal: {
      val: 'text-emerald-700',
      iconBg: 'bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/30',
      glow: 'from-emerald-400/25 via-teal-300/15 to-transparent',
      borderTint: 'border-emerald-200/70',
    },
    emerald: {
      val: 'text-emerald-700',
      iconBg: 'bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/30',
      glow: 'from-emerald-400/25 via-teal-300/15 to-transparent',
      borderTint: 'border-emerald-200/70',
    },
    violet: {
      val: 'text-violet-700',
      iconBg: 'bg-gradient-to-br from-violet-500 to-indigo-500 text-white shadow-md shadow-violet-500/30',
      glow: 'from-violet-400/25 via-indigo-300/15 to-transparent',
      borderTint: 'border-violet-200/70',
    },
    indigo: {
      val: 'text-indigo-700',
      iconBg: 'bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-md shadow-indigo-500/30',
      glow: 'from-indigo-400/25 via-blue-300/15 to-transparent',
      borderTint: 'border-indigo-200/70',
    },
    amber: {
      val: 'text-amber-700',
      iconBg: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-md shadow-amber-500/30',
      glow: 'from-amber-400/25 via-orange-300/15 to-transparent',
      borderTint: 'border-amber-200/70',
    },
    slate: {
      val: 'text-blue-700',
      iconBg: 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/30',
      glow: 'from-blue-400/25 via-sky-300/15 to-transparent',
      borderTint: 'border-blue-200/70',
    },
    rose: {
      val: 'text-rose-700',
      iconBg: 'bg-gradient-to-br from-rose-500 to-pink-500 text-white shadow-md shadow-rose-500/30',
      glow: 'from-rose-400/25 via-pink-300/15 to-transparent',
      borderTint: 'border-rose-200/70',
    },
  }[accent];

  return (
    <motion.div
      variants={staggerItem}
      whileHover={{ y: -3, scale: 1.01 }}
      className={`glass-card rounded-2xl p-4 sm:p-5 relative overflow-hidden transition-shadow hover:shadow-xl ${accentMap.borderTint}`}
    >
      <div className={`pointer-events-none absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-gradient-to-tl ${accentMap.glow} blur-xl`} />
      <div className="flex items-center justify-between gap-2 relative z-10">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">{label}</span>
        {Icon && (
          <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${accentMap.iconBg}`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
      <div className={`text-2xl sm:text-3xl font-extrabold font-mono mt-2 relative z-10 ${accentMap.val}`}>{value}</div>
      {sub && <div className="text-xs text-slate-500 mt-1 relative z-10">{sub}</div>}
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
