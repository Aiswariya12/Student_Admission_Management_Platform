import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { FileSpreadsheet, FileText, Download, Search, BarChart3 } from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, getStoredToken } from '../lib/api.ts';
import { pageVariants } from '../lib/motion.ts';
import { paginateList, type ReportResponseModel } from '../common/models.ts';
import { SkeletonTable } from '../common/components/Skeleton.tsx';
import { FilterChips, PageHeader } from '../common/components/UiPrimitives.tsx';
import { Pagination } from '../common/components/Pagination.tsx';

type ReportKind = 'COURSE_WISE' | 'STUDENT_ADMISSIONS' | 'MERIT_LIST';

export function ReportsPage() {
  const [reportType, setReportType] = useState<ReportKind>('COURSE_WISE');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(8);
  const [downloading, setDownloading] = useState<'pdf' | 'excel' | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['officer-report', reportType],
    queryFn: () =>
      apiFetch<ReportResponseModel>(`/api/v1/officer/reports?type=${reportType}`),
  });

  const filteredRows = useMemo(() => {
    const rows = data?.rows ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => row.some((cell) => cell.toLowerCase().includes(q)));
  }, [data?.rows, search]);

  const paged = paginateList(filteredRows, page, pageSize);

  const handleDownload = async (format: 'pdf' | 'excel') => {
    setDownloading(format);
    try {
      const token = getStoredToken();
      const res = await fetch(
        `/api/v1/officer/reports/export/${format}?type=${encodeURIComponent(reportType)}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );
      if (!res.ok) {
        throw new Error(`Failed to generate ${format.toUpperCase()} report.`);
      }
      const blob = await res.blob();
      const ext = format === 'pdf' ? 'pdf' : 'xlsx';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `eduadmit_${reportType.toLowerCase()}_report.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`${reportType.replace('_', ' ')} ${ext.toUpperCase()} report downloaded.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setDownloading(null);
    }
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
        title="Institutional Report Generation Hub"
        subtitle="Generate Course-wise Admission Reports, Student Admission Reports & Merit List Reports in PDF and Excel (.xlsx)"
        badge={
          data && (
            <span className="px-3 py-1 rounded-full glass-pill text-teal-700 text-xs font-bold">
              {data.cycle_label} • {data.rows.length} Rows
            </span>
          )
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={downloading !== null}
              onClick={() => handleDownload('pdf')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-pill text-teal-700 hover:bg-white text-xs font-bold disabled:opacity-60"
            >
              <FileText className="w-3.5 h-3.5" />
              {downloading === 'pdf' ? 'Exporting PDF...' : 'Export PDF'}
            </button>
            <button
              type="button"
              disabled={downloading !== null}
              onClick={() => handleDownload('excel')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold disabled:opacity-60"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {downloading === 'excel' ? 'Exporting Excel...' : 'Export Excel (.xlsx)'}
            </button>
          </div>
        }
      />

      <div className="glass-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <FilterChips
          value={reportType}
          onChange={(val) => {
            setReportType(val);
            setPage(0);
          }}
          options={[
            { value: 'COURSE_WISE', label: 'Course-Wise Admission Report' },
            { value: 'STUDENT_ADMISSIONS', label: 'Student Admission Report' },
            { value: 'MERIT_LIST', label: 'Merit List Report' },
          ]}
        />

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Filter report rows..."
            className="w-full glass-input rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900"
          />
        </div>
      </div>

      {isLoading || !data ? (
        <SkeletonTable rows={6} />
      ) : (
        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-teal-100/70 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-600 to-teal-500 text-white flex items-center justify-center shadow-sm">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">{data.title}</h2>
                <p className="text-[11px] text-slate-500">
                  Generated live at {new Date(data.generated_at).toLocaleString()}
                </p>
              </div>
            </div>
            <span className="text-[11px] font-mono text-slate-500 inline-flex items-center gap-1">
              <Download className="w-3 h-3" /> PDF &amp; Excel Ready
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-teal-50/60 border-b border-teal-100/80 text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                  {data.columns.map((col) => (
                    <th key={col} className="px-4 py-3 whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-teal-100/50 text-xs">
                {paged.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={data.columns.length}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      No records found for this report filter.
                    </td>
                  </tr>
                ) : (
                  paged.items.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-teal-50/40 transition-colors">
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="px-4 py-2.5 text-slate-800 whitespace-nowrap font-medium"
                        >
                          {cell}
                        </td>
                      ))}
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
