import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { createColumnHelper } from '@tanstack/react-table';
import { motion } from 'framer-motion';
import { Calculator, CheckCircle2, XCircle, FileCheck } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { pageVariants } from '../lib/motion.ts';
import { CATEGORY_LABELS, DOC_TYPE_LABELS, type CategoryType } from '../../shared/types.ts';
import {
  validatePercentage,
  type EligibilityMatrixResponseModel,
  type ProgramEligibilityModel,
} from '../common/models.ts';
import { DataTable } from '../common/components/DataTable.tsx';
import { GroupedBarChart } from '../common/components/Charts.tsx';
import { FilterChips, PageHeader } from '../common/components/UiPrimitives.tsx';

const columnHelper = createColumnHelper<ProgramEligibilityModel>();

export function EligibilityCheckerPage() {
  const [xiiPct, setXiiPct] = useState<number>(94.2);
  const [entrancePct, setEntrancePct] = useState<number>(96.4);
  const [category, setCategory] = useState<CategoryType>('UNRESERVED');
  const [levelFilter, setLevelFilter] = useState<'ALL' | 'UG' | 'PG'>('ALL');

  const xiiError = validatePercentage(xiiPct, 'Class XII Aggregate');
  const entranceError = validatePercentage(entrancePct, 'Entrance Percentile');
  const validXii = xiiError ? 0 : xiiPct;
  const validEnt = entranceError ? 0 : entrancePct;

  const { data, isLoading } = useQuery({
    queryKey: ['eligibility-matrix', validXii, validEnt, category],
    queryFn: () =>
      apiFetch<EligibilityMatrixResponseModel>(
        `/api/v1/programs/eligibility?xiiPct=${validXii}&entrancePct=${validEnt}&category=${category}`
      ),
  });

  const predictedScore = useMemo(() => {
    const w12 = data?.cycle.weight_xii ?? 0.4;
    const wEnt = data?.cycle.weight_entrance ?? 0.6;
    return (w12 * validXii + wEnt * validEnt).toFixed(2);
  }, [validXii, validEnt, data]);

  const filteredPrograms = useMemo(
    () =>
      (data?.programs ?? []).filter(
        (p) => levelFilter === 'ALL' || p.degree_level.toUpperCase().startsWith(levelFilter)
      ),
    [data?.programs, levelFilter]
  );

  const columns = useMemo(
    () => [
      columnHelper.accessor('code', {
        header: 'Code',
        cell: (info) => <span className="font-mono text-xs font-bold text-slate-700">{info.getValue()}</span>,
      }),
      columnHelper.accessor('title', {
        header: 'Program Name',
        cell: (info) => (
          <div>
            <div className="text-xs font-bold text-slate-900">{info.getValue()}</div>
            <div className="text-[11px] text-slate-500">
              {info.row.original.department} • {info.row.original.duration_years} yrs • ₹
              {info.row.original.annual_fee.toLocaleString('en-IN')}/yr
            </div>
          </div>
        ),
      }),
      columnHelper.accessor('total_intake', {
        header: 'Intake',
        cell: (info) => <span className="font-mono text-xs">{info.getValue()}</span>,
      }),
      columnHelper.accessor('effective_cutoff_pct', {
        header: 'Cutoff %',
        cell: (info) => (
          <div>
            <span className="font-mono text-xs font-semibold">{info.getValue()}%</span>
            {info.row.original.min_cutoff_pct !== info.getValue() && (
              <div className="text-[10px] text-slate-400 font-mono">
                Base {info.row.original.min_cutoff_pct}%
              </div>
            )}
          </div>
        ),
      }),
      ...(['UNRESERVED', 'OBC', 'SC', 'ST', 'EWS'] as CategoryType[]).map((cat) =>
        columnHelper.display({
          id: `q_${cat}`,
          header: cat === 'UNRESERVED' ? 'GEN' : cat,
          cell: (info) => {
            const q = info.row.original.quotas.find((item) => item.category === cat);
            return (
              <span
                className={`font-mono text-xs ${
                  q && q.vacant_seats > 0 ? 'text-emerald-700 font-semibold' : 'text-rose-500'
                }`}
              >
                {q ? `${q.vacant_seats}/${q.allocated_seats}` : '-'}
              </span>
            );
          },
        })
      ),
      columnHelper.accessor('prev_year_cutoff', {
        header: 'Prev Cutoff',
        cell: (info) => <span className="font-mono text-xs text-slate-600">{info.getValue()}%</span>,
      }),
      columnHelper.accessor('eligible', {
        header: 'Status',
        cell: (info) => (
          <div title={info.row.original.eligibilityReason ?? ''}>
            {info.getValue() ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3 h-3" /> Eligible
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                <XCircle className="w-3 h-3" /> Below Cutoff
              </span>
            )}
            {info.row.original.eligibilityReason && (
              <div className="text-[10px] text-slate-500 mt-1 max-w-[180px] leading-snug">
                {info.row.original.eligibilityReason}
              </div>
            )}
          </div>
        ),
      }),
    ],
    []
  );

  const eligibleCount = filteredPrograms.filter((p) => p.eligible).length;

  const cutoffChartData = useMemo(
    () =>
      filteredPrograms.map((p) => ({
        label: p.code,
        subLabel: p.eligible ? 'Eligible' : 'Below Cutoff',
        values: [
          { key: 'eff', label: 'Min Qualifying %', value: p.effective_cutoff_pct, color: '#0D9488' },
          { key: 'prev', label: 'Prev Year Cutoff %', value: p.prev_year_cutoff, color: '#0891B2' },
        ],
      })),
    [filteredPrograms]
  );

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-6"
    >
      <PageHeader
        title="Program Eligibility Checker & Category Seat Matrix"
        subtitle="Inspect live statutory reservation seats (vacant/allocated) and preview your composite merit score"
        badge={
          <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 text-xs font-bold border border-teal-200">
            {eligibleCount} Eligible
          </span>
        }
        actions={
          <Link
            to="/applicant/apply"
            className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-sm"
          >
            Start 4-Step Application
          </Link>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl border border-teal-900/10 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Enter Academic Profile</h2>
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                Live Engine
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Class XII Aggregate % (0–100)
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={xiiPct}
                onChange={(e) => setXiiPct(Number(e.target.value))}
                className={`w-full px-3 py-2 rounded-xl border text-sm font-mono ${
                  xiiError ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                }`}
              />
              {xiiError && <p className="text-[11px] font-semibold text-rose-600 mt-1">{xiiError}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Entrance Exam Percentile (0–100)
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={entrancePct}
                onChange={(e) => setEntrancePct(Number(e.target.value))}
                className={`w-full px-3 py-2 rounded-xl border text-sm font-mono ${
                  entranceError ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                }`}
              />
              {entranceError && (
                <p className="text-[11px] font-semibold text-rose-600 mt-1">{entranceError}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Reservation Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryType)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>

            <motion.div
              layout
              className="rounded-2xl bg-gradient-to-br from-teal-700 via-[#0B2E36] to-[#061E24] text-white p-4 space-y-1 shadow-md"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-200">
                <Calculator className="w-3.5 h-3.5" />
                Predicted Composite Merit Score
              </div>
              <div className="text-3xl font-extrabold font-mono">{predictedScore} / 100</div>
              <div className="text-[11px] text-teal-100/80 font-mono">
                Formula: ({data?.cycle.weight_xii ?? 0.4} × {validXii}) + ({data?.cycle.weight_entrance ?? 0.6}{' '}
                × {validEnt})
              </div>
            </motion.div>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-5">
          <DataTable
            title={`Matched Programs & Seat Matrix (${data?.cycle.year_label ?? 'AY 2026-27'})`}
            subtitle="Click any column header to sort; use rows selector to paginate"
            data={filteredPrograms}
            columns={columns}
            isLoading={isLoading}
            defaultPageSize={4}
            pageSizeOptions={[4, 6, 10]}
            searchPlaceholder="Search branch or code..."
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

          <GroupedBarChart
            title="Program Cutoffs vs. Your Class XII Aggregate"
            subtitle="Dashed amber line marks your entered Class XII % against program thresholds"
            data={cutoffChartData}
            maxVal={100}
            valueSuffix="%"
            referenceLine={{ value: validXii, label: `Your Class XII (${validXii}%)`, color: '#D97706' }}
          />

          <div className="bg-white rounded-2xl border border-teal-900/10 p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Mandatory Document Checklist (Max File Size 2 MB • PDF/JPEG/PNG)
              </h3>
              <FileCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {Object.entries(DOC_TYPE_LABELS).map(([k, label]) => (
                <div key={k} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-xs font-bold text-slate-800">{label}</div>
                  <div className="text-[11px] text-teal-700 font-semibold mt-1">
                    {k === 'CATEGORY_CERTIFICATE' ? 'Conditional (OBC/SC/ST/EWS)' : 'Mandatory'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
