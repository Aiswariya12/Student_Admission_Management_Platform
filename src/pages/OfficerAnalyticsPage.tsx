import { useMemo } from 'react';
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
  ChevronRight,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError } from '../lib/api.ts';
import { pageVariants, staggerContainer } from '../lib/motion.ts';
import type { AnalyticsResponseModel } from '../common/models.ts';
import { DataTable } from '../common/components/DataTable.tsx';
import { DonutRingChart, GroupedBarChart } from '../common/components/Charts.tsx';
import { SkeletonKpiGrid, SkeletonTable } from '../common/components/Skeleton.tsx';
import { KpiCard, PageHeader } from '../common/components/UiPrimitives.tsx';

type ProgramRow = AnalyticsResponseModel['programBreakdown'][number];
const colHelper = createColumnHelper<ProgramRow>();

const CATEGORY_COLORS: Record<string, string> = {
  UNRESERVED: '#2563EB',
  OBC: '#10B981',
  SC: '#F59E0B',
  ST: '#7C3AED',
  EWS: '#0EA5E9',
};

export function OfficerAnalyticsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['officer-analytics'],
    queryFn: () => apiFetch<AnalyticsResponseModel>('/api/v1/officer/analytics'),
  });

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

  const columns = useMemo(
    () => [
      colHelper.accessor('code', {
        header: 'Code',
        cell: (info) => <span className="font-mono text-xs font-bold text-slate-800">{info.getValue()}</span>,
      }),
      colHelper.accessor('title', {
        header: 'Program',
        cell: (info) => <span className="text-xs font-semibold text-slate-900">{info.getValue()}</span>,
      }),
      colHelper.accessor('total_intake', {
        header: 'Intake',
        cell: (info) => <span className="font-mono text-xs">{info.getValue()}</span>,
      }),
      colHelper.accessor('filled_seats', {
        header: 'Filled',
        cell: (info) => <span className="font-mono text-xs font-bold text-emerald-700">{info.getValue()}</span>,
      }),
      colHelper.display({
        id: 'fillPct',
        header: 'Fill %',
        cell: (info) => {
          const p = info.row.original;
          const pct = p.total_intake ? ((p.filled_seats / p.total_intake) * 100).toFixed(1) : '0.0';
          return <span className="font-mono text-xs">{pct}%</span>;
        },
      }),
      colHelper.accessor('avg_merit', {
        header: 'Avg Merit',
        cell: (info) => (
          <span className="font-mono text-xs font-bold text-blue-700">{info.getValue() ?? '—'}</span>
        ),
      }),
    ],
    []
  );

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <SkeletonKpiGrid count={4} />
        <SkeletonTable rows={5} cols={5} />
      </div>
    );
  }

  const funnelStages = [
    {
      label: 'Registered',
      count: data.funnel.registered_accounts,
      icon: Users,
      grad: 'from-blue-600 to-sky-500',
      color: '#2563EB',
    },
    {
      label: 'Submitted',
      count: data.funnel.submitted_applications,
      icon: FileText,
      grad: 'from-sky-500 to-cyan-500',
      color: '#0EA5E9',
    },
    {
      label: 'Verified',
      count: data.funnel.docs_verified,
      icon: ShieldCheck,
      grad: 'from-emerald-500 to-teal-500',
      color: '#10B981',
    },
    {
      label: 'Allotted',
      count: data.funnel.seats_allotted,
      icon: Award,
      grad: 'from-violet-500 to-indigo-600',
      color: '#7C3AED',
    },
    {
      label: 'Enrolled',
      count: data.funnel.fee_paid_enrolled,
      icon: CheckCircle2,
      grad: 'from-amber-500 to-orange-500',
      color: '#F59E0B',
    },
  ];

  const funnelChartData = funnelStages.map((s) => ({
    label: s.label,
    values: [{ key: 'count', label: 'Candidates', value: s.count, color: s.color }],
  }));

  const programChartData = data.programBreakdown.map((p) => ({
    label: p.code,
    subLabel: p.avg_merit !== null ? `Avg Merit: ${p.avg_merit}` : 'Awaiting Merit Run',
    values: [
      { key: 'intake', label: 'Sanctioned Intake', value: p.total_intake, color: '#93C5FD' },
      { key: 'filled', label: 'Filled Seats', value: p.filled_seats, color: '#2563EB' },
    ],
  }));

  const categoryRows = data.categoryDistribution ?? [];
  const totalCatAlloc = categoryRows.reduce((s, c) => s + c.allocated, 0);
  const totalCatFilled = categoryRows.reduce((s, c) => s + c.filled, 0);
  const categorySegments = categoryRows.map((c) => ({
    label: c.category,
    value: c.filled,
    total: c.allocated,
    color: CATEGORY_COLORS[c.category] ?? '#2563EB',
  }));

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-6"
    >
      <div className="no-print">
        <PageHeader
          title="Executive Admission Analytics & Conversion Funnel"
          subtitle={`Real-time intake telemetry across ${data.cycle.year_label} • Statutory Quota Utilization`}
          actions={
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-pill text-xs font-bold text-slate-700 hover:text-blue-700 transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold transition-transform active:scale-95"
              >
                <Printer className="w-3.5 h-3.5" /> Download Report PDF
              </button>
            </>
          }
        />
      </div>

      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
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

      {/* Visual Stage Progression Pipeline */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Admission Conversion Pipeline</h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Live stage-by-stage applicant counts across {data.cycle.year_label}
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {funnelStages.map((st, idx) => {
            const Icon = st.icon;
            return (
              <motion.div
                key={st.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06 }}
                className="glass-pill rounded-2xl p-3.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-full bg-gradient-to-br ${st.grad} text-white flex items-center justify-center shadow-md shrink-0`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-lg font-extrabold font-mono text-slate-900 leading-none">
                      {st.count}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-600 mt-1 truncate">{st.label}</div>
                  </div>
                </div>
                {idx < funnelStages.length - 1 && (
                  <ChevronRight className="hidden lg:block w-4 h-4 text-blue-400 shrink-0" />
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6">
          <GroupedBarChart
            title="Admission Conversion Funnel Graph"
            subtitle="Stage-by-stage applicant progression from registration to enrollment"
            data={funnelChartData}
          />
        </div>
        <div className="lg:col-span-6">
          <GroupedBarChart
            title="Program Intake vs. Filled Seats"
            subtitle="Hover any branch to inspect sanctioned seats, filled count, and average merit"
            data={programChartData}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5">
          <DonutRingChart
            title="Statutory Category Quota Utilization"
            subtitle="Live filled vs. allocated seats across reservation categories"
            segments={categorySegments}
            centerLabel="Seats Filled"
            centerValue={`${totalCatFilled}/${totalCatAlloc}`}
          />
        </div>

        <div className="lg:col-span-7">
          <DataTable
            title="Program-Wise Seat Fill Rate & Avg Merit"
            subtitle="Dynamically computed from live program_quotas & merit allocations"
            data={data.programBreakdown}
            columns={columns}
            defaultPageSize={4}
            pageSizeOptions={[4, 6, 10]}
            searchPlaceholder="Search program..."
          />
        </div>
      </div>
    </motion.div>
  );
}
