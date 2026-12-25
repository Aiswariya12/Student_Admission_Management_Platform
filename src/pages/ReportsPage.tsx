import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { FileSpreadsheet, FileText, Download, Search, BarChart3, Layers, Calendar, Columns3 } from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, getStoredToken } from '../lib/api.ts';
import { pageVariants, staggerContainer } from '../lib/motion.ts';
import { paginateList, type ReportResponseModel } from '../common/models.ts';
import { SkeletonTable } from '../common/components/Skeleton.tsx';
import { ErrorRetryCard, FilterChips, KpiCard, PageHeader } from '../common/components/UiPrimitives.tsx';
import { Pagination } from '../common/components/Pagination.tsx';

type ReportKind = 'COURSE_WISE' | 'STUDENT_ADMISSIONS' | 'MERIT_LIST';

export function ReportsPage() {
  const [reportType, setReportType] = useState<ReportKind>('COURSE_WISE');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(8);
  const [downloading, setDownloading] = useState<'pdf' | 'excel' | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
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

  if (isError) {
    return (
      <div className="space-y-4 max-w-[1440px] mx-auto">
        <PageHeader
          breadcrumb="/ officer / reports"
          title="Institutional Report Generation Hub"
          subtitle="Generate Course-wise, Student Admission & Merit List reports in PDF and Excel (.xlsx)"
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
        breadcrumb="/ officer / reports"
        title="Institutional Report Generation Hub"
        subtitle="Generate Course-wise Admission Reports, Student Admission Reports & Merit List Reports in PDF and Excel (.xlsx)"
        badge={
          data && (
            <span className="px-3 py-1 rounded-full bg-[#FAF0CE] border border-[#E6CE82] text-[#7A5B10] text-xs font-bold">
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#D4E2DA] hover:bg-[#F4F9F6] text-[#0B5A42] text-xs font-bold disabled:opacity-60 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-[#0B6B4F]" />
              {downloading === 'pdf' ? 'Exporting PDF...' : 'Export PDF'}
            </button>
            <button
              type="button"
              disabled={downloading !== null}
              onClick={() => handleDownload('excel')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-b from-[#F2D678] via-[#E4BC49] to-[#D1A026] hover:brightness-105 text-[#06211A] border border-[#C39522]/60 text-xs font-extrabold disabled:opacity-60 shadow-sm transition-all"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {downloading === 'excel' ? 'Exporting Excel...' : 'Export Excel (.xlsx)'}
            </button>
          </div>
        }
      />

      {data && (
        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
        >
          <KpiCard label="Total Rows" value={data.rows.length} sub="Live database snapshot" icon={Layers} accent="emerald" />
          <KpiCard label="Filtered Rows" value={filteredRows.length} sub={search ? 'Active search match' : 'Showing all'} icon={BarChart3} accent="teal" />
          <KpiCard label="Columns" value={data.columns.length} sub="Structured schema" icon={Columns3} accent="violet" />
          <KpiCard label="Active Cycle" value={data.cycle_label} sub="PDF & XLSX ready" icon={Calendar} accent="amber" />
        </motion.div>
      )}

      <div className="rounded-2xl bg-white border border-[#DFEAE4] p-4 shadow-[0_8px_24px_-18px_rgba(5,29,23,0.14)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <FilterChips
          value={reportType}
          onChange={(val) => {
            setReportType(val);
            setPage(0);
          }}
          options={[
            { value: 'COURSE_WISE', label: 'Course-Wise' },
            { value: 'STUDENT_ADMISSIONS', label: 'Student Admissions' },
            { value: 'MERIT_LIST', label: 'Merit List' },
          ]}
        />

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#7D968C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Filter report rows..."
            className="w-full h-[36px] glass-input rounded-xl pl-8 pr-3 text-xs text-[#08211A]"
          />
        </div>
      </div>

      {isLoading || !data ? (
        <SkeletonTable rows={6} />
      ) : (
        <div className="rounded-2xl bg-white border border-[#DFEAE4] shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#E7EFEA] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#063B2C] text-[#E5C158] flex items-center justify-center shrink-0">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[#08211A]">{data.title}</h2>
                <p className="text-[11px] text-[#647E74]">
                  Generated live at {new Date(data.generated_at).toLocaleString()}
                </p>
              </div>
            </div>
            <span className="text-[11px] font-mono text-[#0B6B4F] inline-flex items-center gap-1 font-bold">
              <Download className="w-3 h-3" /> PDF &amp; Excel Ready
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F6FAF7] border-b border-[#E7EFEA] text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#647E74]">
                  {data.columns.map((col) => (
                    <th key={col} className="px-4 py-3 whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] text-xs">
                {paged.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={data.columns.length}
                      className="px-4 py-10 text-center text-[#647E74]"
                    >
                      No records found for this report filter.
                    </td>
                  </tr>
                ) : (
                  paged.items.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-[#F8FBF9] transition-colors">
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="px-4 py-2.5 text-[#08211A] whitespace-nowrap font-medium"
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
