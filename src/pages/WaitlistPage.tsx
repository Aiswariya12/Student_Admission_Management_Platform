import { useMemo, useState } from 'react';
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
  Search,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError } from '../lib/api.ts';
import { pageVariants, staggerContainer } from '../lib/motion.ts';
import { paginateList, type WaitlistOverviewResponse } from '../common/models.ts';
import { SkeletonDashboard } from '../common/components/Skeleton.tsx';
import { ErrorRetryCard, FilterChips, KpiCard, PageHeader } from '../common/components/UiPrimitives.tsx';
import { Pagination } from '../common/components/Pagination.tsx';

export function WaitlistPage() {
  const queryClient = useQueryClient();
  const [programFilter, setProgramFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(6);
  const [syncing, setSyncing] = useState(false);
  const [notifying, setNotifying] = useState(false);
  const [promotingId, setPromotingId] = useState<number | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['officer-waitlist', programFilter],
    queryFn: () =>
      apiFetch<WaitlistOverviewResponse>(
        `/api/v1/officer/waitlist?program_code=${encodeURIComponent(programFilter)}`
      ),
  });

  const filteredWaitlist = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data?.waitlist ?? [];
    if (!q) return list;
    return list.filter((w) =>
      [w.full_name, w.application_no, w.email, w.program_code, w.category]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [data?.waitlist, search]);

  if (isLoading) {
    return <SkeletonDashboard />;
  }

  if (isError || !data) {
    return (
      <div className="space-y-4 max-w-[1440px] mx-auto">
        <PageHeader
          breadcrumb="/ officer / waitlist"
          title="Waiting List Management"
          subtitle="Maintain ordered program waiting lists, update vacant seats, and notify eligible candidates"
        />
        <ErrorRetryCard onRetry={() => refetch()} />
      </div>
    );
  }

  const paged = paginateList(filteredWaitlist, page, pageSize);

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
      className="space-y-4 max-w-[1440px] mx-auto"
    >
      <PageHeader
        breadcrumb="/ officer / waitlist"
        title={`Waiting List Management (${data.cycle.year_label})`}
        subtitle="Maintain ordered program waiting lists, automatically synchronize vacant quota seats, and notify eligible candidates"
        badge={
          <span className="px-3 py-1 rounded-full bg-[#FAF0CE] border border-[#E6CE82] text-[#7A5B10] text-xs font-bold">
            {data.summary.total_waitlisted} Waitlisted • {data.summary.eligible_now} Ready
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={notifying}
              onClick={handleNotifyEligible}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#D4E2DA] hover:bg-[#F4F9F6] text-xs font-bold text-[#284D40] disabled:opacity-60 transition-colors"
            >
              <BellRing className="w-3.5 h-3.5 text-[#A47914]" />
              {notifying ? 'Notifying...' : 'Notify Eligible'}
            </button>
            <button
              type="button"
              disabled={syncing}
              onClick={handleAutoAllocate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-b from-[#F2D678] via-[#E4BC49] to-[#D1A026] hover:brightness-105 text-[#06211A] border border-[#C39522]/60 text-xs font-extrabold disabled:opacity-60 shadow-sm transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing Seats...' : 'Auto-Update & Promote'}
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
          sub="Ready for immediate allotment"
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
        {/* Clickable Course Seat Availability Cards */}
        <div className="lg:col-span-4 rounded-2xl bg-white border border-[#DFEAE4] p-4 sm:p-5 shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] space-y-3">
          <div>
            <h2 className="text-sm font-extrabold text-[#08211A]">
              Live Course Seat Availability
            </h2>
            <p className="text-[11px] text-[#647E74]">
              Click any course card to filter the waiting list queue
            </p>
          </div>
          <div className="space-y-2.5">
            {data.seat_summary.map((s) => {
              const active = programFilter === s.program_code;
              const pct = s.allocated_seats > 0 ? Math.round((s.filled_seats / s.allocated_seats) * 100) : 0;
              return (
                <button
                  key={s.program_id}
                  type="button"
                  onClick={() => {
                    setProgramFilter(active ? 'ALL' : s.program_code);
                    setPage(0);
                  }}
                  className={`w-full text-left rounded-xl p-3.5 border transition-all space-y-2 ${
                    active
                      ? 'bg-[#EDF7F2] border-[#0B6B4F] ring-1 ring-[#0B6B4F]/20 shadow-sm'
                      : 'bg-[#F6FAF7] border-[#E2ECE6] hover:border-[#0B6B4F]/35 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#08211A]">{s.program_code}</div>
                      <div className="text-[10.5px] text-[#647E74] truncate">{s.program_title}</div>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          s.vacant_seats > 0
                            ? 'bg-[#E5F4EC] text-[#0B6B4F] border-[#BBE2D0]'
                            : 'bg-[#F1F5F3] text-[#5E786E] border-[#DCE6E0]'
                        }`}
                      >
                        {s.vacant_seats} Vacant
                      </span>
                      <div className="text-[10px] font-bold text-[#9A7214]">
                        {s.waitlisted_count} Waitlisted
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-mono text-[#5E786E]">
                      <span>Filled {s.filled_seats}/{s.allocated_seats}</span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#E2ECE6] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0B7A57] to-[#C89920]"
                        style={{ width: `${Math.max(s.filled_seats > 0 ? 5 : 0, pct)}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Waiting List Queue */}
        <div className="lg:col-span-8 rounded-2xl bg-white border border-[#DFEAE4] shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] overflow-hidden flex flex-col">
          <div className="p-4 sm:p-5 border-b border-[#E7EFEA] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-[#08211A]">Waiting List Queue</h2>
                <p className="text-[11px] text-[#647E74]">
                  Candidates queued in deterministic Merit Rank order with live quota eligibility
                </p>
              </div>
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-[#7D968C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Search candidate or ID..."
                  className="w-full h-[34px] pl-8 pr-3 rounded-xl bg-[#F5F9F6] border border-[#DCE7E1] text-xs text-[#08211A] focus:outline-none focus:border-[#0B6B4F]"
                />
              </div>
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
                <tr className="bg-[#F6FAF7] border-b border-[#E7EFEA] text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#647E74]">
                  <th className="px-4 py-3">WL #</th>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-4 py-3">Course / Quota</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Eligibility</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] text-xs">
                {paged.items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-[#647E74]">
                      No candidates are currently on the waiting list for this filter.
                    </td>
                  </tr>
                ) : (
                  paged.items.map((w) => (
                    <tr key={w.alloc_id} className="hover:bg-[#F8FBF9] transition-colors">
                      <td className="px-4 py-3 font-mono font-extrabold text-[#A47914]">
                        #{w.waitlist_no ?? '—'}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-[#08211A]">
                        {w.merit_rank ? `#${w.merit_rank}` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#08211A]">{w.full_name}</div>
                        <div className="text-[10.5px] font-mono text-[#6E877D]">
                          {w.application_no} • {w.category}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#08211A]">{w.program_code}</div>
                        <div className="text-[10.5px] text-[#6E877D]">Round {w.round_no} • {w.quota_category}</div>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-[#0B7A57]">
                        {w.composite_score ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        {w.eligible_now ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E5F4EC] text-[#0B6B4F] border border-[#BBE2D0] whitespace-nowrap">
                            <CheckCircle2 className="w-3 h-3" /> Seat Open ({w.eligible_quota})
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F1F5F3] text-[#5E786E] border border-[#DCE6E0] whitespace-nowrap">
                            Awaiting Vacancy
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={!w.eligible_now || promotingId === w.alloc_id}
                          onClick={() => handlePromoteOne(w.alloc_id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#063B2C] hover:brightness-110 text-white text-[11px] font-bold disabled:opacity-40 transition-all"
                        >
                          <ArrowUpRight className="w-3 h-3 text-[#E5C158]" />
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
