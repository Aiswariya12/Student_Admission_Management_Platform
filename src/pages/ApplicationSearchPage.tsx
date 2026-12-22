import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Search, ArrowUpDown, Filter, RotateCcw } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { pageVariants } from '../lib/motion.ts';
import { paginateList, type ApplicationSearchResponseModel } from '../common/models.ts';
import { SkeletonTable } from '../common/components/Skeleton.tsx';
import { PageHeader, StatusBadge } from '../common/components/UiPrimitives.tsx';
import { Pagination } from '../common/components/Pagination.tsx';

export function ApplicationSearchPage() {
  const [q, setQ] = useState('');
  const [course, setCourse] = useState('ALL');
  const [department, setDepartment] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [sortBy, setSortBy] = useState<'application_date' | 'merit_rank'>('application_date');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(8);

  const { data, isLoading } = useQuery({
    queryKey: ['advanced-app-search', q, course, department, status, sortBy, sortDir],
    queryFn: () => {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (course !== 'ALL') params.set('program_code', course);
      if (department !== 'ALL') params.set('department', department);
      if (status !== 'ALL') params.set('status', status);
      params.set('sort_by', sortBy);
      params.set('sort_dir', sortDir);
      return apiFetch<ApplicationSearchResponseModel>(
        `/api/v1/officer/applications/search?${params.toString()}`
      );
    },
  });

  const paged = paginateList(data?.results ?? [], page, pageSize);

  const handleReset = () => {
    setQ('');
    setCourse('ALL');
    setDepartment('ALL');
    setStatus('ALL');
    setSortBy('application_date');
    setSortDir('desc');
    setPage(0);
  };

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-4"
    >
      <PageHeader
        title="Advanced Applicant Search & Filtering"
        subtitle="Search by Application ID or Candidate, filter by Course, Department & Admission Status, and sort by Date or Merit Rank"
        badge={
          data && (
            <span className="px-3 py-1 rounded-full glass-pill text-teal-700 text-xs font-bold">
              {data.total} Matching Records
            </span>
          )
        }
        actions={
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-pill text-xs font-bold text-slate-700 hover:bg-white"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Filters
          </button>
        }
      />

      <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
          <Filter className="w-3.5 h-3.5 text-teal-600" />
          Search &amp; Multi-Attribute Filter Controls
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <label className="block text-[10px] font-bold text-slate-600 mb-1">
              Search Application ID / Name / Email
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(0);
                }}
                placeholder="e.g. EDU-2027-..."
                className="w-full glass-input rounded-xl pl-8 pr-3 py-2 text-xs text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-1">Course</label>
            <select
              value={course}
              onChange={(e) => {
                setCourse(e.target.value);
                setPage(0);
              }}
              className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
            >
              <option value="ALL">All Courses</option>
              {(data?.filters.courses ?? []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-1">Department</label>
            <select
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setPage(0);
              }}
              className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
            >
              <option value="ALL">All Departments</option>
              {(data?.filters.departments ?? []).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-1">
              Admission Status
            </label>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
              }}
              className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
            >
              <option value="ALL">All Statuses</option>
              {(data?.filters.statuses ?? []).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-1">Sort By</label>
            <div className="flex gap-1.5">
              <select
                value={sortBy}
                onChange={(e) => {
                  const next = e.target.value as 'application_date' | 'merit_rank';
                  setSortBy(next);
                  setSortDir(next === 'merit_rank' ? 'asc' : 'desc');
                  setPage(0);
                }}
                className="flex-1 glass-input rounded-xl px-2.5 py-2 text-xs text-slate-900"
              >
                <option value="application_date">Application Date</option>
                <option value="merit_rank">Merit Rank</option>
              </select>
              <button
                type="button"
                onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                title={`Direction: ${sortDir.toUpperCase()}`}
                className="px-2.5 rounded-xl glass-pill text-xs font-bold text-teal-700 inline-flex items-center gap-1"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                {sortDir === 'asc' ? 'ASC' : 'DESC'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {isLoading ? (
        <SkeletonTable rows={6} />
      ) : (
        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-teal-50/60 border-b border-teal-100/80 text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3">Application ID</th>
                  <th className="px-4 py-3">Applicant</th>
                  <th className="px-4 py-3">Course &amp; Department</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">XII / Entrance</th>
                  <th className="px-4 py-3">Merit Rank</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-teal-100/50 text-xs">
                {paged.items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      No applications matched your search and filter criteria.
                    </td>
                  </tr>
                ) : (
                  paged.items.map((r) => (
                    <tr key={r.app_id} className="hover:bg-teal-50/40 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-teal-700 whitespace-nowrap">
                        {r.application_no}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{r.full_name}</div>
                        <div className="text-[11px] text-slate-500">{r.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-800">{r.course_code}</div>
                        <div className="text-[11px] text-slate-500">{r.department}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">{r.category}</td>
                      <td className="px-4 py-3 font-mono text-[11px] whitespace-nowrap">
                        {r.board_xii_pct}% / {r.entrance_pct}%ile
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                        {r.merit_rank ? `#${r.merit_rank}` : '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {new Date(r.application_date).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={r.status} />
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
            pageSizeOptions={[5, 8, 15, 25]}
          />
        </div>
      )}
    </motion.div>
  );
}
