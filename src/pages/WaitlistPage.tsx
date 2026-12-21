import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Clock,
  RefreshCw,
  BellRing,
  CheckCircle2,
  Layers,
  UserCheck,
  ArrowUpRight,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError } from '../lib/api.ts';
import { pageVariants, staggerContainer } from '../lib/motion.ts';
import { paginateList, type WaitlistOverviewResponse } from '../common/models.ts';
import { SkeletonDashboard } from '../common/components/Skeleton.tsx';
import { FilterChips, KpiCard, PageHeader } from '../common/components/UiPrimitives.tsx';
import { Pagination } from '../common/components/Pagination.tsx';

export function WaitlistPage() {
  const queryClient = useQueryClient();
  const [programFilter, setProgramFilter] = useState<string>('ALL');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(6);
  const [syncing, setSyncing] = useState(false);
  const [notifying, setNotifying] = useState(false);
  const [promotingId, setPromotingId] = useState<number | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['officer-waitlist', programFilter],
    queryFn: () =>
      apiFetch<WaitlistOverviewResponse>(
        `/api/v1/officer/waitlist?program_code=${encodeURIComponent(programFilter)}`
      ),
  });

  if (isLoading || !data) {
    return <SkeletonDashboard />;
  }

  const paged = paginateList(data.waitlist, page, pageSize);

  const handleAutoAllocate = async () => {
    setSyncing(true);
    try {
      const res = await apiFetch<{
        expired_count: number;
        promoted_count: number;
        notified_count: number;
      }>('/api/v1/officer/waitlist/auto-allocate', { method: 'POST' });
      toast.success(
        `Seats updated: ${res.expired_count} expired offer(s) released, ${res.promoted_count} waitlisted candidate(s) promoted & notified.`
      );
      await queryClient.invalidateQueries({ queryKey: ['officer-waitlist'] });
      await queryClient.invalidateQueries({ queryKey: ['officer-merit'] });
      await queryClient.invalidateQueries({ queryKey: ['officer-analytics'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Auto waitlist sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  const handleNotifyEligible = async () => {
    setNotifying(true);
    try {
      const res = await apiFetch<{ notified_total: number; notified_eligible: number }>(
        '/api/v1/officer/waitlist/notify-eligible',
        { method: 'POST' }
      );
      toast.success(
        `Notified ${res.notified_total} waitlisted candidate(s) (${res.notified_eligible} with immediate vacant seat eligibility).`
      );
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to notify candidates.');
    } finally {
      setNotifying(false);
    }
  };

  const handlePromoteOne = async (allocId: number) => {
    setPromotingId(allocId);
    try {
      const res = await apiFetch<{ application_no: string; program_code: string; quota_category: string }>(
        `/api/v1/officer/waitlist/${allocId}/promote`,
        { method: 'POST' }
      );
      toast.success(
        `Promoted ${res.application_no} to ${res.program_code} (${res.quota_category}) and sent email alert.`
      );
      await queryClient.invalidateQueries({ queryKey: ['officer-waitlist'] });
      await queryClient.invalidateQueries({ queryKey: ['officer-merit'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not promote candidate.');
    } finally {
      setPromotingId(null);
    }
  };

  const programOptions = [
    { value: 'ALL', label: 'All Courses' },
    ...data.seat_summary.map((s) => ({
      value: s.program_code,
      label: s.program_code,
    })),
  ];

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-4"
    >
      <PageHeader
        title={`Waiting List Management (${data.cycle.year_label})`}
        subtitle="Maintain ordered program waiting lists, automatically synchronize vacant quota seats, and notify eligible candidates"
        badge={
          <span className="px-3 py-1 rounded-full glass-pill text-blue-700 text-xs font-bold">
            {data.summary.total_waitlisted} Waitlisted • {data.summary.eligible_now} Ready to Promote
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={notifying}
              onClick={handleNotifyEligible}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-pill text-xs font-bold text-slate-800 hover:bg-white disabled:opacity-60"
            >
              <BellRing className="w-3.5 h-3.5 text-amber-600" />
              {notifying ? 'Notifying...' : 'Notify Eligible Candidates'}
            </button>
            <button
              type="button"
              disabled={syncing}
              onClick={handleAutoAllocate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing Seats...' : 'Auto-Update Seats & Promote'}
            </button>
          </div>
        }
      />

      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="grid grid-cols-1 sm:grid-cols-3 gap-3.5"
      >
        <KpiCard
          label="Active Waitlisted"
          value={data.summary.total_waitlisted}
          sub="Ordered by Merit Rank"
          icon={Clock}
          accent="amber"
        />
        <KpiCard
          label="Eligible Now (Vacant Match)"
          value={data.summary.eligible_now}
          sub="Ready for immediate seat allotment"
          icon={UserCheck}
          accent="emerald"
        />
        <KpiCard
          label="Total Available Seats"
          value={data.summary.total_vacant_seats}
          sub="Across all UG/PG quotas"
          icon={Layers}
          accent="blue"
        />
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-4 glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Live Course Seat Availability
            </h2>
            <p className="text-[11px] text-slate-500">
              Vacant seats vs. active waitlist demand per program
            </p>
          </div>
          <div className="space-y-2.5">
            {data.seat_summary.map((s) => (
              <div
                key={s.program_id}
                className="rounded-xl p-3 bg-white/75 border border-white/95 shadow-sm flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900">{s.program_code}</div>
                  <div className="text-[10px] text-slate-500 truncate">{s.program_title}</div>
                  <div className="text-[10px] font-mono text-slate-600 mt-0.5">
                    Filled {s.filled_seats}/{s.allocated_seats}
                  </div>
                </div>
                <div className="text-right shrink-0 space-y-0.5">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      s.vacant_seats > 0
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {s.vacant_seats} Vacant
                  </span>
                  <div className="text-[10px] font-bold text-amber-700">
                    {s.waitlisted_count} Waitlisted
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 glass-panel rounded-2xl overflow-hidden flex flex-col">
          <div className="p-4 sm:p-5 border-b border-blue-100/70 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Waiting List Queue</h2>
              <p className="text-[11px] text-slate-500">
                Candidates queued in deterministic Merit Rank order with live quota eligibility
              </p>
            </div>
            <FilterChips
              value={programFilter}
              onChange={(val) => {
                setProgramFilter(val);
                setPage(0);
              }}
              options={programOptions}
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-blue-50/60 border-b border-blue-100/80 text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3">WL #</th>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-4 py-3">Course / Quota</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Eligibility</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-100/50 text-xs">
                {paged.items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      No candidates are currently on the waiting list for this filter.
                    </td>
                  </tr>
                ) : (
                  paged.items.map((w) => (
                    <tr key={w.alloc_id} className="hover:bg-blue-50/40 transition-colors">
                      <td className="px-4 py-3 font-mono font-extrabold text-amber-700">
                        #{w.waitlist_no ?? '—'}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-800">
                        {w.merit_rank ? `#${w.merit_rank}` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{w.full_name}</div>
                        <div className="text-[10px] font-mono text-slate-500">
                          {w.application_no} • {w.category}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-800">{w.program_code}</div>
                        <div className="text-[10px] text-slate-500">Round {w.round_no} • {w.quota_category}</div>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-blue-700">
                        {w.composite_score ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        {w.eligible_now ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                            <CheckCircle2 className="w-3 h-3" /> Seat Open ({w.eligible_quota})
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">
                            Awaiting Vacancy
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={!w.eligible_now || promotingId === w.alloc_id}
                          onClick={() => handlePromoteOne(w.alloc_id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg glass-btn-primary text-[11px] font-bold disabled:opacity-40"
                        >
                          <ArrowUpRight className="w-3 h-3" />
                          {promotingId === w.alloc_id ? 'Promoting...' : 'Promote'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            pageIndex={paged.pageIndex}
            pageSize={paged.pageSize}
            totalItems={paged.totalItems}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(0);
            }}
            pageSizeOptions={[6, 12, 24]}
          />
        </div>
      </div>
    </motion.div>
  );
}
