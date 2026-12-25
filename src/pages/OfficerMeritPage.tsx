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
import { DonutRingChart } from '../common/components/Charts.tsx';
import { SkeletonKpiGrid } from '../common/components/Skeleton.tsx';
import {
  AlertBanner,
  ErrorRetryCard,
  FilterChips,
  KpiCard,
  PageHeader,
  StatusBadge,
} from '../common/components/UiPrimitives.tsx';

const columnHelper = createColumnHelper<MeritLedgerRowModel>();

export function OfficerMeritPage() {
  const queryClient = useQueryClient();
  const [catFilter, setCatFilter] = useState<'ALL' | 'UNRESERVED' | 'OBC' | 'SC' | 'ST' | 'EWS'>('ALL');
  const [roundNo, setRoundNo] = useState(1);
  const [convertSeats, setConvertSeats] = useState(false);
  const [running, setRunning] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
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
      await queryClient.invalidateQueries({ queryKey: ['officer-waitlist'] });
      await queryClient.invalidateQueries({ queryKey: ['officer-analytics'] });
      await queryClient.invalidateQueries({ queryKey: ['public-programs'] });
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
      await queryClient.invalidateQueries({ queryKey: ['officer-waitlist'] });
      await queryClient.invalidateQueries({ queryKey: ['officer-analytics'] });
      await queryClient.invalidateQueries({ queryKey: ['public-programs'] });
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
    try {
      const csv = await apiFetch<string>('/api/v1/officer/export/csv');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `eduadmit_merit_roster_${(data?.cycle.year_label ?? 'cycle').replace(/\s+/g, '_')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Merit roster CSV downloaded.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to export CSV.');
    }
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
          <span className="font-mono text-xs font-extrabold text-[#08211A]">
            {info.getValue() ? `#${info.getValue()}` : '—'}
          </span>
        ),
      }),
      columnHelper.accessor('application_no', {
        header: 'Application ID',
        cell: (info) => <span className="font-mono text-xs font-semibold text-[#0B6B4F]">{info.getValue()}</span>,
      }),
      columnHelper.accessor('full_name', {
        header: 'Applicant Name',
        cell: (info) => <span className="text-xs font-bold text-[#08211A]">{info.getValue()}</span>,
      }),
      columnHelper.accessor('category', {
        header: 'Cat',
        cell: (info) => (
          <span className="px-2 py-0.5 rounded-full bg-[#F1F6F3] border border-[#DCE7E1] text-[#284D40] font-mono text-[10px] font-bold">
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
          <span className="font-mono text-xs font-extrabold text-[#0B7A57]">
            {info.getValue() ?? '—'}
          </span>
        ),
      }),
      columnHelper.accessor('pref1_code', {
        header: 'Pref #1',
        cell: (info) => <span className="font-mono text-xs text-[#284D40]">{info.getValue()}</span>,
      }),
      columnHelper.display({
        id: 'allotted',
        header: 'Allotted Quota / Branch',
        cell: (info) => {
          const r = info.row.original;
          return r.allotted_program_code ? (
            <span className="text-xs font-semibold text-[#08211A]">
              {r.allotted_program_code} ({r.allotted_quota_category})
              {r.waitlist_no ? ` • WL #${r.waitlist_no}` : ''}
            </span>
          ) : (
            <span className="text-xs text-[#8AA298]">Pending</span>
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

  const statusCounts = useMemo(() => {
    const counts = { enrolled: 0, allotted: 0, waitlisted: 0, verified: 0, pending: 0 };
    for (const r of data?.ledger ?? []) {
      if (r.status === 'ENROLLED') counts.enrolled++;
      else if (r.status === 'SEAT_ALLOTTED') counts.allotted++;
      else if (r.status === 'WAITLISTED') counts.waitlisted++;
      else if (r.status === 'VERIFIED') counts.verified++;
      else counts.pending++;
    }
    return counts;
  }, [data?.ledger]);

  if (isError) {
    return (
      <div className="space-y-4 max-w-[1440px] mx-auto">
        <PageHeader
          breadcrumb="/ officer / merit"
          title="Automated Merit Ranking & Seat Allocation Engine"
          subtitle="Formula: 0.40 × Class XII + 0.60 × Entrance • 4-Tier Deterministic Tie-Breaker"
        />
        <ErrorRetryCard onRetry={() => refetch()} />
      </div>
    );
  }

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-4 max-w-[1440px] mx-auto"
    >
      <PageHeader
        breadcrumb="/ officer / merit"
        title={`Merit Ranking & Seat Allocation (${data?.cycle.year_label ?? 'AY 2027-28'})`}
        subtitle="Formula: 0.40 × Class XII + 0.60 × Entrance • 4-Tier Deterministic Tie-Breaker • Optimistic @Version Lock"
        actions={
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <select
              value={roundNo}
              onChange={(e) => setRoundNo(Number(e.target.value))}
              className="h-[36px] px-3 rounded-xl glass-input text-xs font-bold text-[#08211A]"
            >
              <option value={1}>Counseling Round 1</option>
              <option value={2}>Counseling Round 2</option>
            </select>
            <label className="inline-flex items-center gap-1.5 h-[36px] px-3 rounded-xl bg-[#F4F9F6] border border-[#CEE0D6] text-xs font-semibold text-[#284D40] cursor-pointer">
              <input
                type="checkbox"
                checked={convertSeats}
                onChange={(e) => setConvertSeats(e.target.checked)}
                className="rounded accent-[#0B6B4F]"
              />
              Convert Unfilled
            </label>
            <button
              type="button"
              disabled={running}
              onClick={handlePromoteWaitlist}
              className="inline-flex items-center gap-1.5 h-[36px] px-3.5 rounded-xl bg-white border border-[#D4E2DA] hover:bg-[#F4F9F6] text-xs font-bold text-[#284D40] transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#0B6B4F] ${running ? 'animate-spin' : ''}`} />
              Promote Waitlist
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 h-[36px] px-3.5 rounded-xl bg-white border border-[#D4E2DA] hover:bg-[#F4F9F6] text-xs font-bold text-[#284D40] transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#0B6B4F]" /> Export CSV
            </button>
            <button
              type="button"
              disabled={running}
              onClick={handleRunMerit}
              className="inline-flex items-center gap-1.5 h-[36px] px-4 rounded-xl bg-gradient-to-b from-[#F2D678] via-[#E4BC49] to-[#D1A026] hover:brightness-105 text-[#06211A] border border-[#C39522]/60 text-xs font-extrabold shadow-sm transition-all disabled:opacity-60"
            >
              <Play className="w-3.5 h-3.5" /> {running ? 'Executing...' : `Run Merit Engine (R${roundNo})`}
            </button>
          </div>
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
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
        >
          <KpiCard label="Verified Eligible Pool" value={data?.summary.verified_pool ?? 0} icon={Users} accent="blue" />
          <KpiCard label="Sanctioned Seats (All)" value={data?.summary.sanctioned_seats ?? 0} icon={Layers} accent="violet" />
          <KpiCard label="Seats Allotted" value={data?.summary.seats_allotted ?? 0} icon={Award} accent="emerald" />
          <KpiCard label="Waitlisted Pool" value={data?.summary.waitlisted_pool ?? 0} icon={Clock} accent="amber" />
        </motion.div>
      )}

      {!isLoading && (data?.ledger?.length ?? 0) > 0 && (
        <DonutRingChart
          title="Merit Pool & Allotment Status Distribution"
          subtitle="Live distribution across submitted applications in the current academic cycle"
          centerLabel="Total Pool"
          centerValue={data?.ledger?.length ?? 0}
          segments={[
            { label: 'Enrolled', value: statusCounts.enrolled, color: '#0B7A57' },
            { label: 'Seat Allotted', value: statusCounts.allotted, color: '#063B2C' },
            { label: 'Verified (Eligible)', value: statusCounts.verified, color: '#10B981' },
            { label: 'Waitlisted', value: statusCounts.waitlisted, color: '#C89920' },
            { label: 'Pending / Verification', value: statusCounts.pending, color: '#6D3FBF' },
          ]}
        />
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
