import React from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { staggerItem } from '../../lib/motion.ts';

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
    <div className="bg-white rounded-2xl border border-teal-900/10 p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight">{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="text-xs text-slate-500 leading-relaxed">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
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
  accent?: 'teal' | 'cyan' | 'emerald' | 'amber' | 'slate' | 'rose' | 'indigo';
}) {
  const accentMap = {
    teal: { val: 'text-teal-700', iconBg: 'bg-teal-50 text-teal-700 border-teal-200/80' },
    cyan: { val: 'text-cyan-700', iconBg: 'bg-cyan-50 text-cyan-700 border-cyan-200/80' },
    indigo: { val: 'text-teal-700', iconBg: 'bg-teal-50 text-teal-700 border-teal-200/80' },
    emerald: { val: 'text-emerald-700', iconBg: 'bg-emerald-50 text-emerald-700 border-emerald-200/80' },
    amber: { val: 'text-amber-700', iconBg: 'bg-amber-50 text-amber-700 border-amber-200/80' },
    slate: { val: 'text-slate-900', iconBg: 'bg-slate-100 text-slate-700 border-slate-200' },
    rose: { val: 'text-rose-700', iconBg: 'bg-rose-50 text-rose-700 border-rose-200/80' },
  }[accent];

  return (
    <motion.div
      variants={staggerItem}
      whileHover={{ y: -2 }}
      className="bg-white rounded-2xl border border-teal-900/10 p-4 sm:p-5 shadow-sm hover:shadow-md transition-shadow"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</span>
        {Icon && (
          <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${accentMap.iconBg}`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
      <div className={`text-2xl sm:text-3xl font-extrabold font-mono mt-2 ${accentMap.val}`}>{value}</div>
      {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
    </motion.div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = status.toUpperCase();
  let cls = 'bg-slate-100 text-slate-700 border-slate-200';
  if (['VERIFIED', 'ENROLLED', 'SEAT_ALLOTTED', 'CONFIRMED', 'OFFERED'].includes(s)) {
    cls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (['QUERY_RAISED', 'WAITLISTED', 'DOC_PENDING'].includes(s)) {
    cls = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (['REJECTED', 'EXPIRED', 'FAILED'].includes(s)) {
    cls = 'bg-rose-50 text-rose-700 border-rose-200';
  } else if (['SUBMITTED', 'CREATED'].includes(s)) {
    cls = 'bg-teal-50 text-teal-800 border-teal-200';
  }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${cls}`}>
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
      className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2.5 ${
        type === 'ok'
          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
          : 'bg-rose-50 border-rose-200 text-rose-800'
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
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
            value === opt.value
              ? 'bg-[#061E24] text-white shadow-sm'
              : 'bg-slate-100 hover:bg-teal-50 text-slate-600 hover:text-teal-800'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
