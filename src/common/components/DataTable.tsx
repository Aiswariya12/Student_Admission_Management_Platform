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
  data: TData[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<TData, any>[];
  isLoading?: boolean;
  searchPlaceholder?: string;
  defaultPageSize?: number;
  pageSizeOptions?: number[];
  headerExtra?: React.ReactNode;
  emptyMessage?: string;
}

export function DataTable<TData>({
  title,
  subtitle,
  data,
  columns,
  isLoading = false,
  searchPlaceholder = 'Search records...',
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

  return (
    <motion.div
      variants={fadeInScale}
      initial="initial"
      animate="animate"
      className="glass-panel rounded-2xl overflow-hidden"
    >
      <div className="p-4 sm:p-5 border-b border-blue-100/80 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {headerExtra}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-blue-500/70 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={globalFilter ?? ''}
              onChange={(e) => table.setGlobalFilter(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl glass-input text-xs"
            />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="bg-blue-50/60 border-b border-blue-100/90">
                {hg.headers.map((header) => (
                  <th
                    key={header.id}
                    onClick={header.column.getToggleSortingHandler()}
                    className={`px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-600 whitespace-nowrap ${
                      header.column.getCanSort() ? 'cursor-pointer select-none hover:text-blue-700' : ''
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {header.column.getCanSort() && <ArrowUpDown className="w-3 h-3 opacity-45" />}
                    </span>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-blue-100/60">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="p-8 text-center text-xs text-slate-400">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="hover:bg-blue-50/50 transition-colors">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3 align-middle">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        pageIndex={table.getState().pagination.pageIndex}
        pageSize={table.getState().pagination.pageSize}
        totalItems={filteredCount}
        onPageChange={(idx) => table.setPageIndex(idx)}
        onPageSizeChange={(sz) => table.setPageSize(sz)}
        pageSizeOptions={pageSizeOptions}
      />
    </motion.div>
  );
}
