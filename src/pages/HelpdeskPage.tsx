import React, { useState } from 'react';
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
} from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError, getStoredUser } from '../lib/api.ts';
import { pageVariants, staggerContainer } from '../lib/motion.ts';
import { paginateList, type SupportTicketListResponse, type SupportTicketModel } from '../common/models.ts';
import { SkeletonDashboard } from '../common/components/Skeleton.tsx';
import { FilterChips, KpiCard, PageHeader } from '../common/components/UiPrimitives.tsx';
import { Pagination } from '../common/components/Pagination.tsx';

export function HelpdeskPage() {
  const user = getStoredUser();
  const isApplicant = user?.role === 'APPLICANT';
  const isStaff = user && user.role !== 'APPLICANT';
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'>('ALL');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(5);

  // Applicant ticket creation state
  const [category, setCategory] = useState('DOCUMENTS');
  const [priority, setPriority] = useState<'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'>('NORMAL');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Staff reply state
  const [activeReplyId, setActiveReplyId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [nextStatus, setNextStatus] = useState<'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'>('RESOLVED');
  const [savingReply, setSavingReply] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['helpdesk-tickets', statusFilter, user?.user_id],
    queryFn: () =>
      apiFetch<SupportTicketListResponse>(
        `/api/v1/helpdesk/tickets?status=${encodeURIComponent(statusFilter)}`
      ),
  });

  if (isLoading || !data) {
    return <SkeletonDashboard />;
  }

  const paged = paginateList(data.tickets, page, pageSize);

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
      className="space-y-4"
    >
      <PageHeader
        title="Student Helpdesk & Support Desk"
        subtitle={
          isApplicant
            ? 'Raise admission queries, generate trackable support tickets, and view official resolutions'
            : 'Respond to student queries, resolve admission/payment issues, and track ticket SLAs'
        }
        badge={
          <span className="px-3 py-1 rounded-full glass-pill text-blue-700 text-xs font-bold">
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
            className="lg:col-span-5 glass-panel rounded-2xl p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white flex items-center justify-center shadow-sm">
                <MessageSquarePlus className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">Raise New Support Ticket</h2>
                <p className="text-[11px] text-slate-500">Generates an instant trackable ticket ID</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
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
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT')
                  }
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
                >
                  <option value="LOW">LOW</option>
                  <option value="NORMAL">NORMAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="URGENT">URGENT</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Issue verifying OBC category certificate PDF"
                required
                className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Detailed Query Description
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include your Application No or payment order ID if applicable..."
                required
                className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl glass-btn-primary text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <TicketCheck className="w-4 h-4" />
              {submitting ? 'Generating Ticket...' : 'Submit Query & Generate Ticket'}
            </button>
          </form>
        )}

        <div className={`${isApplicant ? 'lg:col-span-7' : 'lg:col-span-12'} glass-panel rounded-2xl overflow-hidden flex flex-col`}>
          <div className="p-4 sm:p-5 border-b border-blue-100/70 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                {isApplicant ? 'My Support Tickets' : 'All Student Support Tickets'}
              </h2>
              <p className="text-[11px] text-slate-500">
                Track ticket status progression and staff responses in real time
              </p>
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
              <div className="py-10 text-center text-xs text-slate-500">
                No support tickets match the selected status filter.
              </div>
            ) : (
              paged.items.map((t) => {
                const statusCls =
                  t.status === 'RESOLVED' || t.status === 'CLOSED'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : t.status === 'IN_PROGRESS'
                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200';
                const priCls =
                  t.priority === 'URGENT' || t.priority === 'HIGH'
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200';

                return (
                  <div
                    key={t.ticket_id}
                    className="rounded-xl p-4 bg-white/75 border border-white/95 shadow-sm space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-extrabold text-blue-700">
                          {t.ticket_no}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusCls}`}>
                          {t.status}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${priCls}`}>
                          {t.priority}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold glass-pill text-slate-700">
                          {t.category}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {new Date(t.created_at).toLocaleString()}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">{t.subject}</h3>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{t.description}</p>
                      {isStaff && (
                        <div className="text-[11px] text-slate-500 mt-1">
                          Student: <strong>{t.student_name}</strong> ({t.student_email})
                        </div>
                      )}
                    </div>

                    {t.admin_reply && (
                      <div className="p-3 rounded-xl bg-emerald-50/75 border border-emerald-200/80 space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                          Official Resolution Reply {t.resolved_by_email ? `• ${t.resolved_by_email}` : ''}
                        </div>
                        <p className="text-xs text-emerald-900">{t.admin_reply}</p>
                      </div>
                    )}

                    {isStaff && (
                      <div>
                        {activeReplyId === t.ticket_id ? (
                          <form
                            onSubmit={(e) => handleStaffReply(e, t.ticket_id)}
                            className="p-3 rounded-xl bg-blue-50/50 border border-blue-100 space-y-2.5"
                          >
                            <textarea
                              rows={2}
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              placeholder="Enter official resolution or guidance for student..."
                              className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <select
                                value={nextStatus}
                                onChange={(e) =>
                                  setNextStatus(
                                    e.target.value as 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'
                                  )
                                }
                                className="glass-input rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-800"
                              >
                                <option value="IN_PROGRESS">Mark IN_PROGRESS</option>
                                <option value="RESOLVED">Mark RESOLVED</option>
                                <option value="CLOSED">Mark CLOSED</option>
                              </select>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setActiveReplyId(null)}
                                  className="px-3 py-1.5 rounded-lg glass-pill text-xs font-bold text-slate-600"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  disabled={savingReply}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg glass-btn-primary text-xs font-bold disabled:opacity-60"
                                >
                                  <Send className="w-3 h-3" />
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
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg glass-pill text-xs font-bold text-blue-700 hover:bg-white"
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
