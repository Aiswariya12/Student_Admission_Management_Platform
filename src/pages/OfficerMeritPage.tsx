import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createColumnHelper } from '@tanstack/react-table';
import { motion } from 'framer-motion';
import { Play, RefreshCw, Download, Users, Layers, Award, Clock } from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError } from '../lib/api.ts';
import { pageVariants, staggerContainer } from '../lib/motion.ts';
import type { MeritLedgerResponseModel, MeritLedgerRowModel } from '../common/models.ts';
import { DataTable } from '../common/components/DataTable.tsx';
import { SkeletonKpiGrid } from '../common/components/Skeleton.tsx';
import { AlertBanner, FilterChips, KpiCard, PageHeader, StatusBadge } from '../common/components/UiPrimitives.tsx';

const columnHelper = createColumnHelper<MeritLedgerRowModel>();

export function OfficerMeritPage() {
  const queryClient = useQueryClient();
  const [catFilter, setCatFilter] = useState<'ALL' | 'UNRESERVED' | 'OBC' | 'SC' | 'ST' | 'EWS'>('ALL');
  const [roundNo, setRoundNo] = useState(1);
  const [convertSeats, setConvertSeats] = useState(false);
  const [running, setRunning] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['officer-merit'],
    queryFn: () => apiFetch<MeritLedgerResponseModel>('/api/v1/officer/merit'),
  });

  const handleRunMerit = async () => {
    setRunning(true);
    setBanner(null);
    try {
      const res = await apiFetch<{
        executionMs: number;
        totalVerified: number;
        allottedCount: number;
        waitlistedCount: number;
        convertedSeatsCount: number;
      }>('/api/v1/officer/merit/run', {
        method: 'POST',
        body: JSON.stringify({ roundNo, convertUnfilledCategories: convertSeats }),
      });
      await queryClient.invalidateQueries({ queryKey: ['officer-merit'] });
      const okMsg = `Algorithm 5.1 (Round ${roundNo}) completed in ${res.executionMs}ms: ${res.totalVerified} verified processed, ${res.allottedCount} seats allotted, ${res.waitlistedCount} waitlisted, ${res.convertedSeatsCount} unfilled seats converted.`;
      setBanner({ type: 'ok', msg: okMsg });
      toast.success(`Merit Engine R${roundNo} complete: ${res.allottedCount} allotted!`);
    } catch (err) {
      const errMsg = err instanceof ApiError ? err.message : 'Merit run failed.';
      setBanner({ type: 'err', msg: errMsg });
      toast.error(errMsg);
    } finally {
      setRunning(false);
    }
  };

  const handlePromoteWaitlist = async () => {
    setRunning(true);
    setBanner(null);
    try {
      const res = await apiFetch<{ expiredCount: number; promotedCount: number }>(
        '/api/v1/officer/waitlist/promote',
        { method: 'POST' }
      );
      await queryClient.invalidateQueries({ queryKey: ['officer-merit'] });
      const okMsg = `72h Expiry Job finished: ${res.expiredCount} expired offers cleared, ${res.promotedCount} waitlisted candidates promoted.`;
      setBanner({ type: 'ok', msg: okMsg });
      toast.info(okMsg);
    } catch (err) {
      const errMsg = err instanceof ApiError ? err.message : 'Waitlist job failed.';
      setBanner({ type: 'err', msg: errMsg });
      toast.error(errMsg);
    } finally {
      setRunning(false);
    }
  };

  const handleDownloadCsv = async () => {
    const csv = await apiFetch<string>('/api/v1/officer/export/csv');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'eduadmit_merit_roster_2026.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Merit roster CSV downloaded.');
  };

  const filteredLedger = useMemo(
    () => (data?.ledger ?? []).filter((r) => catFilter === 'ALL' || r.category === catFilter),
    [data?.ledger, catFilter]
  );

  const columns = useMemo(
    () => [
      columnHelper.accessor('merit_rank', {
        header: 'Rank',
        cell: (info) => (
          <span className="font-mono text-xs font-extrabold text-slate-800">
            {info.getValue() ? `#${info.getValue()}` : '—'}
          </span>
        ),
      }),
      columnHelper.accessor('application_no', {
        header: 'Application ID',
        cell: (info) => <span className="font-mono text-xs text-slate-600">{info.getValue()}</span>,
      }),
      columnHelper.accessor('full_name', {
        header: 'Applicant Name',
        cell: (info) => <span className="text-xs font-bold text-slate-900">{info.getValue()}</span>,
      }),
      columnHelper.accessor('category', {
        header: 'Cat',
        cell: (info) => (
          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
            {info.getValue()}
          </span>
        ),
      }),
      columnHelper.accessor('board_xii_pct', {
        header: 'XII %',
        cell: (info) => <span className="font-mono text-xs">{info.getValue()}%</span>,
      }),
      columnHelper.accessor('entrance_pct', {
        header: 'Entrance %ile',
        cell: (info) => <span className="font-mono text-xs">{info.getValue()}</span>,
      }),
      columnHelper.accessor('composite_score', {
        header: 'Merit Score',
        cell: (info) => (
          <span className="font-mono text-xs font-extrabold text-indigo-700">
            {info.getValue() ?? '—'}
          </span>
        ),
      }),
      columnHelper.display({
        id: 'allotted',
        header: 'Allotted Quota / Branch',
        cell: (info) => {
          const r = info.row.original;
          return r.allotted_program_code ? (
            <span className="text-xs font-semibold text-slate-700">
              {r.allotted_program_code} ({r.allotted_quota_category})
            </span>
          ) : (
            <span className="text-xs text-slate-400">Pref: {r.pref1_code}</span>
          );
        },
      }),
      columnHelper.accessor('status', {
        header: 'Status',
        cell: (info) => <StatusBadge status={info.getValue()} />,
      }),
    ],
    []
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
        title="Automated Merit Ranking & Seat Allocation Engine (Algorithm 5.1)"
        subtitle="Formula: 0.40 × Class XII + 0.60 × Entrance • 4-Tier Deterministic Tie-Breaker • Optimistic @Version Lock"
        actions={
          <>
            <select
              value={roundNo}
              onChange={(e) => setRoundNo(Number(e.target.value))}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
            >
              <option value={1}>Counseling Round 1</option>
              <option value={2}>Counseling Round 2</option>
            </select>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={convertSeats}
                onChange={(e) => setConvertSeats(e.target.checked)}
                className="rounded"
              />
              Convert Unfilled Quota Seats
            </label>
            <button
              type="button"
              disabled={running}
              onClick={handlePromoteWaitlist}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Promote Waitlist (72h SLA)
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
            >
              <Download className="w-3.5 h-3.5" /> Export BOM CSV
            </button>
            <button
              type="button"
              disabled={running}
              onClick={handleRunMerit}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm"
            >
              <Play className="w-3.5 h-3.5" /> {running ? 'Executing...' : `Execute Merit Engine (R${roundNo})`}
            </button>
          </>
        }
      />

      {banner && <AlertBanner type={banner.type} message={banner.msg} />}

      {isLoading ? (
        <SkeletonKpiGrid count={4} />
      ) : (
        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <KpiCard label="Verified Eligible Pool" value={data?.summary.verified_pool ?? 0} icon={Users} accent="slate" />
          <KpiCard label="Sanctioned Seats (All)" value={data?.summary.sanctioned_seats ?? 690} icon={Layers} accent="indigo" />
          <KpiCard label="Seats Allotted" value={data?.summary.seats_allotted ?? 0} icon={Award} accent="emerald" />
          <KpiCard label="Waitlisted Pool" value={data?.summary.waitlisted_pool ?? 0} icon={Clock} accent="amber" />
        </motion.div>
      )}

      <DataTable
        title="Generated Merit List & Seat Allotment Ledger"
        subtitle="Sorted deterministically by composite score and 4-tier tie-breaker"
        data={filteredLedger}
        columns={columns}
        isLoading={isLoading}
        defaultPageSize={5}
        pageSizeOptions={[5, 10, 20, 50]}
        searchPlaceholder="Search candidate, ID, status..."
        headerExtra={
          <FilterChips
            value={catFilter}
            onChange={setCatFilter}
            options={[
              { value: 'ALL', label: 'All' },
              { value: 'UNRESERVED', label: 'GEN' },
              { value: 'OBC', label: 'OBC' },
              { value: 'SC', label: 'SC' },
              { value: 'ST', label: 'ST' },
              { value: 'EWS', label: 'EWS' },
            ]}
          />
        }
      />
    </motion.div>
  );
}
