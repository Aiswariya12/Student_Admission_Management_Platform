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
  TrendingUp,
  Clock,
  SlidersHorizontal,
  Layers,
  UserCog,
  ArrowRight,
  XCircle,
  GraduationCap,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError, getStoredUser } from '../lib/api.ts';
import { pageVariants } from '../lib/motion.ts';
import { CATEGORY_LABELS, type CategoryType } from '../../shared/types.ts';
import {
  validatePercentage,
  type AnalyticsResponseModel,
  type EligibilityMatrixResponseModel,
  type ProgramEligibilityModel,
} from '../common/models.ts';
import { DataTable } from '../common/components/DataTable.tsx';
import { SkeletonKpiGrid, SkeletonTable } from '../common/components/Skeleton.tsx';
import { ErrorRetryCard, FilterChips } from '../common/components/UiPrimitives.tsx';
import {
  FunnelBarList,
  GroupedIntakeBarChart,
  InsightsBannerRow,
  QuotaDonutCard,
  SparkKpiCard,
} from '../components/SuiteDashboardPrimitives.tsx';

const eligColHelper = createColumnHelper<ProgramEligibilityModel>();

const CATEGORY_DONUT_COLORS: Record<string, string> = {
  UNRESERVED: '#064E3B',
  OBC: '#0D9468',
  SC: '#C69F3D',
  ST: '#84B89B',
  EWS: '#3E6B59',
};

