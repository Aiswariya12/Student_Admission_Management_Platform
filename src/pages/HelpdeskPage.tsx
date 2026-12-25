import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  LifeBuoy,
  MessageSquarePlus,
  CheckCircle2,
  Clock,
  AlertCircle,
  Send,
  TicketCheck,
  Search,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError, getStoredUser } from '../lib/api.ts';
import { pageVariants, staggerContainer } from '../lib/motion.ts';
import { paginateList, type SupportTicketListResponse, type SupportTicketModel } from '../common/models.ts';
import { SkeletonDashboard } from '../common/components/Skeleton.tsx';
import { ErrorRetryCard, FilterChips, KpiCard, PageHeader } from '../common/components/UiPrimitives.tsx';
import { Pagination } from '../common/components/Pagination.tsx';

const QUICK_REPLIES = [
  'Please re-upload a clearer PDF copy under 2 MB and let us know.',
  'Payment verified on our end. Download your automatic receipt from Payment History.',
  'Your request has been escalated to the Admissions Office for review.',
];

export function HelpdeskPage() {
  const user = getStoredUser();
  const isApplicant = user?.role === 'APPLICANT';
  const isStaff = user && user.role !== 'APPLICANT';
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(5);

  const [category, setCategory] = useState('DOCUMENTS');
  const [priority, setPriority] = useState<'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'>('NORMAL');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [activeReplyId, setActiveReplyId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [nextStatus, setNextStatus] = useState<'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'>('RESOLVED');
  const [savingReply, setSavingReply] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['helpdesk-tickets', statusFilter, user?.user_id],
    queryFn: () =>
      apiFetch<SupportTicketListResponse>(
        `/api/v1/helpdesk/tickets?status=${encodeURIComponent(statusFilter)}`
      ),
  });

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data?.tickets ?? [];
    if (!q) return list;
    return list.filter((t) =>
      [t.ticket_no, t.subject, t.description, t.category, t.student_name, t.student_email]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [data?.tickets, search]);

  if (isLoading) {
    return <SkeletonDashboard />;
  }

  if (isError || !data) {
    return (
      <div className="space-y-4 max-w-[1400px] mx-auto">
        <PageHeader
          breadcrumb="/ helpdesk"
          title="Student Helpdesk & Support Desk"
          subtitle="Raise admission queries, generate trackable support tickets, and track resolutions"
        />
        <ErrorRetryCard onRetry={() => refetch()} />
      </div>
    );
  }

  const paged = paginateList(filteredTickets, page, pageSize);

  const handleRaiseTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 4 || description.trim().length < 8) {
      toast.error('Please enter a subject (min 4 chars) and query details (min 8 chars).');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ ticket: SupportTicketModel }>('/api/v1/helpdesk/tickets', {
        method: 'POST',
        body: JSON.stringify({
          category,
          priority,
          subject: subject.trim(),
          description: description.trim(),
        }),
      });
      toast.success(`Support ticket ${res.ticket.ticket_no} created.`);
      setSubject('');
      setDescription('');
      setPage(0);
      await queryClient.invalidateQueries({ queryKey: ['helpdesk-tickets'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to create support ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStaffReply = async (e: React.FormEvent, ticketId: number) => {
    e.preventDefault();
    if ((nextStatus === 'RESOLVED' || nextStatus === 'CLOSED') && !replyText.trim()) {
      toast.error('Enter a resolution reply before resolving the ticket.');
      return;
    }
    setSavingReply(true);
    try {
      await apiFetch(`/api/v1/helpdesk/tickets/${ticketId}/reply`, {
        method: 'PATCH',
        body: JSON.stringify({
          admin_reply: replyText.trim(),
          status: nextStatus,
        }),
      });
      toast.success('Support ticket updated & applicant notified.');
      setActiveReplyId(null);
      setReplyText('');
      await queryClient.invalidateQueries({ queryKey: ['helpdesk-tickets'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update ticket.');
    } finally {
      setSavingReply(false);
    }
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
        breadcrumb="/ helpdesk"
        title="Student Helpdesk & Support Desk"
        subtitle={
          isApplicant
            ? 'Raise admission queries, generate trackable support tickets, and view official resolutions'
            : 'Respond to student queries, resolve admission/payment issues, and track ticket SLAs'
        }
        badge={
          <span className="px-3 py-1 rounded-full bg-[#FAF0CE] border border-[#E6CE82] text-[#7A5B10] text-xs font-bold">
            {data.summary.open} Open • {data.summary.resolved} Resolved
          </span>
        }
      />

      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
      >
        <KpiCard label="Total Tickets" value={data.summary.total} icon={LifeBuoy} accent="blue" />
        <KpiCard label="Open Queries" value={data.summary.open} icon={AlertCircle} accent="amber" />
        <KpiCard label="In Progress" value={data.summary.in_progress} icon={Clock} accent="violet" />
        <KpiCard label="Resolved / Closed" value={data.summary.resolved} icon={CheckCircle2} accent="emerald" />
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {isApplicant && (
          <form
            onSubmit={handleRaiseTicket}
            className="lg:col-span-5 rounded-2xl bg-white border border-[#DFEAE4] p-4 sm:p-5 shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] space-y-3"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#063B2C] text-[#E5C158] flex items-center justify-center shrink-0">
                <MessageSquarePlus className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[#08211A]">Raise New Support Ticket</h2>
                <p className="text-[11px] text-[#647E74]">Generates an instant trackable ticket ID</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#203830] mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-[38px] glass-input rounded-xl px-3 text-xs text-[#08211A]"
                >
                  <option value="DOCUMENTS">Documents &amp; Scrutiny</option>
                  <option value="ELIGIBILITY">Eligibility &amp; Cutoff</option>
                  <option value="PAYMENT">Fee &amp; Receipts</option>
                  <option value="MERIT_ALLOTMENT">Merit &amp; Seat Allotment</option>
                  <option value="TECHNICAL">Portal / Technical</option>
                  <option value="GENERAL">General Inquiry</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#203830] mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT')
                  }
                  className="w-full h-[38px] glass-input rounded-xl px-3 text-xs text-[#08211A]"
                >
                  <option value="LOW">LOW</option>
                  <option value="NORMAL">NORMAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="URGENT">URGENT</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#203830] mb-1">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Issue verifying OBC category certificate PDF"
                required
                className="w-full h-[38px] glass-input rounded-xl px-3 text-xs text-[#08211A]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#203830] mb-1">
                Detailed Query Description
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include your Application No or payment order ID if applicable..."
                required
                className="w-full glass-input rounded-xl px-3 py-2 text-xs text-[#08211A]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-gradient-to-b from-[#F2D678] via-[#E4BC49] to-[#D1A026] hover:brightness-105 text-[#06211A] border border-[#C39522]/60 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 shadow-sm transition-all"
            >
              <TicketCheck className="w-4 h-4" />
              {submitting ? 'Generating Ticket...' : 'Submit Query & Generate Ticket'}
            </button>
          </form>
        )}

        <div className={`${isApplicant ? 'lg:col-span-7' : 'lg:col-span-12'} rounded-2xl bg-white border border-[#DFEAE4] shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] overflow-hidden flex flex-col`}>
          <div className="p-4 sm:p-5 border-b border-[#E7EFEA] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-[#08211A]">
                  {isApplicant ? 'My Support Tickets' : 'All Student Support Tickets'}
                </h2>
                <p className="text-[11px] text-[#647E74]">
                  Track ticket status progression and staff responses in real time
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
                  placeholder="Search ticket or subject..."
                  className="w-full h-[34px] pl-8 pr-3 rounded-xl bg-[#F5F9F6] border border-[#DCE7E1] text-xs text-[#08211A] focus:outline-none focus:border-[#0B6B4F]"
                />
              </div>
            </div>
            <FilterChips
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(0);
              }}
              options={[
                { value: 'ALL', label: 'All' },
                { value: 'OPEN', label: 'Open' },
                { value: 'IN_PROGRESS', label: 'In Progress' },
                { value: 'RESOLVED', label: 'Resolved' },
              ]}
            />
          </div>

          <div className="p-4 sm:p-5 space-y-3">
            {paged.items.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#647E74]">
                No support tickets match the selected filter or search.
              </div>
            ) : (
              paged.items.map((t) => {
                const statusCls =
                  t.status === 'RESOLVED' || t.status === 'CLOSED'
                    ? 'bg-[#E5F4EC] text-[#0B6B4F] border-[#BBE2D0]'
                    : t.status === 'IN_PROGRESS'
                    ? 'bg-[#E5F2EE] text-[#0C5A46] border-[#C3DFD6]'
                    : 'bg-[#FAF0CE] text-[#7A5B10] border-[#E7CE82]';
                const priCls =
                  t.priority === 'URGENT' || t.priority === 'HIGH'
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-[#F1F5F3] text-[#4C685E] border-[#DCE6E0]';

                return (
                  <div
                    key={t.ticket_id}
                    className="rounded-xl bg-[#F6FAF7] border border-[#E2ECE6] hover:border-[#0B6B4F]/30 p-4 space-y-2.5 transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-extrabold text-[#0B6B4F]">
                          {t.ticket_no}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusCls}`}>
                          {t.status}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${priCls}`}>
                          {t.priority}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white border border-[#DCE7E1] text-[#3B5E50]">
                          {t.category}
                        </span>
                      </div>
                      <span className="text-[10px] text-[#7D968C]">
                        {new Date(t.created_at).toLocaleString()}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-xs sm:text-sm font-extrabold text-[#08211A]">{t.subject}</h3>
                      <p className="text-xs text-[#4E6A5F] mt-1 leading-relaxed">{t.description}</p>
                      {isStaff && (
                        <div className="text-[11px] text-[#647E74] mt-1">
                          Student: <strong className="text-[#08211A]">{t.student_name}</strong> ({t.student_email})
                        </div>
                      )}
                    </div>

                    {t.admin_reply && (
                      <div className="p-3 rounded-xl bg-[#EDF8F2] border border-[#BFE5D1] space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#0B6B4F]">
                          Official Resolution Reply {t.resolved_by_email ? `• ${t.resolved_by_email}` : ''}
                        </div>
                        <p className="text-xs text-[#164234]">{t.admin_reply}</p>
                      </div>
                    )}

                    {isStaff && (
                      <div>
                        {activeReplyId === t.ticket_id ? (
                          <form
                            onSubmit={(e) => handleStaffReply(e, t.ticket_id)}
                            className="p-3 rounded-xl bg-white border border-[#CFE2D7] space-y-2.5"
                          >
                            <div className="flex flex-wrap gap-1.5">
                              {QUICK_REPLIES.map((tpl) => (
                                <button
                                  key={tpl}
                                  type="button"
                                  onClick={() => setReplyText(tpl)}
                                  className="px-2 py-1 rounded-full bg-[#F1F6F3] hover:bg-[#E2EFE8] border border-[#D4E3DB] text-[10px] font-semibold text-[#2A4A3E]"
                                >
                                  + {tpl.slice(0, 28)}…
                                </button>
                              ))}
                            </div>
                            <textarea
                              rows={2}
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              placeholder="Enter official resolution or guidance for student..."
                              className="w-full glass-input rounded-xl px-3 py-2 text-xs text-[#08211A]"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <select
                                value={nextStatus}
                                onChange={(e) =>
                                  setNextStatus(
                                    e.target.value as 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'
                                  )
                                }
                                className="glass-input rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#08211A]"
                              >
                                <option value="IN_PROGRESS">Mark IN_PROGRESS</option>
                                <option value="RESOLVED">Mark RESOLVED</option>
                                <option value="CLOSED">Mark CLOSED</option>
                              </select>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setActiveReplyId(null)}
                                  className="px-3 py-1.5 rounded-lg border border-[#D4E2DA] bg-[#F5F9F6] text-xs font-bold text-[#4C685E]"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  disabled={savingReply}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#063B2C] text-white text-xs font-bold hover:brightness-110 disabled:opacity-60"
                                >
                                  <Send className="w-3 h-3 text-[#E5C158]" />
                                  {savingReply ? 'Saving...' : 'Send Reply'}
                                </button>
                              </div>
                            </div>
                          </form>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveReplyId(t.ticket_id);
                              setReplyText(t.admin_reply ?? '');
                              setNextStatus(t.status === 'RESOLVED' ? 'CLOSED' : 'RESOLVED');
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#CFE2D7] text-xs font-bold text-[#0B6B4F] hover:bg-[#EDF6F1]"
                          >
                            <Send className="w-3 h-3" /> Reply / Update Status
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
            pageSizeOptions={[5, 10, 20]}
          />
        </div>
      </div>
    </motion.div>
  );
}
