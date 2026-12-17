import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createColumnHelper } from '@tanstack/react-table';
import { motion } from 'framer-motion';
import { Download, Printer, FileCheck2, Users, CheckCircle2, IndianRupee } from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch } from '../lib/api.ts';
import { pageVariants, staggerContainer } from '../lib/motion.ts';
import type { AnalyticsResponseModel } from '../common/models.ts';
import { DataTable } from '../common/components/DataTable.tsx';
import { DonutRingChart, GroupedBarChart } from '../common/components/Charts.tsx';
import { SkeletonKpiGrid, SkeletonTable } from '../common/components/Skeleton.tsx';
import { KpiCard, PageHeader } from '../common/components/UiPrimitives.tsx';

type ProgramRow = AnalyticsResponseModel['programBreakdown'][number];
const colHelper = createColumnHelper<ProgramRow>();

const CATEGORY_COLORS: Record<string, string> = {
  UNRESERVED: '#0D9488',
  OBC: '#0891B2',
  SC: '#D97706',
  ST: '#059669',
  EWS: '#475569',
};

export function OfficerAnalyticsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['officer-analytics'],
    queryFn: () => apiFetch<AnalyticsResponseModel>('/api/v1/officer/analytics'),
  });

  const handleExportCsv = async () => {
    const csv = await apiFetch<string>('/api/v1/officer/export/csv');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'eduadmit_analytics_roster.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Analytics roster CSV exported.');
  };

  const columns = useMemo(
    () => [
      colHelper.accessor('code', {
        header: 'Code',
        cell: (info) => <span className="font-mono text-xs font-bold text-slate-700">{info.getValue()}</span>,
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
          <span className="font-mono text-xs font-bold text-teal-700">{info.getValue() ?? '—'}</span>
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

  const funnelChartData = [
    {
      label: 'Registered',
      values: [{ key: 'count', label: 'Accounts', value: data.funnel.registered_accounts, color: '#061E24' }],
    },
    {
      label: 'Submitted',
      values: [{ key: 'count', label: 'Accounts', value: data.funnel.submitted_applications, color: '#0891B2' }],
    },
    {
      label: 'Verified',
      values: [{ key: 'count', label: 'Accounts', value: data.funnel.docs_verified, color: '#0D9488' }],
    },
    {
      label: 'Allotted',
      values: [{ key: 'count', label: 'Accounts', value: data.funnel.seats_allotted, color: '#D97706' }],
    },
    {
      label: 'Enrolled',
      values: [{ key: 'count', label: 'Accounts', value: data.funnel.fee_paid_enrolled, color: '#059669' }],
    },
  ];

  const programChartData = data.programBreakdown.map((p) => ({
    label: p.code,
    subLabel: p.avg_merit !== null ? `Avg Merit: ${p.avg_merit}` : 'Awaiting Merit Run',
    values: [
      { key: 'intake', label: 'Sanctioned Intake', value: p.total_intake, color: '#CBD5E1' },
      { key: 'filled', label: 'Filled Seats', value: p.filled_seats, color: '#0D9488' },
    ],
  }));

  const categoryRows = data.categoryDistribution ?? [];
  const totalCatAlloc = categoryRows.reduce((s, c) => s + c.allocated, 0);
  const totalCatFilled = categoryRows.reduce((s, c) => s + c.filled, 0);
  const categorySegments = categoryRows.map((c) => ({
    label: c.category,
    value: c.filled,
    total: c.allocated,
    color: CATEGORY_COLORS[c.category] ?? '#0D9488',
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-teal-50 text-xs font-bold text-slate-700"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#061E24] hover:bg-teal-700 text-white text-xs font-bold transition-colors"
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
          accent="slate"
        />
        <KpiCard
          label="Verified Profiles"
          value={data.funnel.docs_verified}
          sub="Split-pane approved"
          icon={FileCheck2}
          accent="teal"
        />
        <KpiCard
          label="Confirmed Enrollments"
          value={data.funnel.fee_paid_enrolled}
          sub="Webhook settled"
          icon={CheckCircle2}
          accent="emerald"
        />
        <KpiCard
          label="Total Tuition Collected"
          value={`₹${data.funnel.total_revenue.toLocaleString('en-IN')}`}
          sub="100% HMAC reconciled"
          icon={IndianRupee}
          accent="amber"
        />
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6">
          <GroupedBarChart
            title="Admission Conversion Funnel"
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
