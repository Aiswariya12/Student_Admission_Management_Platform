import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Search, ArrowUpDown, Filter, RotateCcw, Download } from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch } from '../lib/api.ts';
import { pageVariants } from '../lib/motion.ts';
import { paginateList, type ApplicationSearchResponseModel } from '../common/models.ts';
import { SkeletonTable } from '../common/components/Skeleton.tsx';
import { ErrorRetryCard, PageHeader, StatusBadge } from '../common/components/UiPrimitives.tsx';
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

  const { data, isLoading, isError, refetch } = useQuery({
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

  const activeFilters =
    (q.trim() ? 1 : 0) +
    (course !== 'ALL' ? 1 : 0) +
    (department !== 'ALL' ? 1 : 0) +
    (status !== 'ALL' ? 1 : 0);

  const handleReset = () => {
    setQ('');
    setCourse('ALL');
    setDepartment('ALL');
    setStatus('ALL');
    setSortBy('application_date');
    setSortDir('desc');
    setPage(0);
  };

  const handleExportCsv = () => {
    const rows = data?.results ?? [];
    if (rows.length === 0) {
      toast.info('No filtered records to export.');
      return;
    }
    const header = [
      'Application ID',
      'Full Name',
      'Email',
      'Category',
      'Course',
      'Department',
      'XII %',
      'Entrance %ile',
      'Merit Rank',
      'Status',
      'Application Date',
    ];
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [
      header.map(escape).join(','),
      ...rows.map((r) =>
        [
          r.application_no,
          r.full_name,
          r.email,
          r.category,
          r.course_code,
          r.department,
          r.board_xii_pct,
          r.entrance_pct,
          r.merit_rank ?? '',
          r.status,
          r.application_date,
        ]
          .map(escape)
          .join(',')
      ),
    ].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'eduadmit_filtered_applications.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} filtered record(s) to CSV.`);
  };

  if (isError) {
    return (
      <div className="space-y-4 max-w-[1440px] mx-auto">
        <PageHeader
          breadcrumb="/ officer / search"
          title="Advanced Applicant Search & Filtering"
          subtitle="Search by Application ID, filter by Course, Department & Status, sort by Date or Merit Rank"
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
        breadcrumb="/ officer / search"
        title="Advanced Applicant Search & Filtering"
        subtitle="Search by Application ID or Candidate, filter by Course, Department & Admission Status, and sort by Date or Merit Rank"
        badge={
          data && (
            <span className="px-3 py-1 rounded-full bg-[#FAF0CE] border border-[#E6CE82] text-[#7A5B10] text-xs font-bold">
              {data.total} Matching {activeFilters > 0 ? `• ${activeFilters} Filter${activeFilters > 1 ? 's' : ''}` : ''}
            </span>
          )
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-b from-[#F2D678] via-[#E4BC49] to-[#D1A026] hover:brightness-105 text-[#06211A] border border-[#C39522]/60 text-xs font-extrabold shadow-sm transition-all"
            >
              <Download className="w-3.5 h-3.5" /> Export Filtered CSV
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#D4E2DA] hover:bg-[#F4F9F6] text-xs font-bold text-[#284D40] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#0B6B4F]" /> Reset
            </button>
          </div>
        }
      />

      <div className="rounded-2xl bg-white border border-[#DFEAE4] shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs font-extrabold text-[#08211A]">
          <Filter className="w-3.5 h-3.5 text-[#0B6B4F]" />
          Search &amp; Multi-Attribute Filter Controls
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#647E74] mb-1">
              Search ID / Name / Email
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#7D968C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(0);
                }}
                placeholder="e.g. EDU-2027-..."
                className="w-full h-[38px] glass-input rounded-xl pl-8 pr-3 text-xs text-[#08211A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#647E74] mb-1">Course</label>
            <select
              value={course}
              onChange={(e) => {
                setCourse(e.target.value);
                setPage(0);
              }}
              className="w-full h-[38px] glass-input rounded-xl px-3 text-xs text-[#08211A]"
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
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#647E74] mb-1">Department</label>
            <select
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setPage(0);
              }}
              className="w-full h-[38px] glass-input rounded-xl px-3 text-xs text-[#08211A]"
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
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#647E74] mb-1">
              Admission Status
            </label>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
              }}
              className="w-full h-[38px] glass-input rounded-xl px-3 text-xs text-[#08211A]"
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
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#647E74] mb-1">Sort By</label>
            <div className="flex gap-1.5">
              <select
                value={sortBy}
                onChange={(e) => {
                  const next = e.target.value as 'application_date' | 'merit_rank';
                  setSortBy(next);
                  setSortDir(next === 'merit_rank' ? 'asc' : 'desc');
                  setPage(0);
                }}
                className="flex-1 h-[38px] glass-input rounded-xl px-2.5 text-xs text-[#08211A]"
              >
                <option value="application_date">Date</option>
                <option value="merit_rank">Merit Rank</option>
              </select>
              <button
                type="button"
                onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                title={`Direction: ${sortDir.toUpperCase()}`}
                className="h-[38px] px-2.5 rounded-xl bg-[#F4F9F6] border border-[#CEE0D6] text-xs font-bold text-[#0B6B4F] inline-flex items-center gap-1"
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
        <div className="rounded-2xl bg-white border border-[#DFEAE4] shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F6FAF7] border-b border-[#E7EFEA] text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#647E74]">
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
              <tbody className="divide-y divide-[#EEF3F0] text-xs">
                {paged.items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-[#647E74]">
                      No applications matched your search and filter criteria.
                    </td>
                  </tr>
                ) : (
                  paged.items.map((r) => (
                    <tr key={r.app_id} className="hover:bg-[#F8FBF9] transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-[#0B6B4F] whitespace-nowrap">
                        {r.application_no}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#08211A]">{r.full_name}</div>
                        <div className="text-[11px] text-[#6E877D]">{r.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#08211A]">{r.course_code}</div>
                        <div className="text-[11px] text-[#6E877D]">{r.department}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-[#284D40]">{r.category}</td>
                      <td className="px-4 py-3 font-mono text-[11px] whitespace-nowrap">
                        {r.board_xii_pct}% / {r.entrance_pct}%ile
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-[#08211A] whitespace-nowrap">
                        {r.merit_rank ? `#${r.merit_rank}` : '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-[#647E74] whitespace-nowrap">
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