export function OfficerAnalyticsPage() {
  const user = getStoredUser();
  const [xiiInput, setXiiInput] = useState<string>('');
  const [categoryInput, setCategoryInput] = useState<CategoryType>('UNRESERVED');
  const [levelFilter, setLevelFilter] = useState<'ALL' | 'UG' | 'PG'>('ALL');
  const [selectedCode, setSelectedCode] = useState<string>('BT-CSE');

  const parsedXii = xiiInput.trim() !== '' ? Number(xiiInput) : null;
  const xiiErr = parsedXii !== null ? validatePercentage(parsedXii, 'Class XII %') : null;
  const validXii = parsedXii !== null && !xiiErr ? parsedXii : null;

  const { data, isLoading, isError, refetch } = useQuery({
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
                isActive ? 'text-[#0B6B4F] underline decoration-[#C69F3D] underline-offset-4' : 'text-slate-800 hover:text-[#0B6B4F]'
              }`}
            >
              {info.getValue()}
            </button>
          );
        },
      }),
      eligColHelper.accessor('title', {
        header: 'Program Name',
        cell: (info) => (
          <div className="min-w-[135px] max-w-[200px]">
            <div className="text-[11.5px] font-semibold text-[#08211A] leading-snug">{info.getValue()}</div>
          </div>
        ),
      }),
      eligColHelper.accessor('total_intake', {
        header: 'Intake',
        cell: (info) => <span className="font-mono text-xs font-semibold text-slate-700">{info.getValue()}</span>,
      }),
      ...(['UNRESERVED', 'OBC', 'SC', 'ST', 'EWS'] as const).map((cat) =>
        eligColHelper.display({
          id: `quota-${cat}`,
          header: cat === 'UNRESERVED' ? 'GEN' : cat,
          cell: (info) => {
            const q = info.row.original.quotas.find((item) => item.category === cat);
            return (
              <span
                className={`font-mono text-[11px] ${
                  q && q.vacant_seats > 0 ? 'text-[#0B6B4F] font-semibold' : 'text-rose-500 font-semibold'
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
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
              Enter %
            </span>
          ) : info.getValue() ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E6F5EE] text-[#0B6B4F]">
              <CheckCircle2 className="w-3 h-3" /> Eligible
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700">
              <XCircle className="w-3 h-3" /> Below
            </span>
          ),
      }),
    ],
    [selectedProgram?.code, validXii]
  );

  if (isLoading) {
    return (
      <div className="space-y-5">
        <SkeletonKpiGrid count={4} />
        <SkeletonTable rows={5} cols={6} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-4 max-w-[1440px] mx-auto">
        <ErrorRetryCard
          title="Unable to load executive analytics"
          message="Could not fetch admission funnel telemetry right now. Please try again."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const f = data.funnel;
  const baseCount = Math.max(1, f.registered_accounts, f.submitted_applications);
  const subBase = Math.max(1, f.submitted_applications);
  const verifyRate = f.submitted_applications > 0 ? Math.round((f.docs_verified / f.submitted_applications) * 1000) / 10 : 0;
  const enrollRate = f.submitted_applications > 0 ? Math.round((f.fee_paid_enrolled / f.submitted_applications) * 1000) / 10 : 0;

  const totalIntakeSum = data.programBreakdown.reduce((s, p) => s + p.total_intake, 0);
  const totalFilledSum = data.programBreakdown.reduce((s, p) => s + p.filled_seats, 0);
  const overallFillPct = totalIntakeSum > 0 ? ((totalFilledSum / totalIntakeSum) * 100).toFixed(1) : '0.0';

  const topProgram = [...data.programBreakdown].sort((a, b) => {
    const rateA = a.total_intake > 0 ? a.filled_seats / a.total_intake : 0;
    const rateB = b.total_intake > 0 ? b.filled_seats / b.total_intake : 0;
    return rateB - rateA;
  })[0];
  const topProgramPct =
    topProgram && topProgram.total_intake > 0
      ? ((topProgram.filled_seats / topProgram.total_intake) * 100).toFixed(1)
      : '0.0';

  const funnelSteps = [
    {
      label: 'Accounts',
      count: f.registered_accounts,
      pctOfBase: (f.registered_accounts / baseCount) * 100,
      convFromPrev: null,
      icon: Users,
      gradient: 'bg-gradient-to-r from-[#043628] to-[#0A5E46]',
    },
    {
      label: 'Submitted',
      count: f.submitted_applications,
      pctOfBase: (f.submitted_applications / baseCount) * 100,
      convFromPrev: f.registered_accounts > 0 ? (f.submitted_applications / f.registered_accounts) * 100 : 0,
      icon: FileText,
      gradient: 'bg-gradient-to-r from-[#064E3B] to-[#0B7756]',
    },
    {
      label: 'Verified',
      count: f.docs_verified,
      pctOfBase: (f.docs_verified / baseCount) * 100,
      convFromPrev: f.submitted_applications > 0 ? (f.docs_verified / f.submitted_applications) * 100 : 0,
      icon: ShieldCheck,
      gradient: 'bg-gradient-to-r from-[#0B6B4F] to-[#11966B]',
    },
    {
      label: 'Allotted',
      count: f.seats_allotted,
      pctOfBase: (f.seats_allotted / baseCount) * 100,
      convFromPrev: f.docs_verified > 0 ? (f.seats_allotted / f.docs_verified) * 100 : 0,
      icon: Award,
      gradient: 'bg-gradient-to-r from-[#0F8460] to-[#19A978]',
    },
    {
      label: 'Enrolled',
      count: f.fee_paid_enrolled,
      pctOfBase: (f.fee_paid_enrolled / baseCount) * 100,
      convFromPrev: f.seats_allotted > 0 ? (f.fee_paid_enrolled / f.seats_allotted) * 100 : 0,
      icon: GraduationCap,
      gradient: 'bg-gradient-to-r from-[#B89029] to-[#E2BE5B]',
      isGold: true,
    },
  ];

  const intakeChartData = data.programBreakdown.slice(0, 6).map((p) => ({
    label: p.code.replace('BT-', '').replace('PG-', ''),
    primary: p.total_intake,
    secondary: p.filled_seats,
    meta: p.avg_merit !== null ? `Avg Merit: ${p.avg_merit}` : 'Awaiting Merit Run',
  }));

  const categoryRows = data.categoryDistribution ?? [];
  const totalCatAlloc = categoryRows.reduce((s, c) => s + c.allocated, 0);
  const totalCatFilled = categoryRows.reduce((s, c) => s + c.filled, 0);
  const quotaUtilPct = totalCatAlloc > 0 ? (totalCatFilled / totalCatAlloc) * 100 : 0;

  const donutSlices = categoryRows.map((c) => ({
    label: c.category === 'UNRESERVED' ? 'General' : c.category,
    value: c.filled > 0 ? c.filled : c.allocated,
    subText: `${c.filled}/${c.allocated}`,
    color: CATEGORY_DONUT_COLORS[c.category] ?? '#0B6B4F',
  }));

  const progFilledSpark = data.programBreakdown.map((p) => p.filled_seats);
  const progIntakeSpark = data.programBreakdown.map((p) => p.total_intake);
  const pendingDocsCount = Math.max(0, f.submitted_applications - f.docs_verified);

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-5"
    >
      {/* Page Title & Action Row matching reference */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[1.75rem] font-extrabold text-[#061F18] tracking-tight leading-tight">
            Analytics Overview
          </h1>
          <p className="text-xs sm:text-[13px] text-[#5D766D] mt-0.5">
            Track live applications, verification, conversion and revenue for {data.cycle.year_label}.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-pill text-xs font-bold text-[#1D3B32] hover:text-[#0B6B4F]"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      {/* Row 1: 4 Signature Sparkline KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SparkKpiCard
          label="Total Applications"
          value={f.submitted_applications}
          badgeText={`${f.registered_accounts} Accounts`}
          badgeTone="emerald"
          subCaption={`Cycle ${data.cycle.year_label}`}
          icon={Users}
          tone="emerald"
          sparkValues={progIntakeSpark.length >= 2 ? [1, f.registered_accounts, f.submitted_applications, ...progIntakeSpark] : [1, 2, 3]}
        />
        <SparkKpiCard
          label="Verified Applications"
          value={f.docs_verified}
          badgeText={`${verifyRate}% Rate`}
          badgeTone="emerald"
          subCaption={`${pendingDocsCount} awaiting verification`}
          icon={FileCheck2}
          tone="emerald"
          sparkValues={[0, Math.max(1, f.docs_verified / 3), Math.max(1, f.docs_verified / 1.5), f.docs_verified]}
        />
        <SparkKpiCard
          label="Enrollments"
          value={f.fee_paid_enrolled}
          badgeText={`${enrollRate}% Conv.`}
          badgeTone="gold"
          subCaption={`${f.seats_allotted} seats allotted`}
          icon={GraduationCap}
          tone="gold"
          sparkValues={[0, f.seats_allotted / 2, f.seats_allotted, f.fee_paid_enrolled]}
        />
        <SparkKpiCard
          label="Tuition Collected"
          value={`₹${f.total_revenue.toLocaleString('en-IN')}`}
          unit="INR"
          badgeText={`${overallFillPct}% Filled`}
          badgeTone="emerald"
          subCaption={`${totalFilledSum} / ${totalIntakeSum} sanctioned seats`}
          icon={IndianRupee}
          tone="emerald"
          sparkValues={progFilledSpark.length >= 2 ? progFilledSpark : [0, f.fee_paid_enrolled, f.total_revenue > 0 ? 10 : 1]}
        />
      </div>

      {/* Row 2: 3-Column Bento Grid (Conversion Funnel • Intake vs Filled • Category Quota) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-5">
          <FunnelBarList
            title="Conversion Funnel"
            subtitle="Application to enrollment journey"
            actionLabel="View details"
            actionTo="/officer/merit"
            steps={funnelSteps}
            summaryText={`Overall conversion rate: ${((f.fee_paid_enrolled / subBase) * 100).toFixed(1)}% from submitted applications`}
          />
        </div>

        <div className="lg:col-span-4">
          <GroupedIntakeBarChart
            title="Program Intake vs Filled"
            subtitle={`Seats by branch • ${data.cycle.year_label}`}
            primaryLabel="Intake"
            secondaryLabel="Filled"
            data={intakeChartData}
          />
        </div>

        <div className="lg:col-span-3">
          <QuotaDonutCard
            title="Category Quota"
            subtitle={totalCatFilled > 0 ? 'Distribution of filled seats' : 'Distribution of allocated seats'}
            slices={donutSlices}
            centerValue={(totalCatFilled > 0 ? totalCatFilled : totalCatAlloc).toLocaleString('en-IN')}
            centerLabel={totalCatFilled > 0 ? 'Filled Seats' : 'Total Quota'}
            utilizationLabel="Quota utilization"
            utilizationPct={quotaUtilPct}
          />
        </div>
      </div>

      {/* Row 3: Key Insights + Dark Forest Export Banner */}
      <InsightsBannerRow
        insights={[
          {
            icon: TrendingUp,
            tone: 'emerald',
            content: topProgram ? (
              <span>
                <strong>{topProgram.code}</strong> leads with <strong>{topProgramPct}%</strong> filled
                ({topProgram.filled_seats}/{topProgram.total_intake} seats).
              </span>
            ) : (
              <span>Add programs to begin tracking branch fill velocity.</span>
            ),
          },
          {
            icon: Clock,
            tone: 'gold',
            content: (
              <span>
                <strong>{pendingDocsCount}</strong> profile(s) currently awaiting document verification
                in the faculty queue.
              </span>
            ),
          },
          {
            icon: IndianRupee,
            tone: 'emerald',
            content: (
              <span>
                <strong>₹{f.total_revenue.toLocaleString('en-IN')}</strong> collected across{' '}
                <strong>{f.fee_paid_enrolled}</strong> confirmed enrollment(s).
              </span>
            ),
          },
        ]}
        bannerTitle="Need offline data?"
        bannerSubtitle="Export full analytics, merit lists & PDF reports."
        primaryActionLabel="Export CSV"
        onPrimaryAction={handleExportCsv}
        secondaryActionLabel="Reports & PDF"
        secondaryActionTo="/officer/reports"
      />

      {/* Row 4: Live Eligibility Preview & Seat Matrix */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-extrabold text-[#08211A]">
              Live Program Eligibility &amp; Category Seat Matrix ({eligData?.cycle.year_label ?? data.cycle.year_label})
            </h2>
            <p className="text-[11px] text-[#667F76] mt-0.5">
              Quickly screen vacant statutory seats across all branches or jump into governance tools.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="number"
              min={0}
              max={100}
              step="0.1"
              value={xiiInput}
              onChange={(e) => setXiiInput(e.target.value)}
              placeholder="Class XII %..."
              className="w-28 px-3 py-1.5 rounded-xl glass-input text-xs font-mono"
            />
            <select
              value={categoryInput}
              onChange={(e) => setCategoryInput(e.target.value as CategoryType)}
              className="px-3 py-1.5 rounded-xl glass-input text-xs font-semibold text-slate-800"
            >
              {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
            <FilterChips
              value={levelFilter}
              onChange={setLevelFilter}
              options={[
                { value: 'ALL', label: 'All' },
                { value: 'UG', label: 'UG' },
                { value: 'PG', label: 'PG' },
              ]}
            />
          </div>
        </div>
        {xiiErr && <p className="text-[11px] font-semibold text-rose-600">{xiiErr}</p>}

        <DataTable
          title="Vacant Seats by Statutory Category"
          data={filteredPrograms}
          columns={eligColumns}
          isLoading={eligLoading}
          compactFooter
          showSearch={false}
          defaultPageSize={6}
          pageSizeOptions={[4, 6, 10]}
        />
      </div>

      {/* Row 5: Quick Governance Actions */}
      <div className="grid sm:grid-cols-3 gap-3.5">
        {[
          {
            to: user?.role === 'SUPER_ADMIN' ? '/admin/cycles' : '/officer/merit',
            icon: SlidersHorizontal,
            title: user?.role === 'SUPER_ADMIN' ? 'Cycle Year, Dates & Merit Rules' : 'Execute Merit Engine',
            desc: 'Set admission year, dates & 40/60 weights',
          },
          {
            to: user?.role === 'SUPER_ADMIN' ? '/officer/waitlist' : '/verifier/workbench',
            icon: Layers,
            title: user?.role === 'SUPER_ADMIN' ? 'Waiting List & Auto-Promote' : 'Document Verification Queue',
            desc: 'Manage open seats and pending docs',
          },
          {
            to: '/admin/audit',
            icon: UserCog,
            title: 'Immutable Audit Trail',
            desc: 'Inspect all security & admin events',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              to={card.to}
              className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3 group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#E5F4EC] text-[#0B6B4F] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#08211A] truncate">{card.title}</div>
                  <div className="text-[11px] text-[#667F76] truncate">{card.desc}</div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#0B6B4F] shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          );
        })}
      </div>
    </motion.div>
  );
}
