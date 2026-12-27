import React, { useEffect, useId, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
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
  breadcrumb,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
  breadcrumb?: string;
}) {
  return (
    <motion.div
      variants={fadeInScale}
      initial="initial"
      animate="animate"
      className="rounded-2xl bg-white border border-[#DFEAE4] shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative overflow-hidden"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#063B2C] via-[#0B7A57] to-[#D4A429]" />
      <div className="pointer-events-none absolute -right-14 -top-14 w-52 h-52 rounded-full bg-gradient-to-br from-[#0B7A57]/8 via-[#E5C158]/10 to-transparent blur-2xl" />
      <div className="space-y-1 min-w-0 relative z-10">
        {breadcrumb && (
          <div className="text-[11px] font-mono text-[#6D867C]">{breadcrumb}</div>
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1
            className="text-lg sm:text-[1.45rem] font-bold text-[#08211A] tracking-tight leading-tight"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            {title}
          </h1>
          {badge}
        </div>
        {subtitle && <p className="text-xs text-[#647E74] leading-relaxed">{subtitle}</p>}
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
      topBar: 'from-[#063B2C] to-[#0B7A57]',
      iconBg: 'bg-[#E5F2EE] border border-[#C3DFD6] text-[#0C5A46]',
      glow: 'from-[#0B7A57]/10',
    },
    cyan: {
      topBar: 'from-[#0B7A57] to-[#10B981]',
      iconBg: 'bg-[#E6F5EE] border border-[#C6E8D8] text-[#0B7A57]',
      glow: 'from-[#10B981]/10',
    },
    teal: {
      topBar: 'from-[#063B2C] to-[#10B981]',
      iconBg: 'bg-[#E6F5EE] border border-[#C6E8D8] text-[#0B7A57]',
      glow: 'from-[#0B7A57]/10',
    },
    emerald: {
      topBar: 'from-[#0B7A57] to-[#34D399]',
      iconBg: 'bg-[#E5F4EC] border border-[#BBE2D0] text-[#0B6B4F]',
      glow: 'from-[#10B981]/12',
    },
    violet: {
      topBar: 'from-[#06251D] to-[#C89920]',
      iconBg: 'bg-[#F0EBFA] border border-[#DACCF5] text-[#6D3FBF]',
      glow: 'from-[#6D3FBF]/8',
    },
    indigo: {
      topBar: 'from-[#063B2C] to-[#C89920]',
      iconBg: 'bg-[#063B2C] border border-[#0B5A42] text-[#E5C158]',
      glow: 'from-[#0B6B4F]/10',
    },
    amber: {
      topBar: 'from-[#E5C158] to-[#B88D22]',
      iconBg: 'bg-[#FAF0CE] border border-[#E7CE82] text-[#9A7214]',
      glow: 'from-[#E5C158]/16',
    },
    slate: {
      topBar: 'from-[#2A4A3E] to-[#0B6B4F]',
      iconBg: 'bg-[#F1F5F3] border border-[#D4E2DA] text-[#284D40]',
      glow: 'from-[#2A4A3E]/8',
    },
    rose: {
      topBar: 'from-rose-400 to-rose-600',
      iconBg: 'bg-rose-50 border border-rose-200 text-rose-700',
      glow: 'from-rose-200/35',
    },
  }[accent];

  return (
    <motion.div
      variants={staggerItem}
      whileHover={{ y: -3, scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
      className="group rounded-2xl bg-white border border-[#DFEAE4] shadow-[0_8px_24px_-18px_rgba(5,29,23,0.14)] hover:border-[#0B6B4F]/30 hover:shadow-[0_14px_30px_-18px_rgba(5,29,23,0.2)] px-4 py-4 h-full flex items-center relative overflow-hidden cursor-default transition-all"
    >
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${accentMap.topBar} opacity-75 group-hover:opacity-100 transition-opacity`}
      />
      <div
        className={`pointer-events-none absolute -right-8 -bottom-6 w-32 h-24 bg-gradient-to-tl ${accentMap.glow} to-transparent -skew-x-[22deg] opacity-70 blur-sm`}
      />
      <div className="flex items-center gap-3.5 relative z-10 w-full">
        {Icon && (
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${accentMap.iconBg}`}
          >
            <Icon className="w-5 h-5" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#647E74] truncate">{label}</div>
          <div className="text-xl sm:text-2xl font-extrabold font-mono mt-0.5 leading-tight truncate text-[#08211A] tabular-nums">
            <AnimatedNumber value={value} />
          </div>
          {sub && <div className="text-[11px] text-[#6E877D] mt-0.5 truncate">{sub}</div>}
        </div>
      </div>
    </motion.div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = status.toUpperCase();
  let cls = 'bg-[#F1F5F3] text-[#4C685E] border-[#DCE6E0]';
  if (['VERIFIED', 'ENROLLED', 'SEAT_ALLOTTED', 'CONFIRMED', 'OFFERED', 'RESOLVED', 'REPLIED', 'ACTIVE', 'PAID'].includes(s)) {
    cls = 'bg-[#E5F4EC] text-[#0B6B4F] border-[#BBE2D0]';
  } else if (['QUERY_RAISED', 'WAITLISTED', 'DOC_PENDING', 'OPEN', 'NEW', 'DUE_SOON', 'PENDING'].includes(s)) {
    cls = 'bg-[#FAF0CE] text-[#7A5B10] border-[#E7CE82]';
  } else if (['REJECTED', 'EXPIRED', 'FAILED', 'URGENT', 'HIGH'].includes(s)) {
    cls = 'bg-rose-50 text-rose-700 border-rose-200';
  } else if (['SUBMITTED', 'CREATED', 'IN_PROGRESS', 'REVIEWED'].includes(s)) {
    cls = 'bg-[#E5F2EE] text-[#0C5A46] border-[#C3DFD6]';
  }
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${cls}`}>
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
          ? 'bg-[#EDF8F2] border-[#BFE5D1] text-[#0B5E43]'
          : 'bg-rose-50 border-rose-200 text-rose-900'
      }`}
    >
      {type === 'ok' ? (
        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0B7A57]" />
      ) : (
        <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
      )}
      <span>{message}</span>
    </motion.div>
  );
}

export function ErrorRetryCard({
  title = 'Unable to load this section right now',
  message = 'Please ensure the backend server is reachable and try refreshing.',
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl bg-white border border-[#DFEAE4] p-8 text-center space-y-3 shadow-[0_8px_24px_-18px_rgba(5,29,23,0.14)]"
    >
      <div className="w-11 h-11 mx-auto rounded-2xl bg-[#FAF0CE] text-[#A47914] border border-[#E7CE82] flex items-center justify-center">
        <AlertCircle className="w-5 h-5" />
      </div>
      <p className="text-sm font-extrabold text-[#08211A]">{title}</p>
      <p className="text-xs text-[#647E74] max-w-md mx-auto">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0B3D2E] to-[#11634A] hover:brightness-110 text-white text-xs font-bold shadow-sm transition-all"
      >
        <RefreshCw className="w-3.5 h-3.5 text-[#E5C158]" />
        Retry Loading
      </button>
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
    <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#F1F6F3] border border-[#DCE7E1]">
      {options.map((opt) => {
        const isActive = value === opt.value;
        return (
          <motion.button
            key={opt.value}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`relative px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap ${
              isActive ? 'text-white' : 'text-[#4F6B60] hover:text-[#08211A]'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={`filterChip-${groupId}`}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full bg-[#063B2C] shadow-sm"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
