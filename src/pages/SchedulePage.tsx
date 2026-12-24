import React, { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  CalendarClock,
  CalendarCheck2,
  BellRing,
  Megaphone,
  Pin,
  Trash2,
  Send,
  MailCheck,
  Clock,
  Edit3,
  Plus,
  Award,
  CreditCard,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError, getStoredUser } from '../lib/api.ts';
import { pageVariants, staggerContainer, staggerItem } from '../lib/motion.ts';
import { paginateList, type ScheduleOverviewResponse } from '../common/models.ts';
import { SkeletonDashboard } from '../common/components/Skeleton.tsx';
import { KpiCard, PageHeader } from '../common/components/UiPrimitives.tsx';
import { Pagination } from '../common/components/Pagination.tsx';

function daysLabel(days: number): string {
  if (days < 0) return `${Math.abs(days)}d ago`;
  if (days === 0) return 'Today';
  return `${days}d left`;
}

export function SchedulePage() {
  const user = getStoredUser();
  const isStaffManager = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMISSION_OFFICER';
  const isApplicant = user?.role === 'APPLICANT';
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admission-schedule', user?.user_id ?? 'public'],
    queryFn: () => apiFetch<ScheduleOverviewResponse>('/api/v1/schedule'),
  });

  // Schedule year & date editor state (Super Admin / Admission Officer)
  const [editingDates, setEditingDates] = useState(false);
  const [yearLabel, setYearLabel] = useState('');
  const [openDate, setOpenDate] = useState('');
  const [closeDate, setCloseDate] = useState('');
  const [meritDate, setMeritDate] = useState('');
  const [feeDate, setFeeDate] = useState('');
  const [savingDates, setSavingDates] = useState(false);

  // Announcement composer state (Super Admin / Admission Officer)
  const [showComposer, setShowComposer] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annPriority, setAnnPriority] = useState<'HIGH' | 'IMPORTANT' | 'INFO'>('IMPORTANT');
  const [annDeadline, setAnnDeadline] = useState('');
  const [annPinned, setAnnPinned] = useState(false);
  const [publishingAnn, setPublishingAnn] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Pagination for announcements
  const [annPage, setAnnPage] = useState(0);
  const [annPageSize, setAnnPageSize] = useState(4);

  // Deadline reminder dispatch state
  const [sendingMyReminder, setSendingMyReminder] = useState(false);
  const [broadcasting, setBroadcasting] = useState(false);
  const [broadcastSubject, setBroadcastSubject] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');

  useEffect(() => {
    if (data?.cycle) {
      setYearLabel(data.cycle.year_label);
      setOpenDate(data.cycle.open_date);
      setCloseDate(data.cycle.close_date);
      setMeritDate(data.cycle.merit_publish_date);
      setFeeDate(data.cycle.fee_cutoff_date);
    }
  }, [data?.cycle]);

  if (isLoading) {
    return <SkeletonDashboard />;
  }

  if (isError || !data) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Admission Schedule & Important Announcements"
          subtitle="Track application opening/closing dates, merit publication milestones, and official notices."
        />
        <div className="glass-panel rounded-2xl p-8 text-center space-y-3">
          <div className="w-11 h-11 mx-auto rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
            <CalendarClock className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-slate-900">Unable to load schedule right now</p>
          <p className="text-xs text-slate-500">
            Please ensure the backend server is reachable and try refreshing.
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold"
          >
            Retry Loading
          </button>
        </div>
      </div>
    );
  }

  const { cycle, milestones, announcements, reminders } = data;
  const pagedAnnouncements = paginateList(announcements, annPage, annPageSize);

  const windowBadgeCls =
    cycle.window_status === 'OPEN'
      ? 'bg-emerald-50/90 text-emerald-700 border-emerald-200'
      : cycle.window_status === 'UPCOMING'
      ? 'bg-teal-50/90 text-teal-700 border-teal-200'
      : 'bg-rose-50/90 text-rose-700 border-rose-200';

  const handleSaveDates = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanYear = yearLabel.trim();
    if (cleanYear.length < 2 || cleanYear.length > 40) {
      toast.error('Admission year must be between 2 and 40 characters (e.g., AY 2027-28).');
      return;
    }
    if (!openDate || !closeDate || !meritDate || !feeDate) {
      toast.error('All four schedule dates are required.');
      return;
    }
    if (closeDate <= openDate) {
      toast.error('Closing date must be after opening date.');
      return;
    }
    if (meritDate < openDate) {
      toast.error('Merit publish date cannot be earlier than opening date.');
      return;
    }
    if (feeDate < openDate) {
      toast.error('Fee cutoff date cannot be earlier than opening date.');
      return;
    }
    setSavingDates(true);
    try {
      await apiFetch('/api/v1/admin/schedule/dates', {
        method: 'PUT',
        body: JSON.stringify({
          year_label: cleanYear,
          open_date: openDate,
          close_date: closeDate,
          merit_publish_date: meritDate,
          fee_cutoff_date: feeDate,
        }),
      });
      toast.success(`Admission year (${cleanYear}) and schedule dates updated.`);
      setEditingDates(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admission-schedule'] }),
        queryClient.invalidateQueries({ queryKey: ['public-programs'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-cycles'] }),
        queryClient.invalidateQueries({ queryKey: ['applicant-dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['officer-analytics'] }),
      ]);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update schedule dates.');
    } finally {
      setSavingDates(false);
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMessage.trim()) {
      toast.error('Enter both announcement title and message.');
      return;
    }
    setPublishingAnn(true);
    try {
      await apiFetch('/api/v1/admin/announcements', {
        method: 'POST',
        body: JSON.stringify({
          title: annTitle.trim(),
          message: annMessage.trim(),
          priority: annPriority,
          pinned: annPinned,
          deadline_date: annDeadline || null,
        }),
      });
      toast.success('Admission announcement published.');
      setAnnTitle('');
      setAnnMessage('');
      setAnnDeadline('');
      setAnnPinned(false);
      setShowComposer(false);
      setAnnPage(0);
      await queryClient.invalidateQueries({ queryKey: ['admission-schedule'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to publish announcement.');
    } finally {
      setPublishingAnn(false);
    }
  };

  const handleDeleteAnnouncement = async (id: number) => {
    setDeletingId(id);
    try {
      await apiFetch(`/api/v1/admin/announcements/${id}`, { method: 'DELETE' });
      toast.info('Announcement removed.');
      await queryClient.invalidateQueries({ queryKey: ['admission-schedule'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not delete announcement.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSendMyReminder = async () => {
    setSendingMyReminder(true);
    try {
      const res = await apiFetch<{ email: string }>('/api/v1/schedule/reminders/send-me', {
        method: 'POST',
      });
      toast.success(`Deadline reminder email dispatched to ${res.email}.`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not send email reminder.');
    } finally {
      setSendingMyReminder(false);
    }
  };

  const handleBroadcastReminders = async (e: React.FormEvent) => {
    e.preventDefault();
    setBroadcasting(true);
    try {
      const res = await apiFetch<{ recipients_notified: number }>(
        '/api/v1/admin/schedule/reminders/broadcast',
        {
          method: 'POST',
          body: JSON.stringify({
            subject: broadcastSubject.trim() || undefined,
            message: broadcastMessage.trim() || undefined,
          }),
        }
      );
      toast.success(`Sent deadline reminder email to ${res.recipients_notified} active applicant(s).`);
      setBroadcastSubject('');
      setBroadcastMessage('');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to broadcast reminders.');
    } finally {
      setBroadcasting(false);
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
        title="Admission Schedule Management"
        subtitle={`${cycle.year_label} • Application opening & closing dates, official announcements, and automated deadline reminders`}
        badge={
          <span className={`px-3 py-1 rounded-full text-xs font-bold border ${windowBadgeCls}`}>
            {cycle.window_status} WINDOW • {cycle.year_label}
          </span>
        }
        actions={
          <>
            {isApplicant && (
              <button
                type="button"
                disabled={sendingMyReminder}
                onClick={handleSendMyReminder}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold disabled:opacity-60"
              >
                <MailCheck className="w-3.5 h-3.5" />
                {sendingMyReminder ? 'Sending Reminder...' : 'Email Me Deadline Reminder'}
              </button>
            )}
            {isStaffManager && (
              <button
                type="button"
                onClick={() => setEditingDates((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-pill text-xs font-bold text-slate-800 hover:bg-white/95"
              >
                <Edit3 className="w-3.5 h-3.5 text-teal-600" />
                {editingDates ? 'Close Year & Date Editor' : 'Set Year & Admission Dates'}
              </button>
            )}
            {!user && (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold"
              >
                Applicant Sign In →
              </Link>
            )}
          </>
        }
      />

      {/* Cycle Key Dates KPI Strip */}
      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
      >
        <KpiCard
          label="Application Opening"
          value={cycle.open_date}
          sub={
            cycle.days_to_open > 0
              ? `Opens in ${cycle.days_to_open} day(s)`
              : 'Intake window opened'
          }
          icon={CalendarCheck2}
          accent="blue"
        />
        <KpiCard
          label="Application Closing"
          value={cycle.close_date}
          sub={
            cycle.days_to_close >= 0
              ? `${cycle.days_to_close} day(s) remaining`
              : 'Submission window closed'
          }
          icon={CalendarClock}
          accent="violet"
        />
        <KpiCard
          label="Merit List Publication"
          value={cycle.merit_publish_date}
          sub="40% Class XII + 60% Entrance"
          icon={Award}
          accent="teal"
        />
        <KpiCard
          label="Fee Settlement Cutoff"
          value={cycle.fee_cutoff_date}
          sub="72-hr seat offer lock SLA"
          icon={CreditCard}
          accent="amber"
        />
      </motion.div>

      {/* Staff Schedule Date Editor */}
      {isStaffManager && editingDates && (
        <motion.form
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleSaveDates}
          className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3 border border-teal-200/80"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Set Admission Year &amp; Schedule Dates
              </h2>
              <p className="text-[11px] text-slate-500">
                Only Super Admin and Admission Officers can modify these values. Students see them as read-only across all portals.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Admission Year Label
              </label>
              <input
                type="text"
                value={yearLabel}
                onChange={(e) => setYearLabel(e.target.value)}
                maxLength={40}
                placeholder="e.g., AY 2027-28"
                required
                className="w-full glass-input rounded-xl px-3 py-2 text-xs font-semibold text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Application Opening Date
              </label>
              <input
                type="date"
                value={openDate}
                onChange={(e) => setOpenDate(e.target.value)}
                required
                className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Merit List Publish Date
              </label>
              <input
                type="date"
                value={meritDate}
                onChange={(e) => setMeritDate(e.target.value)}
                required
                className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Fee Settlement Cutoff
              </label>
              <input
                type="date"
                value={feeDate}
                onChange={(e) => setFeeDate(e.target.value)}
                required
                className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Application Closing Date
              </label>
              <input
                type="date"
                value={closeDate}
                onChange={(e) => setCloseDate(e.target.value)}
                required
                className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingDates(false)}
              className="px-4 py-2 rounded-xl glass-pill text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingDates}
              className="px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold disabled:opacity-60"
            >
              {savingDates ? 'Saving Schedule...' : 'Save Schedule Dates'}
            </button>
          </div>
        </motion.form>
      )}

      {/* 4-Step Chronological Timeline Cards */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Admission Calendar Milestones
            </h2>
            <p className="text-[11px] text-slate-500">
              Live countdown tracker synchronized with {cycle.year_label}
            </p>
          </div>
          <span className="text-[11px] font-bold text-teal-700 glass-pill px-3 py-1 rounded-full">
            {isStaffManager ? '4 Statutory Phases' : 'Read-only • Set by Admin'}
          </span>
        </div>
        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          {milestones.map((m, idx) => {
            const statusCls =
              m.status === 'DUE_SOON' || m.status === 'TODAY'
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : m.status === 'PASSED'
                ? 'bg-slate-100 text-slate-600 border-slate-200'
                : 'bg-teal-50 text-teal-700 border-teal-200';
            return (
              <motion.div
                key={m.key}
                variants={staggerItem}
                className="interactive-tile p-4 flex flex-col justify-between gap-2"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold text-teal-600 uppercase tracking-wider">
                      Phase {idx + 1}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusCls}`}>
                      {daysLabel(m.days_remaining)}
                    </span>
                  </div>
                  <div className="text-xs font-extrabold text-slate-900">{m.title}</div>
                  <div className="text-[11px] font-mono font-bold text-teal-700">{m.date}</div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{m.description}</p>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      </div>

      {/* Main Split: Important Announcements + Deadline Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Important Admission Announcements */}
        <div className="lg:col-span-7 glass-panel rounded-2xl overflow-hidden flex flex-col">
          <div className="p-4 sm:p-5 border-b border-teal-100/70 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-400 to-teal-600 text-white flex items-center justify-center shadow-sm">
                <Megaphone className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Important Admission Announcements
                </h2>
                <p className="text-[11px] text-slate-500">
                  Official circulars, window notices &amp; verification advisories
                </p>
              </div>
            </div>
            {isStaffManager && (
              <button
                type="button"
                onClick={() => setShowComposer((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-btn-primary text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                {showComposer ? 'Close Form' : 'Publish Notice'}
              </button>
            )}
          </div>

          {isStaffManager && showComposer && (
            <form
              onSubmit={handlePublishAnnouncement}
              className="p-4 sm:p-5 border-b border-teal-100/70 bg-teal-50/40 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Announcement Title
                  </label>
                  <input
                    type="text"
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="e.g., Round 1 Verification & Document Upload Extension"
                    required
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Priority</label>
                  <select
                    value={annPriority}
                    onChange={(e) =>
                      setAnnPriority(e.target.value as 'HIGH' | 'IMPORTANT' | 'INFO')
                    }
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="HIGH">HIGH</option>
                    <option value="IMPORTANT">IMPORTANT</option>
                    <option value="INFO">INFO</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Message</label>
                <textarea
                  rows={2}
                  value={annMessage}
                  onChange={(e) => setAnnMessage(e.target.value)}
                  placeholder="Enter clear applicant instructions and dates..."
                  required
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      Optional Deadline Date
                    </label>
                    <input
                      type="date"
                      value={annDeadline}
                      onChange={(e) => setAnnDeadline(e.target.value)}
                      className="glass-input rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 pt-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={annPinned}
                      onChange={(e) => setAnnPinned(e.target.checked)}
                      className="rounded border-teal-300"
                    />
                    Pin to top
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={publishingAnn}
                  className="px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold disabled:opacity-60"
                >
                  {publishingAnn ? 'Publishing...' : 'Publish Announcement'}
                </button>
              </div>
            </form>
          )}

          <div className="p-4 sm:p-5 space-y-3 flex-1">
            {pagedAnnouncements.items.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500">
                No active announcements posted for {cycle.year_label}.
              </div>
            ) : (
              pagedAnnouncements.items.map((a) => {
                const priCls =
                  a.priority === 'HIGH'
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : a.priority === 'IMPORTANT'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-teal-50 text-teal-700 border-teal-200';
                return (
                  <div
                    key={a.announcement_id}
                    className="interactive-tile p-4 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {a.pinned && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-teal-800 border border-slate-300">
                            <Pin className="w-2.5 h-2.5" /> PINNED
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${priCls}`}>
                          {a.priority}
                        </span>
                        {a.deadline_date && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200">
                            <Clock className="w-2.5 h-2.5" /> Due {a.deadline_date}
                          </span>
                        )}
                      </div>
                      {isStaffManager && (
                        <button
                          type="button"
                          disabled={deletingId === a.announcement_id}
                          onClick={() => handleDeleteAnnouncement(a.announcement_id)}
                          title="Delete announcement"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">{a.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{a.message}</p>
                    <div className="text-[10px] text-slate-400 flex flex-wrap items-center justify-between pt-1">
                      <span>Posted by {a.created_by_email}</span>
                      <span>{new Date(a.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <Pagination
            pageIndex={pagedAnnouncements.pageIndex}
            pageSize={pagedAnnouncements.pageSize}
            totalItems={pagedAnnouncements.totalItems}
            onPageChange={setAnnPage}
            onPageSizeChange={(size) => {
              setAnnPageSize(size);
              setAnnPage(0);
            }}
            pageSizeOptions={[4, 8, 12]}
          />
        </div>

        {/* Deadline Reminders & Dispatch */}
        <div className="lg:col-span-5 space-y-4">
          <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm">
                  <BellRing className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">Deadline Reminders</h2>
                  <p className="text-[11px] text-slate-500">
                    Active schedule &amp; personal action alerts
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full glass-pill text-slate-700">
                {reminders.length} Alerts
              </span>
            </div>

            <div className="space-y-2.5">
              {reminders.map((r) => {
                const urgCls =
                  r.urgency === 'CRITICAL'
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : r.urgency === 'SOON'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : r.urgency === 'COMPLETED'
                    ? 'bg-slate-100 text-slate-600 border-slate-200'
                    : 'bg-teal-50 text-teal-700 border-teal-200';
                return (
                  <div
                    key={r.reminder_key}
                    className="interactive-tile p-3.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${urgCls}`}>
                        {r.urgency} • {daysLabel(r.days_remaining)}
                      </span>
                      <span className="text-[10px] font-mono font-bold text-slate-500">
                        {r.due_date}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900">{r.title}</div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{r.message}</p>
                    <div className="text-[10px] font-semibold text-teal-600">{r.channel}</div>
                  </div>
                );
              })}
            </div>

            {isApplicant && (
              <button
                type="button"
                disabled={sendingMyReminder}
                onClick={handleSendMyReminder}
                className="w-full py-2.5 rounded-xl glass-btn-primary text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <MailCheck className="w-3.5 h-3.5" />
                {sendingMyReminder
                  ? 'Sending Email Reminder...'
                  : 'Send Deadline Reminder to My Email'}
              </button>
            )}
          </div>

          {isStaffManager && (
            <form
              onSubmit={handleBroadcastReminders}
              className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white flex items-center justify-center shadow-sm">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Broadcast Deadline Reminder Blast
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Send automated email deadline alerts to all active applicants
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Optional Custom Subject
                </label>
                <input
                  type="text"
                  value={broadcastSubject}
                  onChange={(e) => setBroadcastSubject(e.target.value)}
                  placeholder={`Default: Important Admission Deadline Reminder - ${cycle.year_label}`}
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Optional Custom Message
                </label>
                <textarea
                  rows={2}
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  placeholder="Leave blank to send automatic closing, merit list & fee cutoff summary..."
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={broadcasting}
                className="w-full py-2.5 rounded-xl glass-btn-primary text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {broadcasting ? 'Dispatching Emails...' : 'Send Deadline Reminders to All Applicants'}
              </button>
            </form>
          )}
        </div>
      </div>
    </motion.div>
  );
}
