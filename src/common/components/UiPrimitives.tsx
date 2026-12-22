import React, { useEffect, useId, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { fadeInScale, staggerItem } from '../../lib/motion.ts';

export function AnimatedNumber({ value }: { value: string | number }) {
  const numericMatch =
    typeof value === 'number'
      ? { prefix: '', num: value, suffix: '', decimals: Number.isInteger(value) ? 0 : 2 }
      : typeof value === 'string'
      ? (() => {
          const m = value.match(/^([^0-9-]*)(-?[\d,]+(?:\.\d+)?)(.*)$/);
          if (!m) return null;
          const clean = Number(m[2].replace(/,/g, ''));
          if (!Number.isFinite(clean)) return null;
          const decPart = m[2].split('.')[1];
          return { prefix: m[1], num: clean, suffix: m[3], decimals: decPart ? decPart.length : 0 };
        })()
      : null;

  const motionVal = useMotionValue(0);
  const springVal = useSpring(motionVal, { stiffness: 75, damping: 18, mass: 0.7 });
  const [display, setDisplay] = useState<string>(() =>
    numericMatch ? `${numericMatch.prefix}0${numericMatch.suffix}` : String(value)
  );

  useEffect(() => {
    if (!numericMatch) {
      setDisplay(String(value));
      return;
    }
    motionVal.set(numericMatch.num);
    const unsub = springVal.on('change', (latest) => {
      const formatted =
        numericMatch.decimals > 0
          ? latest.toFixed(numericMatch.decimals)
          : Math.round(latest).toLocaleString('en-IN');
      setDisplay(`${numericMatch.prefix}${formatted}${numericMatch.suffix}`);
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return <>{numericMatch ? display : value}</>;
}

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
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#071A1F] via-teal-600 to-amber-400" />
      <div className="pointer-events-none absolute -right-16 -top-16 w-56 h-56 rounded-full bg-gradient-to-br from-teal-200/35 via-amber-100/25 to-transparent blur-2xl" />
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
  accent = 'teal',
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon?: React.ComponentType<{ className?: string }>;
  accent?: 'blue' | 'teal' | 'cyan' | 'emerald' | 'amber' | 'violet' | 'slate' | 'rose' | 'indigo';
}) {
  const accentMap = {
    blue: {
      topBar: 'from-teal-500 to-cyan-500',
      iconBg: 'bg-gradient-to-br from-teal-500 via-teal-600 to-[#071A1F] text-white glass-sphere',
      glow: 'from-teal-200/45 via-cyan-100/20',
    },
    cyan: {
      topBar: 'from-cyan-500 to-teal-600',
      iconBg: 'bg-gradient-to-br from-cyan-500 via-teal-600 to-teal-800 text-white glass-sphere',
      glow: 'from-cyan-200/45 via-teal-100/20',
    },
    teal: {
      topBar: 'from-teal-500 to-emerald-600',
      iconBg: 'bg-gradient-to-br from-teal-400 via-teal-600 to-emerald-800 text-white glass-sphere',
      glow: 'from-teal-200/45 via-emerald-100/20',
    },
    emerald: {
      topBar: 'from-emerald-500 to-teal-600',
      iconBg: 'bg-gradient-to-br from-emerald-400 via-emerald-600 to-teal-800 text-white glass-sphere',
      glow: 'from-emerald-200/45 via-teal-100/20',
    },
    violet: {
      topBar: 'from-[#071A1F] to-teal-700',
      iconBg: 'bg-gradient-to-br from-slate-700 via-teal-900 to-[#071A1F] text-amber-300 glass-sphere',
      glow: 'from-slate-200/45 via-teal-100/25',
    },
    indigo: {
      topBar: 'from-slate-800 to-teal-700',
      iconBg: 'bg-gradient-to-br from-slate-700 via-slate-800 to-[#071A1F] text-teal-200 glass-sphere',
      glow: 'from-slate-200/45 via-teal-100/25',
    },
    amber: {
      topBar: 'from-amber-400 to-orange-500',
      iconBg: 'bg-gradient-to-br from-amber-300 via-amber-500 to-orange-600 text-white glass-sphere',
      glow: 'from-amber-200/50 via-orange-100/20',
    },
    slate: {
      topBar: 'from-slate-600 to-teal-700',
      iconBg: 'bg-gradient-to-br from-slate-600 via-slate-700 to-slate-900 text-white glass-sphere',
      glow: 'from-slate-200/45 via-slate-100/20',
    },
    rose: {
      topBar: 'from-rose-400 to-rose-600',
      iconBg: 'bg-gradient-to-br from-rose-400 via-rose-500 to-rose-700 text-white glass-sphere',
      glow: 'from-rose-200/45 via-pink-100/20',
    },
  }[accent];

  return (
    <motion.div
      variants={staggerItem}
      whileHover={{ y: -4, scale: 1.012 }}
      whileTap={{ scale: 0.99 }}
      className="group glass-card rounded-2xl px-4 py-4 h-full flex items-center relative overflow-hidden cursor-default"
    >
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${accentMap.topBar} opacity-80 group-hover:opacity-100 transition-opacity`}
      />
      <div
        className={`pointer-events-none absolute -right-8 -bottom-6 w-36 h-24 bg-gradient-to-tl ${accentMap.glow} to-transparent -skew-x-[24deg] opacity-60 blur-sm`}
      />
      <div className="flex items-center gap-3.5 relative z-10 w-full">
        {Icon && (
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${accentMap.iconBg}`}
          >
            <Icon className="w-4.5 h-4.5" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 truncate">{label}</div>
          <div className="text-xl sm:text-2xl font-extrabold font-mono mt-0.5 leading-tight truncate text-slate-900">
            <AnimatedNumber value={value} />
          </div>
          {sub && <div className="text-[11px] text-slate-500 mt-0.5 truncate">{sub}</div>}
        </div>
      </div>
    </motion.div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = status.toUpperCase();
  let cls = 'bg-slate-100 text-slate-700';
  if (['VERIFIED', 'ENROLLED', 'SEAT_ALLOTTED', 'CONFIRMED', 'OFFERED'].includes(s)) {
    cls = 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/20';
  } else if (['QUERY_RAISED', 'WAITLISTED', 'DOC_PENDING'].includes(s)) {
    cls = 'bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-600/25';
  } else if (['REJECTED', 'EXPIRED', 'FAILED'].includes(s)) {
    cls = 'bg-rose-50 text-rose-800 ring-1 ring-inset ring-rose-600/20';
  } else if (['SUBMITTED', 'CREATED'].includes(s)) {
    cls = 'bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-600/20';
  }
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold ${cls}`}>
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
      className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2.5 shadow-sm ${
        type === 'ok'
          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
          : 'bg-rose-50 border-rose-200 text-rose-900'
      }`}
    >
      {type === 'ok' ? (
        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
      ) : (
        <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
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
  const groupId = useId();
  return (
    <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100/90 border border-slate-200/80">
      {options.map((opt) => {
        const isActive = value === opt.value;
        return (
          <motion.button
            key={opt.value}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`relative px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              isActive ? 'text-white' : 'text-slate-600 hover:text-teal-800'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={`filterChip-${groupId}`}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-gradient-to-r from-teal-600 to-emerald-700 shadow-sm"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
