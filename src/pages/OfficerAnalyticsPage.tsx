import { useEffect, useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { createColumnHelper } from '@tanstack/react-table';
import { motion } from 'framer-motion';
import {
  Download,
  Printer,
  FileCheck2,
  Users,
  CheckCircle2,
  IndianRupee,
  FileText,
  Award,
  ShieldCheck,
  Crown,
  Calendar,
  Scale,
  SlidersHorizontal,
  BarChart3,
  ArrowRight,
  Layers,
  UserCog,
  TrendingUp,
  Filter,
  XCircle,
  ArrowUpRight,
  LayoutGrid,
  Lightbulb,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError, getStoredUser } from '../lib/api.ts';
import { pageVariants, staggerContainer, staggerItem } from '../lib/motion.ts';
import { CATEGORY_LABELS, type CategoryType } from '../../shared/types.ts';
import {
  paginateList,
  validatePercentage,
  type AnalyticsResponseModel,
  type EligibilityMatrixResponseModel,
  type ProgramEligibilityModel,
} from '../common/models.ts';
import { DataTable } from '../common/components/DataTable.tsx';
import { GroupedBarChart } from '../common/components/Charts.tsx';
import { Pagination } from '../common/components/Pagination.tsx';
import { SkeletonKpiGrid, SkeletonTable } from '../common/components/Skeleton.tsx';
import { FilterChips, KpiCard } from '../common/components/UiPrimitives.tsx';

const eligColHelper = createColumnHelper<ProgramEligibilityModel>();

const PROGRAM_DOT_COLORS = ['#2563EB', '#7C3AED', '#10B981', '#0EA5E9', '#F59E0B', '#EC4899'];

const CATEGORY_CHIP_STYLES: Record<
  string,
  { bg: string; border: string; text: string; donut: string }
> = {
  UNRESERVED: {
    bg: 'bg-sky-50/90',
    border: 'border-sky-200/90',
    text: 'text-blue-700',
    donut: '#2563EB',
  },
  OBC: {
    bg: 'bg-emerald-50/90',
    border: 'border-emerald-200/90',
    text: 'text-emerald-700',
    donut: '#10B981',
  },
  SC: {
    bg: 'bg-amber-50/90',
    border: 'border-amber-200/90',
    text: 'text-amber-700',
    donut: '#F59E0B',
  },
  ST: {
    bg: 'bg-violet-50/90',
    border: 'border-violet-200/90',
    text: 'text-violet-700',
    donut: '#7C3AED',
  },
  EWS: {
    bg: 'bg-cyan-50/90',
    border: 'border-cyan-200/90',
    text: 'text-cyan-700',
    donut: '#0EA5E9',
  },
};

export function OfficerAnalyticsPage() {
  const user = getStoredUser();
  const [intakePage, setIntakePage] = useState(0);
  const [intakeViewMode, setIntakeViewMode] = useState<'table' | 'chart'>('table');
  const [cutoffViewMode, setCutoffViewMode] = useState<'selected' | 'all'>('selected');
  const [xiiInput, setXiiInput] = useState<string>('');
  const [categoryInput, setCategoryInput] = useState<CategoryType>('UNRESERVED');
  const [levelFilter, setLevelFilter] = useState<'ALL' | 'UG' | 'PG'>('ALL');
  const [selectedCode, setSelectedCode] = useState<string>('BT-CSE');

  const parsedXii = xiiInput.trim() !== '' ? Number(xiiInput) : null;
  const xiiErr = parsedXii !== null ? validatePercentage(parsedXii, 'Class XII %') : null;
  const validXii = parsedXii !== null && !xiiErr ? parsedXii : null;

  const { data, isLoading } = useQuery({
    queryKey: ['officer-analytics'],
    queryFn: () => apiFetch<AnalyticsResponseModel>('/api/v1/officer/analytics'),
  });

  const { data: eligData, isLoading: eligLoading } = useQuery({
    queryKey: ['dashboard-eligibility-matrix', validXii, categoryInput],
    queryFn: () => {
      const params = new URLSearchParams({ category: categoryInput });
      if (validXii !== null) {
        params.set('xiiPct', String(validXii));
        params.set('entrancePct', String(validXii));
      }
      return apiFetch<EligibilityMatrixResponseModel>(`/api/v1/programs/eligibility?${params.toString()}`);
    },
  });

  const filteredPrograms = useMemo(
    () =>
      (eligData?.programs ?? []).filter(
        (p) => levelFilter === 'ALL' || p.degree_level.toUpperCase().startsWith(levelFilter)
      ),
    [eligData?.programs, levelFilter]
  );

  useEffect(() => {
    if (
      filteredPrograms.length > 0 &&
      !filteredPrograms.some((p) => p.code === selectedCode)
    ) {
      setSelectedCode(filteredPrograms[0].code);
    }
  }, [filteredPrograms, selectedCode]);

  const selectedProgram = useMemo(
    () => filteredPrograms.find((p) => p.code === selectedCode) ?? filteredPrograms[0] ?? null,
    [filteredPrograms, selectedCode]
  );

  const handleExportCsv = async () => {
    try {
      const csv = await apiFetch<string>('/api/v1/officer/export/csv');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'eduadmit_analytics_roster.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Analytics roster CSV exported.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to export analytics CSV.');
    }
  };

  const eligColumns = useMemo(
    () => [
      eligColHelper.accessor('code', {
        header: 'Program',
        cell: (info) => {
          const isActive = info.getValue() === selectedProgram?.code;
          return (
            <button
              type="button"
              onClick={() => setSelectedCode(info.getValue())}
              className={`font-mono text-xs font-extrabold transition-colors text-left ${
                isActive ? 'text-blue-700 underline decoration-blue-400 underline-offset-4' : 'text-slate-800 hover:text-blue-600'
              }`}
            >
              {info.getValue()}
            </button>
          );
        },
      }),
      eligColHelper.accessor('title', {
        header: 'Description',
        cell: (info) => (
          <div className="min-w-[130px] max-w-[180px]">
            <div className="text-[11.5px] font-semibold text-slate-900 leading-snug">{info.getValue()}</div>
            <div className="text-[10px] text-slate-500 truncate">{info.row.original.department}</div>
          </div>
        ),
      }),
      eligColHelper.accessor('total_intake', {
        header: 'Intake',
        cell: (info) => <span className="font-mono text-xs font-semibold">{info.getValue()}</span>,
      }),
      eligColHelper.accessor('effective_cutoff_pct', {
        header: 'Min %',
        cell: (info) => <span className="font-mono text-xs font-bold">{info.getValue()}%</span>,
      }),
      ...(['UNRESERVED', 'OBC', 'SC', 'ST', 'EWS'] as CategoryType[]).map((cat) =>
        eligColHelper.display({
          id: `q_${cat}`,
          header: cat === 'UNRESERVED' ? 'GEN' : cat,
          cell: (info) => {
            const q = info.row.original.quotas.find((item) => item.category === cat);
            return (
              <span
                className={`font-mono text-[11px] ${
                  q && q.vacant_seats > 0 ? 'text-emerald-700 font-semibold' : 'text-rose-500 font-semibold'
                }`}
              >
                {q ? `${q.vacant_seats}/${q.allocated_seats}` : '—'}
              </span>
            );
          },
        })
      ),
      eligColHelper.accessor('prev_year_cutoff', {
        header: 'Prev %',
        cell: (info) => <span className="font-mono text-xs text-slate-700">{info.getValue()}%</span>,
      }),
      eligColHelper.accessor('eligible', {
        header: 'Status',
        cell: (info) =>
          validXii === null ? (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
              Enter %
            </span>
          ) : info.getValue() ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50/90 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="w-3 h-3" /> Eligible
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50/90 text-rose-700 border border-rose-200">
              <XCircle className="w-3 h-3" /> Below
            </span>
          ),
      }),
      eligColHelper.accessor('eligibilityReason', {
        header: 'Remark',
        cell: (info) => (
          <span className="text-[10.5px] text-slate-600 block min-w-[115px] max-w-[165px] leading-snug">
            {validXii === null ? 'Enter Class XII % to evaluate' : info.getValue() ?? '—'}
          </span>
        ),
      }),
    ],
    [selectedProgram?.code, validXii]
  );

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <SkeletonKpiGrid count={4} />
        <SkeletonTable rows={5} cols={6} />
      </div>
    );
  }

  const funnelStages = [
    {
      label: 'Accounts',
      sub: 'Registered',
      count: data.funnel.registered_accounts,
      icon: Users,
      sphere: 'from-sky-400 via-blue-500 to-blue-700',
    },
    {
      label: 'Submitted',
      sub: 'Applications',
      count: data.funnel.submitted_applications,
      icon: FileText,
      sphere: 'from-cyan-400 via-sky-500 to-blue-600',
    },
    {
      label: 'Verified',
      sub: 'Profiles',
      count: data.funnel.docs_verified,
      icon: CheckCircle2,
      sphere: 'from-emerald-400 via-teal-500 to-emerald-700',
    },
    {
      label: 'Allotted',
      sub: 'Seats',
      count: data.funnel.seats_allotted,
      icon: Award,
      sphere: 'from-amber-300 via-amber-500 to-orange-600',
    },
    {
      label: 'Enrolled',
      sub: 'Confirmed',
      count: data.funnel.fee_paid_enrolled,
      icon: ShieldCheck,
      sphere: 'from-violet-400 via-indigo-500 to-purple-700',
    },
  ];

  const categoryRows = data.categoryDistribution ?? [];
  const totalCatAlloc = categoryRows.reduce((s, c) => s + c.allocated, 0);
  const totalCatFilled = categoryRows.reduce((s, c) => s + c.filled, 0);
  const totalIntakeSum = data.programBreakdown.reduce((s, p) => s + p.total_intake, 0);
  const totalFilledSum = data.programBreakdown.reduce((s, p) => s + p.filled_seats, 0);
  const overallFillPct = totalIntakeSum > 0 ? ((totalFilledSum / totalIntakeSum) * 100).toFixed(2) : '0.00';

  const topProgram = [...data.programBreakdown].sort((a, b) => {
    const rateA = a.total_intake > 0 ? a.filled_seats / a.total_intake : 0;
    const rateB = b.total_intake > 0 ? b.filled_seats / b.total_intake : 0;
    return rateB - rateA;
  })[0];
  const topProgramPct =
    topProgram && topProgram.total_intake > 0
      ? ((topProgram.filled_seats / topProgram.total_intake) * 100).toFixed(1)
      : '0.0';

  const pagedIntake = paginateList(data.programBreakdown, intakePage, 4);
  const eligibleCount = validXii === null ? 0 : filteredPrograms.filter((p) => p.eligible).length;

  const programChartData = data.programBreakdown.map((p) => ({
    label: p.code,
    subLabel: p.avg_merit !== null ? `Avg Merit: ${p.avg_merit}` : 'Awaiting Merit Run',
    values: [
      { key: 'intake', label: 'Sanctioned Intake', value: p.total_intake, color: '#93C5FD' },
      { key: 'filled', label: 'Filled Seats', value: p.filled_seats, color: '#2563EB' },
    ],
  }));

  const allProgramsCutoffData = filteredPrograms.map((p) => ({
    label: p.code,
    subLabel: validXii === null ? `Min ${p.effective_cutoff_pct}%` : p.eligible ? 'Eligible' : 'Below Cutoff',
    values: [
      { key: 'eff', label: 'Min Qualifying %', value: p.effective_cutoff_pct, color: '#0EA5E9' },
      { key: 'prev', label: 'Prev Year Cutoff %', value: p.prev_year_cutoff, color: '#7C3AED' },
    ],
  }));

  // Donut math for Statutory Category Quota Utilization
  const donutRadius = 42;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutSum = Math.max(1, totalCatFilled);
  let donutOffset = 0;

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-5"
    >
      {/* Top Executive Glass Header with Sunlit Campus Skyline Backdrop */}
      <div className="no-print glass-panel rounded-2xl p-4 sm:p-5 relative overflow-hidden">
        {/* Soft Architectural Campus & Greenery Skyline SVG Backdrop */}
        <svg
          viewBox="0 0 640 120"
          preserveAspectRatio="xMaxYMax slice"
          className="pointer-events-none absolute right-0 top-0 bottom-0 h-full w-full sm:w-2/3 opacity-45"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="skyFade" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
              <stop offset="38%" stopColor="#E0F2FE" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.85" />
            </linearGradient>
            <linearGradient id="campusBldg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#EFF6FF" />
              <stop offset="100%" stopColor="#BFDBFE" />
            </linearGradient>
          </defs>
          <rect width="640" height="120" fill="url(#skyFade)" />
          {/* Main Modern Campus Block */}
          <rect x="260" y="34" width="135" height="86" rx="4" fill="url(#campusBldg)" stroke="#93C5FD" strokeWidth="1" />
          <rect x="395" y="48" width="95" height="72" rx="3" fill="#DBEAFE" stroke="#93C5FD" strokeWidth="1" />
          <rect x="210" y="56" width="52" height="64" rx="3" fill="#E0F2FE" stroke="#BAE6FD" strokeWidth="1" />
          {/* Campus Windows */}
          {[46, 60, 74, 88].map((y) => (
            <g key={y} fill="#38BDF8" fillOpacity="0.45">
              <rect x="274" y={y} width="16" height="8" rx="1.5" />
              <rect x="298" y={y} width="16" height="8" rx="1.5" />
              <rect x="322" y={y} width="16" height="8" rx="1.5" />
              <rect x="346" y={y} width="16" height="8" rx="1.5" />
              <rect x="368" y={y} width="14" height="8" rx="1.5" />
            </g>
          ))}
          {[60, 74, 88].map((y) => (
            <g key={`w2-${y}`} fill="#60A5FA" fillOpacity="0.4">
              <rect x="406" y={y} width="16" height="8" rx="1.5" />
              <rect x="430" y={y} width="16" height="8" rx="1.5" />
              <rect x="454" y={y} width="16" height="8" rx="1.5" />
            </g>
          ))}
          {/* Sunlit Campus Trees */}
          <circle cx="515" cy="96" r="24" fill="#34D399" fillOpacity="0.42" />
          <circle cx="548" cy="90" r="28" fill="#10B981" fillOpacity="0.38" />
          <circle cx="586" cy="98" r="22" fill="#34D399" fillOpacity="0.45" />
          <circle cx="235" cy="102" r="18" fill="#34D399" fillOpacity="0.35" />
        </svg>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-300 via-amber-500 to-orange-500 text-white flex items-center justify-center shrink-0 glass-sphere">
              <Crown className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight">
                Executive Admission Analytics &amp; Conversion Funnel
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                Real-time intake telemetry across {data.cycle.year_label} • Statutory Quota Utilization
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs font-bold text-slate-800">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              {data.cycle.year_label}
            </span>
            {user && (
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl glass-pill text-xs font-bold text-slate-800">
                <span className="w-5 h-5 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white text-[10px] flex items-center justify-center">
                  {user.full_name.slice(0, 1)}
                </span>
                <span className="truncate max-w-[140px]">
                  {user.role === 'SUPER_ADMIN' ? 'Super Admin' : user.role.replace('_', ' ')}
                </span>
              </span>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl glass-pill text-xs font-bold text-slate-700 hover:text-blue-700 transition-colors"
              title="Export CSV"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl glass-btn-primary text-xs font-bold transition-transform active:scale-95"
              title="Print PDF"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>
        </div>
      </div>

      {/* Row 1: 4 Glossy Multi-Accent Crystal Glass KPI Cards */}
      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 items-stretch"
      >
        <KpiCard
          label="Total Applications"
          value={data.funnel.submitted_applications}
          sub="Active cycle submissions"
          icon={Users}
          accent="blue"
        />
        <KpiCard
          label="Verified Profiles"
          value={data.funnel.docs_verified}
          sub="Split-pane approved"
          icon={FileCheck2}
          accent="emerald"
        />
        <KpiCard
          label="Confirmed Enrollments"
          value={data.funnel.fee_paid_enrolled}
          sub="Webhook settled"
          icon={CheckCircle2}
          accent="violet"
        />
        <KpiCard
          label="Total Tuition Collected"
          value={`₹${data.funnel.total_revenue.toLocaleString('en-IN')}`}
          sub="100% HMAC reconciled"
          icon={IndianRupee}
          accent="amber"
        />
      </motion.div>

      {/* Row 2: Admission Conversion Funnel + Program Intake vs. Filled Seats */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5 items-stretch">
        {/* Admission Conversion Funnel Card */}
        <motion.div
          variants={staggerItem}
          initial="initial"
          animate="animate"
          className="xl:col-span-6 glass-panel rounded-2xl p-4 sm:p-5 h-full flex flex-col justify-between space-y-4"
        >
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white flex items-center justify-center shrink-0 glass-sphere">
              <Filter className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Admission Conversion Funnel</h2>
              <p className="text-[11px] text-slate-500">
                Stage-by-stage applicant progression from registration to enrollment
              </p>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center justify-center sm:justify-between gap-x-5 gap-y-4 sm:gap-1 py-3 px-1 my-auto">
            {funnelStages.map((st, idx) => {
              const Icon = st.icon;
              return (
                <div key={st.label} className="flex items-center justify-center sm:flex-1 min-w-[72px] sm:min-w-0">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: idx * 0.07, type: 'spring', stiffness: 280 }}
                    whileHover={{ y: -4 }}
                    className="flex flex-col items-center text-center"
                  >
                    <div className="relative">
                      <div
                        className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-gradient-to-br ${st.sphere} text-white flex items-center justify-center glass-sphere`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="absolute -bottom-1 -right-1.5 px-1.5 py-0.5 rounded-full bg-white text-slate-900 border border-blue-200 text-[10px] font-extrabold font-mono shadow-sm">
                        {st.count}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-800 mt-2.5 leading-tight">{st.label}</div>
                    <div className="text-[10px] text-slate-400">{st.sub}</div>
                  </motion.div>
                  {idx < funnelStages.length - 1 && (
                    <ArrowRight className="hidden sm:block w-3.5 h-3.5 text-slate-400 mx-1 shrink-0 -mt-5" />
                  )}
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* Program Intake vs. Filled Seats Card */}
        <motion.div
          variants={staggerItem}
          initial="initial"
          animate="animate"
          className="xl:col-span-6 glass-panel rounded-2xl overflow-hidden h-full flex flex-col justify-between"
        >
          <div className="p-4 sm:p-5 pb-2 flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shrink-0 glass-sphere">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Program Intake vs. Filled Seats</h2>
                <p className="text-[11px] text-slate-500">
                  Hover any branch to inspect sanctioned seats, filled count, and average merit
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIntakeViewMode((m) => (m === 'table' ? 'chart' : 'table'))}
              className="w-8 h-8 rounded-xl glass-pill text-blue-700 hover:bg-white transition-colors flex items-center justify-center shrink-0"
              title={intakeViewMode === 'table' ? 'Switch to Graph View' : 'Switch to Table View'}
            >
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          {intakeViewMode === 'chart' ? (
            <div className="px-4 pb-4">
              <GroupedBarChart title="" data={programChartData} />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto px-4 sm:px-5 pb-2">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-blue-100/90 text-[11px] font-bold text-slate-600">
                      <th className="py-2">Program</th>
                      <th className="py-2 text-center">Sanctioned Intake</th>
                      <th className="py-2 text-center">Filled Seats</th>
                      <th className="py-2 text-center">Fill %</th>
                      <th className="py-2 text-center">Avg Merit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-blue-100/50">
                    {pagedIntake.items.map((row, idx) => {
                      const fillPct = row.total_intake
                        ? ((row.filled_seats / row.total_intake) * 100).toFixed(1)
                        : '0.0';
                      const dotColor = PROGRAM_DOT_COLORS[(intakePage * 4 + idx) % PROGRAM_DOT_COLORS.length];
                      return (
                        <tr
                          key={row.program_id}
                          onClick={() => setSelectedCode(row.code)}
                          className="cursor-pointer hover:bg-blue-50/60 transition-colors"
                        >
                          <td className="py-2.5 font-mono font-bold text-slate-800 flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: dotColor }}
                            />
                            {row.code}
                          </td>
                          <td className="py-2.5 font-mono text-center text-slate-700">{row.total_intake}</td>
                          <td className="py-2.5 font-mono text-center font-bold text-emerald-700">
                            {row.filled_seats}
                          </td>
                          <td className="py-2.5 font-mono text-center text-slate-700">{fillPct}%</td>
                          <td className="py-2.5 font-mono text-center font-bold text-slate-900">
                            {row.avg_merit ?? '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {data.programBreakdown.length > 4 && (
                <Pagination
                  pageIndex={pagedIntake.pageIndex}
                  pageSize={pagedIntake.pageSize}
                  totalItems={pagedIntake.totalItems}
                  onPageChange={setIntakePage}
                />
              )}
            </>
          )}
        </motion.div>
      </div>

      {/* Row 3: Statutory Category Quota Utilization (6/12) + Program Eligibility Checker Callout (6/12) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5 items-stretch">
        {/* Statutory Category Quota Utilization */}
        <motion.div
          variants={staggerItem}
          initial="initial"
          animate="animate"
          className="xl:col-span-6 glass-panel rounded-2xl p-4 sm:p-5 h-full flex flex-col justify-between space-y-4"
        >
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shrink-0 glass-sphere">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Statutory Category Quota Utilization</h2>
              <p className="text-[11px] text-slate-500">
                Live filled vs. allocated seats across reservation categories
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="relative w-28 h-28 shrink-0">
              <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
                <circle cx="55" cy="55" r={donutRadius} fill="none" stroke="#DBEAFE" strokeWidth="12" />
                {categoryRows.map((c) => {
                  const style = CATEGORY_CHIP_STYLES[c.category] ?? CATEGORY_CHIP_STYLES.UNRESERVED;
                  const dashLen = (c.filled / donutSum) * donutCircumference;
                  const dashOffset = -donutOffset;
                  donutOffset += dashLen;
                  if (c.filled <= 0) return null;
                  return (
                    <circle
                      key={c.category}
                      cx="55"
                      cy="55"
                      r={donutRadius}
                      fill="none"
                      stroke={style.donut}
                      strokeWidth="12"
                      strokeDasharray={`${dashLen} ${donutCircumference}`}
                      strokeDashoffset={dashOffset}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                <div className="text-sm font-extrabold font-mono text-slate-900 leading-none">
                  {totalCatFilled}
                </div>
                <div className="w-12 h-px bg-blue-200 my-1" />
                <div className="text-xs font-extrabold font-mono text-slate-700 leading-none">
                  {totalCatFilled} / {totalCatAlloc}
                </div>
                <div className="text-[9px] font-bold text-slate-500 mt-1">Seats Filled</div>
              </div>
            </div>

            <div className="flex-1 w-full grid grid-cols-2 sm:grid-cols-3 min-[1360px]:grid-cols-5 gap-2">
              {categoryRows.map((c) => {
                const st = CATEGORY_CHIP_STYLES[c.category] ?? CATEGORY_CHIP_STYLES.UNRESERVED;
                return (
                  <div
                    key={c.category}
                    className={`rounded-xl border ${st.bg} ${st.border} px-2 py-2.5 text-center backdrop-blur-sm shadow-sm flex flex-col justify-center`}
                  >
                    <div className={`text-[9.5px] font-extrabold tracking-tight truncate ${st.text}`}>
                      {c.category}
                    </div>
                    <div className="text-xs font-extrabold font-mono text-slate-900 mt-1 whitespace-nowrap">
                      {c.filled} / {c.allocated}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.div>

        {/* Program Eligibility Checker & Category Seat Matrix Callout */}
        <motion.div
          variants={staggerItem}
          initial="initial"
          animate="animate"
          className="xl:col-span-6 glass-panel rounded-2xl p-4 sm:p-5 h-full flex flex-col justify-between gap-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shrink-0 glass-sphere">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Program Eligibility Checker &amp; Category Seat Matrix
                </h2>
                <p className="text-[11px] text-slate-500">
                  Inspect live statutory reservation seats (vacant/allocated) and cutoff thresholds
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50/95 border border-emerald-200 text-emerald-700 text-xs font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />{' '}
              {validXii === null ? `${filteredPrograms.length} Programs` : `${eligibleCount} Eligible`}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-3">
            <div className="grid grid-cols-2 gap-2.5 flex-1">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Class XII %
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={xiiInput}
                  placeholder="Enter %"
                  onChange={(e) => setXiiInput(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl glass-input text-xs font-mono font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Category
                </label>
                <select
                  value={categoryInput}
                  onChange={(e) => setCategoryInput(e.target.value as CategoryType)}
                  className="w-full px-2.5 py-1.5 rounded-xl glass-input text-xs font-semibold text-slate-800"
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <Link
              to="/eligibility"
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full glass-btn-primary text-xs font-bold whitespace-nowrap transition-transform active:scale-95"
            >
              Start 4-Step Application <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </motion.div>
      </div>

      {/* Row 4: Matched Programs & Seat Matrix Table (8/12) + Program Cutoffs vs. Class XII Chart (4/12) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5 items-stretch">
        <div className="xl:col-span-8 h-full">
          <DataTable
            title={`Matched Programs & Seat Matrix (${eligData?.cycle.year_label ?? data.cycle.year_label})`}
            titleIcon={
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600 to-sky-500 text-white flex items-center justify-center shrink-0">
                <LayoutGrid className="w-3.5 h-3.5" />
              </div>
            }
            data={filteredPrograms}
            columns={eligColumns}
            isLoading={eligLoading}
            compactFooter
            fillHeight
            showSearch={false}
            defaultPageSize={4}
            pageSizeOptions={[4, 6]}
            headerExtra={
              <FilterChips
                value={levelFilter}
                onChange={setLevelFilter}
                options={[
                  { value: 'ALL', label: 'All' },
                  { value: 'UG', label: 'UG' },
                  { value: 'PG', label: 'PG' },
                ]}
              />
            }
          />
        </div>

        <div className="xl:col-span-4 h-full">
          {cutoffViewMode === 'all' ? (
            <div className="space-y-2 h-full flex flex-col justify-between">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setCutoffViewMode('selected')}
                  className="px-3 py-1 rounded-lg glass-pill text-[11px] font-bold text-blue-700"
                >
                  Focus Selected ({selectedProgram?.code})
                </button>
              </div>
              <GroupedBarChart
                title="Program Cutoffs vs. Class XII %"
                data={allProgramsCutoffData}
                maxVal={100}
                valueSuffix="%"
                referenceLine={
                  validXii !== null
                    ? { value: validXii, label: `XII (${validXii}%)`, color: '#F59E0B' }
                    : undefined
                }
              />
            </div>
          ) : (
            <motion.div
              variants={staggerItem}
              initial="initial"
              animate="animate"
              className="glass-panel rounded-2xl p-4 sm:p-5 h-full flex flex-col justify-between space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white flex items-center justify-center shrink-0 glass-sphere">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                      Program Cutoffs vs. Your Class XII Aggregate
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold text-slate-600 mt-1">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-sky-500" /> Min Qualifying %
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-violet-600" /> Prev Year %
                      </span>
                      {validXii !== null && (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <span className="w-2 h-2 rounded-full bg-amber-500" /> Class XII ({validXii}%)
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCutoffViewMode('all')}
                  className="px-2 py-1 rounded-lg glass-pill text-[10px] font-bold text-blue-700 shrink-0"
                >
                  All
                </button>
              </div>

              {selectedProgram && (
                <div className="flex flex-col sm:flex-row items-stretch gap-3 flex-1">
                  <div className="flex-1 flex flex-col justify-end">
                    <div className="relative h-48 sm:min-h-[192px] sm:flex-1 border-b border-blue-100 px-2 pt-6 flex items-end justify-around gap-2.5">
                      {/* Dashed threshold line */}
                      {validXii !== null && (
                        <div
                          className="absolute left-0 right-0 border-t-2 border-dashed border-amber-500/80 z-10 pointer-events-none"
                          style={{ bottom: `${Math.min(100, validXii)}%` }}
                        />
                      )}

                      {[
                        {
                          label: 'Min %',
                          val: selectedProgram.effective_cutoff_pct,
                          grad: 'from-sky-400 via-blue-500 to-blue-600',
                        },
                        {
                          label: 'Prev %',
                          val: selectedProgram.prev_year_cutoff,
                          grad: 'from-violet-400 via-indigo-500 to-purple-600',
                        },
                        ...(validXii !== null
                          ? [
                              {
                                label: 'Class XII',
                                val: validXii,
                                grad: 'from-amber-200 via-amber-300 to-orange-300',
                              },
                            ]
                          : []),
                      ].map((bar) => (
                        <div key={bar.label} className="flex-1 h-full flex flex-col items-center justify-end gap-1">
                          <span className="text-[11px] font-mono font-extrabold text-slate-800">
                            {bar.val}%
                          </span>
                          <motion.div
                            initial={{ height: 0 }}
                            animate={{ height: `${Math.max(8, Math.min(92, bar.val * 0.85))}%` }}
                            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                            className={`w-full max-w-[46px] rounded-t-xl bg-gradient-to-t ${bar.grad} shadow-md border border-white/75`}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="text-center text-xs font-extrabold font-mono text-slate-900 pt-2">
                      {selectedProgram.code}
                    </div>
                  </div>

                  {/* Dedicated Frosted Status Panel matching mockup right column */}
                  <div
                    className={`sm:w-28 shrink-0 rounded-2xl border p-3 flex flex-col items-center justify-center text-center gap-2 ${
                      validXii === null
                        ? 'bg-slate-50/75 border-slate-200/80 text-slate-700'
                        : selectedProgram.eligible
                        ? 'bg-emerald-50/75 border-emerald-200/80 text-emerald-700'
                        : 'bg-rose-50/75 border-rose-200/80 text-rose-700'
                    }`}
                  >
                    {validXii === null ? (
                      <>
                        <div className="w-10 h-10 rounded-full bg-slate-200/80 text-slate-600 flex items-center justify-center">
                          <ShieldCheck className="w-5 h-5" />
                        </div>
                        <span className="text-[11px] font-bold leading-tight">Enter %</span>
                      </>
                    ) : selectedProgram.eligible ? (
                      <>
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-white flex items-center justify-center glass-sphere">
                          <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-extrabold">Eligible</span>
                      </>
                    ) : (
                      <>
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-rose-400 to-pink-600 text-white flex items-center justify-center glass-sphere">
                          <XCircle className="w-5 h-5" />
                        </div>
                        <span className="text-[11px] font-extrabold leading-tight">Below Cutoff</span>
                      </>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </div>
      </div>

      {/* Row 5: Governance Console Shortcuts (7/12) + Quick Insights (5/12) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5 items-stretch">
        <motion.div
          variants={staggerItem}
          initial="initial"
          animate="animate"
          className="xl:col-span-7 glass-panel rounded-2xl p-4 sm:p-5 h-full flex flex-col justify-between space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white flex items-center justify-center shrink-0 glass-sphere">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Academic Cycle, Category Quotas &amp; RBAC Governance Console
                </h2>
                <p className="text-[11px] text-slate-500">
                  Configuration mapped to academic_cycles, program_quotas, and users
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
              {data.cycle.year_label}
            </span>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <Link
              to={user?.role === 'SUPER_ADMIN' ? '/admin/cycles' : '/officer/merit'}
              className="glass-pill rounded-xl p-3 flex items-center gap-2.5 hover:bg-white transition-colors group"
            >
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div className="text-xs font-bold text-slate-800 leading-tight">
                {user?.role === 'SUPER_ADMIN'
                  ? 'Composite Merit & Cycle Rules'
                  : 'Execute Merit Engine'}
              </div>
            </Link>

            <Link
              to={user?.role === 'SUPER_ADMIN' ? '/admin/cycles' : '/verifier/workbench'}
              className="glass-pill rounded-xl p-3 flex items-center gap-2.5 hover:bg-white transition-colors group"
            >
              <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Layers className="w-4 h-4" />
              </div>
              <div className="text-xs font-bold text-slate-800 leading-tight">
                {user?.role === 'SUPER_ADMIN'
                  ? 'Program Quota Matrix'
                  : 'Document Verification Queue'}
              </div>
            </Link>

            <Link
              to={user?.role === 'SUPER_ADMIN' ? '/admin/cycles' : '/admin/audit'}
              className="glass-pill rounded-xl p-3 flex items-center gap-2.5 hover:bg-white transition-colors group"
            >
              <div className="w-8 h-8 rounded-lg bg-violet-100 text-violet-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <UserCog className="w-4 h-4" />
              </div>
              <div className="text-xs font-bold text-slate-800 leading-tight">
                {user?.role === 'SUPER_ADMIN' ? 'User & RBAC Access Control' : 'Immutable Audit Ledger'}
              </div>
            </Link>
          </div>
        </motion.div>

        <motion.div
          variants={staggerItem}
          initial="initial"
          animate="animate"
          className="xl:col-span-5 glass-panel rounded-2xl p-4 sm:p-5 h-full flex flex-col justify-between space-y-3"
        >
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-300 via-amber-500 to-orange-500 text-white flex items-center justify-center shrink-0 glass-sphere">
              <Lightbulb className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-bold text-slate-900">Quick Insights</h2>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
            <div className="space-y-2 text-xs text-slate-700 flex-1 min-w-0">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Total Applications: <strong className="font-mono">{data.funnel.submitted_applications}</strong> | Confirmed Enrollments:{' '}
                  <strong className="font-mono">{data.funnel.fee_paid_enrolled}</strong>
                </span>
              </div>
              <div className="flex items-start gap-2">
                <TrendingUp className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  Overall Seat Fill Rate:{' '}
                  <strong className="font-mono">
                    {overallFillPct}% ({totalFilledSum} / {totalIntakeSum})
                  </strong>
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Award className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Top Program:{' '}
                  <strong className="font-mono">
                    {topProgram ? `${topProgram.code} (${topProgramPct}% Fill Rate)` : '—'}
                  </strong>
                </span>
              </div>
            </div>

            {/* Rising 3D Crystal Blue Bar Chart & Upward Arrow SVG aligned cleanly beside insights */}
            <svg
              viewBox="0 0 160 92"
              className="w-36 h-20 shrink-0 self-end opacity-90"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="insightBar" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#60A5FA" />
                  <stop offset="100%" stopColor="#2563EB" />
                </linearGradient>
                <linearGradient id="insightArrow" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="#93C5FD" />
                  <stop offset="100%" stopColor="#3B82F6" />
                </linearGradient>
              </defs>
              <rect x="16" y="68" width="16" height="24" rx="3" fill="url(#insightBar)" opacity="0.65" />
              <rect x="40" y="56" width="16" height="36" rx="3" fill="url(#insightBar)" opacity="0.75" />
              <rect x="64" y="44" width="16" height="48" rx="3" fill="url(#insightBar)" opacity="0.82" />
              <rect x="88" y="30" width="16" height="62" rx="3" fill="url(#insightBar)" opacity="0.9" />
              <rect x="112" y="16" width="16" height="76" rx="3" fill="url(#insightBar)" />
              <path
                d="M10 66 L102 14 L94 9 L126 6 L116 32 L109 22 L14 72 Z"
                fill="url(#insightArrow)"
                opacity="0.92"
              />
            </svg>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
