import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Download,
  Inbox,
  Mail,
  MessageSquareText,
  Phone,
  Save,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError } from '../lib/api.ts';
import { pageVariants, staggerContainer } from '../lib/motion.ts';
import {
  paginateList,
  type ContactListResponseModel,
  type ContactMessageModel,
} from '../common/models.ts';
import { SkeletonDashboard } from '../common/components/Skeleton.tsx';
import {
  ErrorRetryCard,
  FilterChips,
  KpiCard,
  PageHeader,
  StatusBadge,
} from '../common/components/UiPrimitives.tsx';
import { Pagination } from '../common/components/Pagination.tsx';

export function AdminContactsPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'NEW' | 'REVIEWED' | 'REPLIED'>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(6);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editStatus, setEditStatus] = useState<'NEW' | 'REVIEWED' | 'REPLIED'>('REVIEWED');
  const [editNotes, setEditNotes] = useState('');
  const [savingId, setSavingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-contacts', statusFilter],
    queryFn: () =>
      apiFetch<ContactListResponseModel>(
        `/api/v1/admin/contacts?status=${encodeURIComponent(statusFilter)}`
      ),
  });

  const filtered = useMemo(() => {
    const list = data?.messages ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((m) =>
      [m.reference_no, m.full_name, m.email, m.phone ?? '', m.subject, m.message, m.admin_notes ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [data?.messages, search]);

  if (isLoading) {
    return <SkeletonDashboard />;
  }

  if (isError || !data) {
    return (
      <div className="space-y-4 max-w-[1440px] mx-auto">
        <PageHeader
          breadcrumb="/ admin / contacts"
          title="Public Contact Inquiries"
          subtitle="Super Admin inbox of every message submitted through the public Contact page"
        />
        <ErrorRetryCard onRetry={() => refetch()} />
      </div>
    );
  }

  const paged = paginateList(filtered, page, pageSize);

  const handleSaveUpdate = async (e: React.FormEvent, contactId: number) => {
    e.preventDefault();
    setSavingId(contactId);
    try {
      await apiFetch(`/api/v1/admin/contacts/${contactId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: editStatus,
          admin_notes: editNotes.trim(),
        }),
      });
      toast.success('Inquiry status & admin note updated.');
      setEditingId(null);
      await queryClient.invalidateQueries({ queryKey: ['admin-contacts'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update inquiry.');
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (contactId: number) => {
    setDeletingId(contactId);
    try {
      await apiFetch(`/api/v1/admin/contacts/${contactId}`, { method: 'DELETE' });
      toast.info('Contact inquiry removed.');
      setConfirmDeleteId(null);
      await queryClient.invalidateQueries({ queryKey: ['admin-contacts'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to delete inquiry.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      toast.info('No inquiries to export.');
      return;
    }
    const cols = ['Reference', 'Name', 'Email', 'Phone', 'Subject', 'Message', 'Status', 'Admin Notes', 'Submitted At'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [
      cols.map(esc).join(','),
      ...filtered.map((m) =>
        [
          m.reference_no,
          m.full_name,
          m.email,
          m.phone ?? '',
          m.subject,
          m.message,
          m.status,
          m.admin_notes ?? '',
          m.created_at,
        ]
          .map(esc)
          .join(',')
      ),
    ].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'eduadmit_public_contacts.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} public inquiry record(s).`);
  };

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-4 max-w-[1440px] mx-auto"
    >
      <PageHeader
        breadcrumb="/ admin / contacts"
        title="Public Contact Inquiries (Super Admin)"
        subtitle="Every inquiry submitted on the public /contact page appears here exclusively for Super Admin review"
        badge={
          <span className="px-3 py-1 rounded-full bg-[#FAF0CE] border border-[#E6CE82] text-[#7A5B10] text-xs font-bold">
            {data.summary.unread_new} New • {data.summary.total} Total
          </span>
        }
        actions={
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-b from-[#F2D678] via-[#E4BC49] to-[#D1A026] hover:brightness-105 text-[#06211A] border border-[#C39522]/60 text-xs font-extrabold shadow-sm transition-all"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        }
      />

      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
      >
        <KpiCard label="Total Inquiries" value={data.summary.total} icon={Inbox} accent="blue" />
        <KpiCard label="New / Unread" value={data.summary.unread_new} icon={Sparkles} accent="amber" />
        <KpiCard label="Reviewed" value={data.summary.reviewed} icon={MessageSquareText} accent="teal" />
        <KpiCard label="Replied" value={data.summary.replied} icon={CheckCircle2} accent="emerald" />
      </motion.div>

      <div className="rounded-2xl bg-white border border-[#DFEAE4] shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E7EFEA] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <FilterChips
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(0);
            }}
            options={[
              { value: 'ALL', label: `All (${data.summary.total})` },
              { value: 'NEW', label: `New (${data.summary.unread_new})` },
              { value: 'REVIEWED', label: `Reviewed (${data.summary.reviewed})` },
              { value: 'REPLIED', label: `Replied (${data.summary.replied})` },
            ]}
          />

          <div className="relative w-full md:w-72">
            <Search className="w-3.5 h-3.5 text-[#7D968C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search name, email, subject, ref ID..."
              className="w-full h-[36px] glass-input rounded-xl pl-8 pr-3 text-xs text-[#08211A]"
            />
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          {paged.items.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-xs text-[#647E74]">
              <Inbox className="w-8 h-8 mx-auto text-[#9EB7AC]" />
              <p>No public contact messages match this filter yet.</p>
            </div>
          ) : (
            paged.items.map((item: ContactMessageModel) => {
              const isEditing = editingId === item.contact_id;
              return (
                <div
                  key={item.contact_id}
                  className="rounded-xl bg-[#F6FAF7] border border-[#E2ECE6] hover:border-[#0B6B4F]/35 p-4 space-y-2.5 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#0B6B4F]">
                        {item.reference_no}
                      </span>
                      <StatusBadge status={item.status} />
                      <span className="text-xs font-extrabold text-[#08211A]">{item.full_name}</span>
                    </div>
                    <span className="text-[10.5px] font-mono text-[#7D968C]">
                      {new Date(item.created_at).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#4E6A5F]">
                    <a
                      href={`mailto:${item.email}`}
                      className="inline-flex items-center gap-1 font-semibold text-[#0B6B4F] hover:underline"
                    >
                      <Mail className="w-3 h-3" /> {item.email}
                    </a>
                    {item.phone && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Phone className="w-3 h-3 text-[#7D968C]" /> {item.phone}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="text-xs sm:text-[13px] font-extrabold text-[#08211A]">
                      {item.subject}
                    </div>
                    <p className="text-xs text-[#3D594F] leading-relaxed whitespace-pre-wrap">
                      {item.message}
                    </p>
                  </div>

                  {item.admin_notes && !isEditing && (
                    <div className="p-3 rounded-xl bg-[#EDF8F2] border border-[#BFE5D1] text-xs space-y-0.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#0B6B4F]">
                        Super Admin Notes {item.reviewed_by_email ? `• ${item.reviewed_by_email}` : ''}
                      </div>
                      <p className="text-[#164234]">{item.admin_notes}</p>
                    </div>
                  )}

                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleSaveUpdate(e, item.contact_id)}
                      className="p-3 rounded-xl bg-white border border-[#CFE2D7] space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[10.5px] font-bold text-[#203830] mb-1">
                            Status
                          </label>
                          <select
                            value={editStatus}
                            onChange={(e) =>
                              setEditStatus(e.target.value as 'NEW' | 'REVIEWED' | 'REPLIED')
                            }
                            className="w-full h-[36px] glass-input rounded-lg px-2.5 text-xs font-bold text-[#08211A]"
                          >
                            <option value="NEW">NEW</option>
                            <option value="REVIEWED">REVIEWED</option>
                            <option value="REPLIED">REPLIED</option>
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10.5px] font-bold text-[#203830] mb-1">
                            Admin Note / Action Taken
                          </label>
                          <input
                            type="text"
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            placeholder="Record follow-up notes or reply reference..."
                            className="w-full h-[36px] glass-input rounded-lg px-3 text-xs text-[#08211A]"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1.5 rounded-lg border border-[#D4E2DA] bg-[#F5F9F6] text-xs font-bold text-[#4C685E]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingId === item.contact_id}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#063B2C] text-white text-xs font-bold hover:brightness-110 disabled:opacity-60"
                        >
                          <Save className="w-3.5 h-3.5 text-[#E5C158]" />
                          {savingId === item.contact_id ? 'Saving...' : 'Save Update'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.contact_id);
                          setEditStatus(item.status === 'NEW' ? 'REVIEWED' : item.status);
                          setEditNotes(item.admin_notes ?? '');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#CFE2D7] text-xs font-bold text-[#0B6B4F] hover:bg-[#EDF6F1]"
                      >
                        Update Status / Note
                      </button>

                      {confirmDeleteId === item.contact_id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-rose-700">Delete?</span>
                          <button
                            type="button"
                            disabled={deletingId === item.contact_id}
                            onClick={() => handleDelete(item.contact_id)}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 disabled:opacity-60"
                          >
                            {deletingId === item.contact_id ? 'Removing...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 rounded-lg bg-white border border-[#D4E2DA] text-[11px] font-bold text-[#4C685E]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.contact_id)}
                          aria-label={`Delete contact ${item.reference_no}`}
                          className="p-1.5 rounded-lg text-[#8AA298] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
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
    </motion.div>
  );
}
