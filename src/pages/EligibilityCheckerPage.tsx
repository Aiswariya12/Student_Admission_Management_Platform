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
  const [xiiPct, setXiiPct] = useState<string>('');
  const [entrancePct, setEntrancePct] = useState<string>('');
  const [category, setCategory] = useState<CategoryType>('UNRESERVED');
  const [levelFilter, setLevelFilter] = useState<'ALL' | 'UG' | 'PG'>('ALL');

  const hasXii = xiiPct.trim() !== '';
  const hasEntrance = entrancePct.trim() !== '';
  const parsedXii = hasXii ? Number(xiiPct) : null;
  const parsedEnt = hasEntrance ? Number(entrancePct) : null;

  const xiiError = parsedXii !== null ? validatePercentage(parsedXii, 'Class XII Aggregate') : null;
  const entranceError = parsedEnt !== null ? validatePercentage(parsedEnt, 'Entrance Percentile') : null;
  const validXii = parsedXii !== null && !xiiError ? parsedXii : null;
  const validEnt = parsedEnt !== null && !entranceError ? parsedEnt : null;

  const { data, isLoading } = useQuery({
    queryKey: ['eligibility-matrix', validXii, validEnt, category],
    queryFn: () => {
      const params = new URLSearchParams({ category });
      if (validXii !== null) params.set('xiiPct', String(validXii));
      if (validEnt !== null) params.set('entrancePct', String(validEnt));
      return apiFetch<EligibilityMatrixResponseModel>(`/api/v1/programs/eligibility?${params.toString()}`);
    },
  });

  const predictedScore = useMemo(() => {
    if (validXii === null && validEnt === null) return null;
    const w12 = data?.cycle.weight_xii ?? 0.4;
    const wEnt = data?.cycle.weight_entrance ?? 0.6;
    return (w12 * (validXii ?? 0) + wEnt * (validEnt ?? 0)).toFixed(2);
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
          <div className="min-w-[140px] max-w-[190px]">
            <div className="text-xs font-bold text-slate-900 leading-snug">{info.getValue()}</div>
            <div className="text-[10.5px] text-slate-500 truncate">
              {info.row.original.duration_years} yrs • ₹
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
        cell: (info) =>
          validXii === null ? (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
              Enter Class XII %
            </span>
          ) : (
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
    [validXii]
  );

  const eligibleCount = validXii === null ? 0 : filteredPrograms.filter((p) => p.eligible).length;

  const cutoffChartData = useMemo(
    () =>
      filteredPrograms.map((p) => ({
        label: p.code,
        subLabel: validXii === null ? `Min ${p.effective_cutoff_pct}%` : p.eligible ? 'Eligible' : 'Below Cutoff',
        values: [
          { key: 'eff', label: 'Min Qualifying %', value: p.effective_cutoff_pct, color: '#2563EB' },
          { key: 'prev', label: 'Prev Year Cutoff %', value: p.prev_year_cutoff, color: '#7C3AED' },
        ],
      })),
    [filteredPrograms, validXii]
  );

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-4"
    >
      <PageHeader
        title="Program Eligibility Checker & Category Seat Matrix"
        subtitle="Inspect live statutory reservation seats (vacant/allocated) and preview your composite merit score"
        badge={
          <span className="px-3 py-1 rounded-full glass-pill text-emerald-700 text-xs font-bold border-emerald-200/80">
            {validXii === null ? `${filteredPrograms.length} Programs` : `${eligibleCount} Eligible`}
          </span>
        }
        actions={
          <Link
            to="/applicant/apply"
            className="inline-flex items-center justify-center px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold transition-transform active:scale-95"
          >
            Start 4-Step Application
          </Link>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-4 space-y-4">
          <div className="glass-panel rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Enter Academic Profile</h2>
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                Live Engine
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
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
                  placeholder="e.g. 88.5"
                  onChange={(e) => setXiiPct(e.target.value)}
                  className={`w-full px-3 py-1.5 rounded-xl glass-input text-sm font-mono ${
                    xiiError ? 'border-rose-400 bg-rose-50/60' : ''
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
                  placeholder="e.g. 90.0"
                  onChange={(e) => setEntrancePct(e.target.value)}
                  className={`w-full px-3 py-1.5 rounded-xl glass-input text-sm font-mono ${
                    entranceError ? 'border-rose-400 bg-rose-50/60' : ''
                  }`}
                />
                {entranceError && (
                  <p className="text-[11px] font-semibold text-rose-600 mt-1">{entranceError}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Reservation Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryType)}
                className="w-full px-3 py-1.5 rounded-xl glass-input text-sm"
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
              className="rounded-2xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-700 text-white p-3.5 space-y-0.5 shadow-lg shadow-blue-500/25 border border-blue-300/40"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-100">
                <Calculator className="w-3.5 h-3.5" />
                Predicted Composite Merit Score
              </div>
              <div className="text-2xl font-extrabold font-mono">
                {predictedScore !== null ? `${predictedScore} / 100` : '—'}
              </div>
              <div className="text-[10.5px] text-blue-100/90 font-mono">
                Formula: ({data?.cycle.weight_xii ?? 0.4} × {validXii ?? 'XII'}) + (
                {data?.cycle.weight_entrance ?? 0.6} × {validEnt ?? 'Entrance'})
              </div>
            </motion.div>
          </div>

          <div className="glass-panel rounded-2xl p-4">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-bold text-slate-900">
                Mandatory Documents (Max 2 MB • PDF/JPG/PNG)
              </h3>
              <FileCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {Object.entries(DOC_TYPE_LABELS).map(([k, label]) => (
                <div key={k} className="px-3 py-2 rounded-xl glass-pill flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-800 truncate">{label}</span>
                  <span className="text-[10px] text-blue-700 font-semibold shrink-0">
                    {k === 'CATEGORY_CERTIFICATE' ? 'Conditional' : 'Mandatory'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-4">
          <DataTable
            title={`Matched Programs & Seat Matrix (${data?.cycle.year_label ?? 'AY 2027-28'})`}
            subtitle="Click any column header to sort; use rows selector to paginate"
            data={filteredPrograms}
            columns={columns}
            isLoading={isLoading}
            compactFooter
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
            subtitle={
              validXii !== null
                ? 'Dashed amber line marks your entered Class XII % against program thresholds'
                : 'Enter your Class XII % on the left to compare against program cutoffs'
            }
            data={cutoffChartData}
            maxVal={100}
            valueSuffix="%"
            referenceLine={
              validXii !== null
                ? { value: validXii, label: `Your Class XII (${validXii}%)`, color: '#F59E0B' }
                : undefined
            }
          />
        </div>
      </div>
    </motion.div>
  );
}
