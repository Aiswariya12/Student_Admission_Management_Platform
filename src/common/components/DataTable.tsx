import React, { useState } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { motion } from 'framer-motion';
import { ArrowUpDown, Search } from 'lucide-react';
import { Pagination } from './Pagination.tsx';
import { SkeletonTable } from './Skeleton.tsx';
import { fadeInScale } from '../../lib/motion.ts';

interface DataTableProps<TData> {
  title: string;
  subtitle?: string;
  titleIcon?: React.ReactNode;
  data: TData[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<TData, any>[];
  isLoading?: boolean;
  searchPlaceholder?: string;
  showSearch?: boolean;
  compactFooter?: boolean;
  dense?: boolean;
  fillHeight?: boolean;
  defaultPageSize?: number;
  pageSizeOptions?: number[];
  headerExtra?: React.ReactNode;
  emptyMessage?: string;
}

export function DataTable<TData>({
  title,
  subtitle,
  titleIcon,
  data,
  columns,
  isLoading = false,
  searchPlaceholder = 'Search records...',
  showSearch = true,
  compactFooter = false,
  dense = false,
  fillHeight = false,
  defaultPageSize = 5,
  pageSizeOptions = [5, 10, 20, 50],
  headerExtra,
  emptyMessage = 'No matching records found.',
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: defaultPageSize });

  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter, pagination },
    onSortingChange: setSorting,
    onGlobalFilterChange: (val) => {
      setGlobalFilter(val);
      setPagination((p) => ({ ...p, pageIndex: 0 }));
    },
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  if (isLoading) {
    return <SkeletonTable rows={defaultPageSize} cols={Math.min(6, columns.length)} />;
  }

  const filteredCount = table.getFilteredRowModel().rows.length;
  const pageIdx = table.getState().pagination.pageIndex;
  const pageSz = table.getState().pagination.pageSize;
  const pageCount = Math.max(1, table.getPageCount());
  const startRow = filteredCount === 0 ? 0 : pageIdx * pageSz + 1;
  const endRow = Math.min(filteredCount, (pageIdx + 1) * pageSz);

  return (
    <motion.div
      variants={fadeInScale}
      initial="initial"
      animate="animate"
      className={`glass-panel rounded-2xl overflow-hidden ${
        fillHeight ? 'h-full flex flex-col justify-between' : ''
      }`}
    >
      <div>
        <div className="p-3.5 sm:p-5 border-b border-slate-300/70 bg-gradient-to-b from-white/70 to-slate-100/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {titleIcon}
          <div>
            <h2 className="text-sm font-bold text-slate-900">{title}</h2>
            {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {compactFooter && (
            <span className="text-[11px] font-semibold text-slate-500">
              Showing {startRow}–{endRow} of {filteredCount} Rows
            </span>
          )}
          {headerExtra}
          {showSearch && (
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-blue-500/70 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalFilter ?? ''}
                onChange={(e) => table.setGlobalFilter(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl glass-input text-xs"
              />
            </div>
          )}
        </div>
      </div>

      <div className={`overflow-x-auto ${fillHeight ? 'flex-1' : ''}`}>
        <table className="w-full text-left border-collapse">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="bg-gradient-to-b from-slate-200/75 via-slate-100/80 to-slate-200/70 border-b border-slate-300/80">
                {hg.headers.map((header) => (
                  <th
                    key={header.id}
                    onClick={header.column.getToggleSortingHandler()}
                    className={`${compactFooter || dense ? 'px-2 py-2 text-[10.5px]' : 'px-3 py-2.5 text-[11px]'} font-bold tracking-wide text-slate-600 whitespace-nowrap ${
                      header.column.getCanSort() ? 'cursor-pointer select-none hover:text-blue-700' : ''
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {header.column.getCanSort() && <ArrowUpDown className="w-3 h-3 opacity-40" />}
                    </span>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-slate-300/50">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="p-8 text-center text-xs text-slate-500">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="hover:bg-white/70 transition-colors">
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className={`${compactFooter || dense ? 'px-2 py-2' : 'px-3 py-2.5'} align-middle`}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      </div>

      {compactFooter ? (
        <div className="px-4 py-2.5 border-t border-blue-100/80 bg-blue-50/30 flex items-center justify-center gap-1.5">
          {pageIdx > 0 && (
            <button
              type="button"
              onClick={() => table.previousPage()}
              className="w-7 h-7 rounded-lg glass-pill text-xs font-bold text-slate-600 hover:text-blue-700 flex items-center justify-center"
              aria-label="Previous page"
            >
              ‹
            </button>
          )}
          {Array.from({ length: pageCount }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => table.setPageIndex(i)}
              className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center transition-all ${
                i === pageIdx ? 'glass-btn-primary' : 'glass-pill text-slate-700 hover:text-blue-700'
              }`}
            >
              {i + 1}
            </button>
          ))}
          <button
            type="button"
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
            className="w-7 h-7 rounded-lg glass-pill text-xs font-bold text-slate-600 hover:text-blue-700 disabled:opacity-40 flex items-center justify-center"
            aria-label="Next page"
          >
            ›
          </button>
        </div>
      ) : (
        <Pagination
          pageIndex={pageIdx}
          pageSize={pageSz}
          totalItems={filteredCount}
          onPageChange={(idx) => table.setPageIndex(idx)}
          onPageSizeChange={(sz) => table.setPageSize(sz)}
          pageSizeOptions={pageSizeOptions}
        />
      )}
    </motion.div>
  );
}
