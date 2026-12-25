import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Bell,
  Calendar,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  Edit3,
  FileText,
  Info,
  MailCheck,
  Megaphone,
  Pin,
  Plus,
  Printer,
  Send,
  Trash2,
  Trophy,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError, getStoredUser } from '../lib/api.ts';
import { pageVariants, staggerContainer, staggerItem } from '../lib/motion.ts';
import {
  paginateList,
  type AnnouncementModel,
  type ScheduleMilestoneModel,
  type ScheduleOverviewResponse,
} from '../common/models.ts';
import { SkeletonDashboard } from '../common/components/Skeleton.tsx';
import { Pagination } from '../common/components/Pagination.tsx';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parseIsoDate(iso: string): Date {
  const parts = iso.slice(0, 10).split('-').map(Number);
  return new Date(parts[0] || 2027, (parts[1] || 1) - 1, parts[2] || 1);
}

function formatShortDate(iso: string): string {
  const d = parseIsoDate(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const day = String(d.getDate()).padStart(2, '0');
  return `${day} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

function formatWeekday(iso: string): string {
  const d = parseIsoDate(iso);
  return Number.isNaN(d.getTime()) ? '' : WEEKDAYS[d.getDay()];
}

function formatWeekdayShort(iso: string): string {
  const d = parseIsoDate(iso);
  return Number.isNaN(d.getTime()) ? '' : WEEKDAYS_SHORT[d.getDay()];
}

function formatTimestampShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const day = String(d.getDate()).padStart(2, '0');
  return `${day} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

function daysLabel(days: number): string {
  if (days < 0) return `${Math.abs(days)}d ago`;
  if (days === 0) return 'Today';
  return `${days}d left`;
}

function computeCountdown(closeDateIso: string, nowMs: number) {
  const end = parseIsoDate(closeDateIso);
  end.setHours(23, 59, 59, 999);
  const diff = end.getTime() - nowMs;
  if (diff <= 0) {
    return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { expired: false, days, hours, minutes, seconds };
}

function computeWindowProgress(openIso: string, closeIso: string, nowMs: number): number {
  const start = parseIsoDate(openIso).getTime();
  const end = parseIsoDate(closeIso);
  end.setHours(23, 59, 59, 999);
  const span = end.getTime() - start;
  if (span <= 0) return 100;
  const pct = ((nowMs - start) / span) * 100;
  return Math.max(4, Math.min(100, Math.round(pct)));
}

function toIcsDate(iso: string): string {
  return iso.slice(0, 10).replace(/-/g, '');
}

function nextIcsDate(iso: string): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}

function downloadScheduleIcs(yearLabel: string, milestones: ScheduleMilestoneModel[]) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//EduAdmit//Admission Schedule//EN',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:EduAdmit ${yearLabel}`,
  ];
  for (const m of milestones) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${m.key}-${toIcsDate(m.date)}@eduadmit`,
      `DTSTART;VALUE=DATE:${toIcsDate(m.date)}`,
      `DTEND;VALUE=DATE:${nextIcsDate(m.date)}`,
      `SUMMARY:${m.title} (${yearLabel})`,
      `DESCRIPTION:${m.description.replace(/[,;\n]/g, ' ')}`,
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `eduadmit-schedule-${yearLabel.replace(/\s+/g, '-').toLowerCase()}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toast.success('Calendar file (.ics) downloaded.');
}

function getMilestoneTheme(key: string) {
  switch (key) {
    case 'APPLICATION_OPEN':
      return {
        shortTitle: 'Application Open',
        pillLabel: 'Open',
        icon: CalendarCheck2,
        tileBg: 'bg-[#E6F5EE] text-[#0B7A57] border-[#C6E8D8]',
        dateColor: 'text-[#0B7A57]',
        dot: 'bg-[#0B7A57]',
        chipCls: 'bg-[#E6F5EE] text-[#0B5E43] border-[#BBE2D0]',
      };
    case 'APPLICATION_CLOSE':
      return {
        shortTitle: 'Application Close',
        pillLabel: 'Close',
        icon: CalendarClock,
        tileBg: 'bg-[#FAF0CE] text-[#A47914] border-[#E7CE82]',
        dateColor: 'text-[#A47914]',
        dot: 'bg-[#C49622]',
        chipCls: 'bg-[#FAF0CE] text-[#7A5B10] border-[#E7CE82]',
      };
    case 'MERIT_LIST':
      return {
        shortTitle: 'Merit List Publish',
        pillLabel: 'Merit',
        icon: Trophy,
        tileBg: 'bg-[#F0EBFA] text-[#6D3FBF] border-[#DACCF5]',
        dateColor: 'text-[#6D3FBF]',
        dot: 'bg-[#6D3FBF]',
        chipCls: 'bg-[#F0EBFA] text-[#552FA0] border-[#DACCF5]',
      };
    case 'FEE_CUTOFF':
    default:
      return {
        shortTitle: 'Fee Payment Deadline',
        pillLabel: 'Fees',
        icon: CreditCard,
        tileBg: 'bg-[#E5F2EE] text-[#0C5A46] border-[#C3DFD6]',
        dateColor: 'text-[#0C5A46]',
        dot: 'bg-[#0C5A46]',
        chipCls: 'bg-[#E5F2EE] text-[#084434] border-[#C3DFD6]',
      };
  }
}

export function SchedulePage() {
  const user = getStoredUser();
  const isStaffManager = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMISSION_OFFICER';
  const isApplicant = user?.role === 'APPLICANT';
  const queryClient = useQueryClient();
  const remindersRef = useRef<HTMLDivElement | null>(null);
  const checkedStorageKey = `eduadmit_checked_reminders_${user?.user_id ?? 'public'}`;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admission-schedule', user?.user_id ?? 'public'],
    queryFn: () => apiFetch<ScheduleOverviewResponse>('/api/v1/schedule'),
  });

  // Live 1-second countdown clock
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // View toggle: Timeline vs Calendar View
  const [viewMode, setViewMode] = useState<'timeline' | 'calendar'>('timeline');
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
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

  // Pagination for announcements (shows 4 by default matching reference)
  const [annPage, setAnnPage] = useState(0);
  const [annPageSize, setAnnPageSize] = useState(4);

  // Personal reminder checklist state (UI preference persisted locally)
  const [checkedReminders, setCheckedReminders] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(checkedStorageKey);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const toggleCheckedReminder = (key: string) => {
    setCheckedReminders((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(checkedStorageKey, JSON.stringify(next));
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  // Deadline reminder dispatch state
  const [sendingMyReminder, setSendingMyReminder] = useState(false);
  const [showBroadcast, setShowBroadcast] = useState(false);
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
      const open = parseIsoDate(data.cycle.open_date);
      if (!Number.isNaN(open.getTime())) {
        setCalMonth({ year: open.getFullYear(), month: open.getMonth() });
      }
    }
  }, [data?.cycle]);

  const sortedMilestones = useMemo(() => {
    if (!data?.milestones) return [];
    return [...data.milestones].sort((a, b) => a.date.localeCompare(b.date));
  }, [data?.milestones]);

  const calendarEventsByDate = useMemo(() => {
    const map = new Map<string, Array<{ label: string; kind: string; chipCls: string }>>();
    for (const m of sortedMilestones) {
      const theme = getMilestoneTheme(m.key);
      const key = m.date.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push({ label: theme.shortTitle, kind: 'milestone', chipCls: theme.chipCls });
      map.set(key, list);
    }
    for (const a of data?.announcements ?? []) {
      if (a.deadline_date) {
        const key = a.deadline_date.slice(0, 10);
        const list = map.get(key) ?? [];
        list.push({
          label: a.title.length > 18 ? `${a.title.slice(0, 17)}…` : a.title,
          kind: 'notice',
          chipCls: 'bg-rose-50 text-rose-700 border-rose-200',
        });
        map.set(key, list);
      }
    }
    return map;
  }, [sortedMilestones, data?.announcements]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(calMonth.year, calMonth.month, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ day: null, iso: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [calMonth]);

  if (isLoading) {
    return <SkeletonDashboard />;
  }

  if (isError || !data) {
    return (
      <div className="space-y-4">
        <div>
          <div className="text-[11px] font-mono text-[#6B857B]">/ schedule</div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#08211A] tracking-tight">
            Admission Schedule &amp; Announcements
          </h1>
          <p className="text-xs text-[#647E74] mt-0.5">
            Track application opening/closing dates, merit publication milestones, and official notices.
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#DFEAE4] p-8 text-center space-y-3 shadow-[0_8px_24px_-18px_rgba(5,29,23,0.14)]">
          <div className="w-11 h-11 mx-auto rounded-2xl bg-[#FAF0CE] text-[#A47914] border border-[#E7CE82] flex items-center justify-center">
            <CalendarClock className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-[#08211A]">Unable to load schedule right now</p>
          <p className="text-xs text-[#647E74]">
            Please ensure the backend server is reachable and try refreshing.
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0B3D2E] to-[#11634A] text-white text-xs font-bold hover:brightness-110 transition-all"
          >
            Retry Loading
          </button>
        </div>
      </div>
    );
  }

  const { cycle, announcements, reminders } = data;
  const pagedAnnouncements = paginateList(announcements, annPage, annPageSize);
  const countdown = computeCountdown(cycle.close_date, nowMs);
  const windowProgress = computeWindowProgress(cycle.open_date, cycle.close_date, nowMs);

  const monthEvents = Array.from(calendarEventsByDate.entries())
    .filter(([iso]) => {
      const d = parseIsoDate(iso);
      return d.getFullYear() === calMonth.year && d.getMonth() === calMonth.month;
    })
    .sort(([a], [b]) => a.localeCompare(b));

  const focusCalendarDate = (iso: string) => {
    const d = parseIsoDate(iso);
    if (!Number.isNaN(d.getTime())) {
      setCalMonth({ year: d.getFullYear(), month: d.getMonth() });
    }
    setViewMode('calendar');
  };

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
      setShowBroadcast(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to broadcast reminders.');
    } finally {
      setBroadcasting(false);
    }
  };

  const nextActiveIdx = sortedMilestones.findIndex((m) => m.status !== 'PASSED');

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-4 max-w-[1440px] mx-auto"
    >
      {/* ==================== PAGE HEADER ==================== */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-mono text-[#6D867C]">/ schedule</div>
          <h1 className="text-xl sm:text-[1.65rem] font-extrabold text-[#08211A] tracking-tight leading-tight">
            Admission Schedule &amp; Announcements
          </h1>
          <p className="text-xs text-[#647E74] mt-0.5">
            Important dates for <span className="font-semibold text-[#2A4A3E]">{cycle.year_label}</span>. Keep track of every milestone — from application to enrolment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF0CE] border border-[#E6CE82] text-xs font-bold text-[#7A5B10]">
            <Calendar className="w-3.5 h-3.5 text-[#B4871D]" />
            {cycle.year_label}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#D8E5DD] text-xs font-semibold text-[#264238] shadow-[0_2px_8px_-6px_rgba(5,29,23,0.16)]">
            <CalendarRange className="w-3.5 h-3.5 text-[#0B6B4F]" />
            {formatShortDate(cycle.open_date)} to {formatShortDate(cycle.fee_cutoff_date)}
          </span>
          {isStaffManager && (
            <button
              type="button"
              onClick={() => setEditingDates((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#0B3D2E] to-[#11634A] hover:brightness-110 text-white text-xs font-bold shadow-sm transition-all"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#E5C158]" />
              {editingDates ? 'Close Editor' : 'Set Year & Dates'}
            </button>
          )}
          {isApplicant && (
            <button
              type="button"
              disabled={sendingMyReminder}
              onClick={handleSendMyReminder}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#0B3D2E] to-[#11634A] hover:brightness-110 disabled:opacity-60 text-white text-xs font-bold shadow-sm transition-all"
            >
              <MailCheck className="w-3.5 h-3.5 text-[#E5C158]" />
              {sendingMyReminder ? 'Sending...' : 'Email Me Reminder'}
            </button>
          )}
          {!user && (
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#0B3D2E] to-[#11634A] hover:brightness-110 text-white text-xs font-bold shadow-sm transition-all"
            >
              Sign In <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      {/* ==================== TOP 4 KPI CARDS (MATCHING REFERENCE) ==================== */}
      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[1fr_1.65fr_1fr_1fr] gap-3.5"
      >
        {/* Card 1: Application Open */}
        <motion.div
          variants={staggerItem}
          className="rounded-2xl bg-white border border-[#DFEAE4] p-4 shadow-[0_8px_24px_-18px_rgba(5,29,23,0.14)] flex items-center gap-3"
        >
          <div className="w-11 h-11 rounded-xl bg-[#E7F5EE] border border-[#C6E8D8] text-[#0B7A57] flex items-center justify-center shrink-0">
            <CalendarCheck2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#647E74]">
              Application Open
            </div>
            <div className="text-lg font-extrabold text-[#08211A] tracking-tight leading-tight mt-0.5 truncate">
              {formatShortDate(cycle.open_date)}
            </div>
            <div className="text-[11px] text-[#6E877D] mt-0.5 truncate">
              {formatWeekday(cycle.open_date)} • {cycle.days_to_open > 0 ? `In ${cycle.days_to_open}d` : 'Portal Opened'}
            </div>
          </div>
        </motion.div>

        {/* Card 2: Application Close In — HIGHLIGHTED GOLD COUNTDOWN CARD */}
        <motion.div
          variants={staggerItem}
          className="rounded-2xl border border-[#E5C975] p-3.5 sm:p-4 shadow-[0_12px_28px_-16px_rgba(164,121,20,0.34)] flex items-center gap-3 relative overflow-hidden"
          style={{
            background:
              'linear-gradient(135deg, #FCF6E2 0%, #FAF0CE 52%, #F3E0A7 100%)',
          }}
        >
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#EBD48B]/75 border border-[#D8B44B] text-[#8A6510] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#7A5B10]">
                {countdown.expired ? 'Application Closed' : 'Application Close In'}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold border shrink-0 ${
                  cycle.window_status === 'OPEN'
                    ? 'bg-emerald-600/12 text-[#0B5E43] border-emerald-600/25'
                    : cycle.window_status === 'UPCOMING'
                    ? 'bg-white/60 text-[#7A5B10] border-[#D8B44B]'
                    : 'bg-rose-500/12 text-rose-700 border-rose-400/30'
                }`}
              >
                {cycle.window_status}
              </span>
            </div>
            {countdown.expired ? (
              <div className="text-base sm:text-lg font-extrabold text-[#3B2C05] tracking-tight leading-tight mt-0.5">
                Closed {formatShortDate(cycle.close_date)}
              </div>
            ) : (
              <div className="text-[13px] 2xl:text-[1.06rem] font-extrabold text-[#1E2B0F] tabular-nums tracking-tight leading-tight mt-0.5 flex flex-wrap items-baseline gap-x-1">
                <span>{countdown.days} <span className="text-[10px] font-bold text-[#6E5614]">Days</span></span>
                <span className="text-[#9E7D28]">:</span>
                <span>{String(countdown.hours).padStart(2, '0')} <span className="text-[10px] font-bold text-[#6E5614]">Hrs</span></span>
                <span className="text-[#9E7D28]">:</span>
                <span>{String(countdown.minutes).padStart(2, '0')} <span className="text-[10px] font-bold text-[#6E5614]">Min</span></span>
                <span className="text-[#9E7D28]">:</span>
                <span>{String(countdown.seconds).padStart(2, '0')} <span className="text-[10px] font-bold text-[#6E5614]">Sec</span></span>
              </div>
            )}
            <div className="text-[11px] text-[#745A1C] mt-0.5 truncate">
              Closes {formatShortDate(cycle.close_date)} • 11:59 PM
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#E1CCA0]/70 overflow-hidden mt-2">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0B7A57] via-[#4C9A47] to-[#C89920] transition-all duration-500"
                style={{ width: `${windowProgress}%` }}
              />
            </div>
          </div>
        </motion.div>

        {/* Card 3: Merit List Publish */}
        <motion.div
          variants={staggerItem}
          className="rounded-2xl bg-white border border-[#DFEAE4] p-4 shadow-[0_8px_24px_-18px_rgba(5,29,23,0.14)] flex items-center gap-3"
        >
          <div className="w-11 h-11 rounded-xl bg-[#F0EBFA] border border-[#DACCF5] text-[#6D3FBF] flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#647E74]">
              Merit List Publish
            </div>
            <div className="text-lg font-extrabold text-[#08211A] tracking-tight leading-tight mt-0.5 truncate">
              {formatShortDate(cycle.merit_publish_date)}
            </div>
            <div className="text-[11px] text-[#6E877D] mt-0.5 truncate">
              {formatWeekday(cycle.merit_publish_date)} • 40/60 Score
            </div>
          </div>
        </motion.div>

        {/* Card 4: Fee Payment Deadline */}
        <motion.div
          variants={staggerItem}
          className="rounded-2xl bg-white border border-[#DFEAE4] p-4 shadow-[0_8px_24px_-18px_rgba(5,29,23,0.14)] flex items-center gap-3"
        >
          <div className="w-11 h-11 rounded-xl bg-[#E5F2EE] border border-[#C3DFD6] text-[#0C5A46] flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#647E74]">
              Fee Cutoff
            </div>
            <div className="text-lg font-extrabold text-[#08211A] tracking-tight leading-tight mt-0.5 truncate">
              {formatShortDate(cycle.fee_cutoff_date)}
            </div>
            <div className="text-[11px] text-[#6E877D] mt-0.5 truncate">
              {formatWeekday(cycle.fee_cutoff_date)} • 72-hr Lock
            </div>
          </div>
        </motion.div>
      </motion.div>

      {/* ==================== STAFF YEAR & DATE EDITOR ==================== */}
      <AnimatePresence>
        {isStaffManager && editingDates && (
          <motion.form
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            onSubmit={handleSaveDates}
            className="rounded-2xl bg-white border border-[#0B6B4F]/35 p-4 sm:p-5 space-y-3 shadow-[0_12px_30px_-20px_rgba(5,29,23,0.2)] no-print"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#08211A]">
                  Set Admission Year &amp; Schedule Dates
                </h2>
                <p className="text-[11px] text-[#647E74]">
                  Only Super Admin and Admission Officers can edit these values. Applicants view them as read-only.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#EDF5F0] border border-[#CDE1D6] text-[10.5px] font-bold text-[#0B6B4F]">
                Admin / Officer Only
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#203830] mb-1">
                  Admission Year Label
                </label>
                <input
                  type="text"
                  value={yearLabel}
                  onChange={(e) => setYearLabel(e.target.value)}
                  maxLength={40}
                  placeholder="e.g., AY 2027-28"
                  required
                  className="w-full h-[38px] glass-input rounded-xl px-3 text-xs font-semibold text-[#08211A]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#203830] mb-1">
                  Application Opening Date
                </label>
                <input
                  type="date"
                  value={openDate}
                  onChange={(e) => setOpenDate(e.target.value)}
                  required
                  className="w-full h-[38px] glass-input rounded-xl px-3 text-xs text-[#08211A]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#203830] mb-1">
                  Application Closing Date
                </label>
                <input
                  type="date"
                  value={closeDate}
                  onChange={(e) => setCloseDate(e.target.value)}
                  required
                  className="w-full h-[38px] glass-input rounded-xl px-3 text-xs text-[#08211A]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#203830] mb-1">
                  Merit List Publish Date
                </label>
                <input
                  type="date"
                  value={meritDate}
                  onChange={(e) => setMeritDate(e.target.value)}
                  required
                  className="w-full h-[38px] glass-input rounded-xl px-3 text-xs text-[#08211A]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#203830] mb-1">
                  Fee Payment Cutoff Date
                </label>
                <input
                  type="date"
                  value={feeDate}
                  onChange={(e) => setFeeDate(e.target.value)}
                  required
                  className="w-full h-[38px] glass-input rounded-xl px-3 text-xs text-[#08211A]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingDates(false)}
                className="px-4 py-2 rounded-xl border border-[#D4E2DA] bg-[#F5F9F6] text-xs font-bold text-[#3C5C50] hover:bg-[#EAF3EE]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingDates}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0B3D2E] to-[#11634A] text-white text-xs font-bold hover:brightness-110 disabled:opacity-60"
              >
                {savingDates ? 'Saving...' : 'Save Schedule Dates'}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* ==================== MAIN 2-COLUMN WORKSPACE ==================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN: Admission Timeline & Milestone Table (8 cols) */}
        <div className="xl:col-span-8 rounded-2xl bg-white border border-[#DFEAE4] shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] overflow-hidden">
          <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#E7EFEA]">
            <div>
              <h2 className="text-base font-extrabold text-[#08211A] tracking-tight">
                Admission Timeline
              </h2>
              <p className="text-[11.5px] text-[#647E74]">
                Key milestones for {cycle.year_label} • Official schedule set by Admissions Office
              </p>
            </div>
            {/* Timeline / Calendar View Toggle */}
            <div className="inline-flex items-center p-1 rounded-full bg-[#F1F6F3] border border-[#DCE7E1] no-print">
              <button
                type="button"
                onClick={() => setViewMode('timeline')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold transition-all ${
                  viewMode === 'timeline'
                    ? 'bg-[#063B2C] text-white shadow-sm'
                    : 'text-[#4F6B60] hover:text-[#08211A]'
                }`}
              >
                Timeline
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold transition-all ${
                  viewMode === 'calendar'
                    ? 'bg-[#063B2C] text-white shadow-sm'
                    : 'text-[#4F6B60] hover:text-[#08211A]'
                }`}
              >
                Calendar View
              </button>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {viewMode === 'timeline' ? (
              <motion.div
                key="timeline-mode"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
              >
                {/* Horizontal Milestone Stepper */}
                <div className="px-4 sm:px-6 py-5 border-b border-[#EDF3EF]">
                  <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-2">
                    {/* Horizontal connecting track on sm+ */}
                    <div className="hidden sm:block pointer-events-none absolute top-[21px] left-[12.5%] right-[12.5%] border-t-2 border-dashed border-[#D3E1D9]">
                      <div
                        className="absolute -top-[2px] left-0 h-[2px] bg-gradient-to-r from-[#0B7A57] to-[#C89920] transition-all duration-500"
                        style={{
                          width: `${
                            sortedMilestones.length > 1
                              ? nextActiveIdx === -1
                                ? 100
                                : (Math.max(0, nextActiveIdx) / (sortedMilestones.length - 1)) * 100
                              : 0
                          }%`,
                        }}
                      />
                    </div>

                    {sortedMilestones.map((m, idx) => {
                      const theme = getMilestoneTheme(m.key);
                      const Icon = theme.icon;
                      const isPassed = m.status === 'PASSED';
                      const isActive = idx === nextActiveIdx || m.status === 'TODAY' || m.status === 'DUE_SOON';
                      return (
                        <div key={m.key} className="relative z-10 flex flex-col items-center text-center px-1">
                          <div
                            className={`w-11 h-11 rounded-full flex items-center justify-center border-2 transition-transform hover:scale-105 ${
                              isPassed
                                ? 'bg-[#0B7A57] border-[#0B7A57] text-white shadow-[0_6px_16px_-6px_rgba(11,122,87,0.65)]'
                                : isActive
                                ? 'bg-[#BA8E22] border-[#BA8E22] text-white shadow-[0_6px_16px_-6px_rgba(186,142,34,0.65)]'
                                : `bg-white ${theme.tileBg}`
                            }`}
                          >
                            {isPassed ? (
                              <Check className="w-5 h-5" />
                            ) : isActive ? (
                              <Clock className="w-5 h-5" />
                            ) : (
                              <Icon className="w-5 h-5" />
                            )}
                          </div>
                          <div className="text-xs font-extrabold text-[#08211A] mt-2.5 leading-tight">
                            {theme.shortTitle}
                          </div>
                          <div className={`text-[11px] font-bold mt-0.5 ${theme.dateColor}`}>
                            {formatShortDate(m.date)}
                          </div>
                          <div className="text-[10.5px] text-[#6E877D] leading-snug mt-0.5 line-clamp-2 max-w-[165px]">
                            {daysLabel(m.days_remaining)} • {m.key === 'APPLICATION_OPEN' ? 'Applications go live' : m.key === 'APPLICATION_CLOSE' ? 'Final submission date' : m.key === 'MERIT_LIST' ? 'First merit list out' : 'Settle allotted fee'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Structured Milestone Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[600px]">
                    <thead>
                      <tr className="bg-[#F6FAF7] border-b border-[#E7EFEA] text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#647E74]">
                        <th className="py-2.5 pl-4 sm:pl-5 pr-3">Milestone</th>
                        <th className="py-2.5 px-3">Date &amp; Time</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 pl-3 pr-4 sm:pr-5 text-right no-print">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF3F0]">
                      {sortedMilestones.map((m) => {
                        const theme = getMilestoneTheme(m.key);
                        const Icon = theme.icon;
                        const statusPill =
                          m.status === 'PASSED'
                            ? { cls: 'bg-[#E5F4EC] text-[#0B6B4F] border-[#C1E4D2]', label: 'Completed' }
                            : m.status === 'TODAY'
                            ? { cls: 'bg-[#FAF0CE] text-[#7A5B10] border-[#E7CE82]', label: 'Today' }
                            : m.status === 'DUE_SOON'
                            ? { cls: 'bg-[#FAF0CE] text-[#7A5B10] border-[#E7CE82]', label: 'Due Soon' }
                            : { cls: 'bg-[#EDF5F1] text-[#35594B] border-[#D2E4DB]', label: 'Upcoming' };

                        return (
                          <tr key={m.key} className="hover:bg-[#F8FBF9] transition-colors">
                            <td className="py-3 pl-4 sm:pl-5 pr-3">
                              <div className="flex items-center gap-3">
                                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${theme.tileBg}`}>
                                  <Icon className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-extrabold text-[#08211A] leading-tight">
                                    {m.title}
                                  </div>
                                  <div className="text-[11px] text-[#6E877D] leading-snug line-clamp-1 max-w-[260px]">
                                    {m.description}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <div className="text-xs font-semibold text-[#18332B]">
                                {formatShortDate(m.date)} • {formatWeekdayShort(m.date)}
                              </div>
                              <div className="text-[10.5px] font-mono text-[#6E877D]">
                                {daysLabel(m.days_remaining)}
                              </div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusPill.cls}`}>
                                <Check className="w-3 h-3" />
                                {statusPill.label}
                              </span>
                            </td>
                            <td className="py-3 pl-3 pr-4 sm:pr-5 text-right whitespace-nowrap no-print">
                              {m.key === 'APPLICATION_OPEN' && (
                                isApplicant ? (
                                  <Link to="/applicant/apply" className="inline-flex items-center gap-0.5 text-xs font-bold text-[#0B6B4F] hover:underline">
                                    Apply Now <ChevronRight className="w-3.5 h-3.5" />
                                  </Link>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => focusCalendarDate(m.date)}
                                    className="inline-flex items-center gap-0.5 text-xs font-bold text-[#0B6B4F] hover:underline"
                                  >
                                    View Details <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                )
                              )}
                              {m.key === 'APPLICATION_CLOSE' && (
                                isApplicant ? (
                                  <button
                                    type="button"
                                    onClick={handleSendMyReminder}
                                    disabled={sendingMyReminder}
                                    className="inline-flex items-center gap-0.5 text-xs font-bold text-[#0B6B4F] hover:underline disabled:opacity-60"
                                  >
                                    Set Reminder <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                ) : isStaffManager ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setShowBroadcast(true);
                                      remindersRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                                    }}
                                    className="inline-flex items-center gap-0.5 text-xs font-bold text-[#0B6B4F] hover:underline"
                                  >
                                    Broadcast <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => focusCalendarDate(m.date)}
                                    className="inline-flex items-center gap-0.5 text-xs font-bold text-[#0B6B4F] hover:underline"
                                  >
                                    View Details <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                )
                              )}
                              {m.key === 'MERIT_LIST' && (
                                isStaffManager ? (
                                  <Link to="/officer/merit" className="inline-flex items-center gap-0.5 text-xs font-bold text-[#0B6B4F] hover:underline">
                                    Merit Ledger <ChevronRight className="w-3.5 h-3.5" />
                                  </Link>
                                ) : (
                                  <Link to="/eligibility" className="inline-flex items-center gap-0.5 text-xs font-bold text-[#0B6B4F] hover:underline">
                                    Check Criteria <ChevronRight className="w-3.5 h-3.5" />
                                  </Link>
                                )
                              )}
                              {m.key === 'FEE_CUTOFF' && (
                                isApplicant ? (
                                  <Link to="/applicant/payments" className="inline-flex items-center gap-0.5 text-xs font-bold text-[#0B6B4F] hover:underline">
                                    View Fees <ChevronRight className="w-3.5 h-3.5" />
                                  </Link>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => focusCalendarDate(m.date)}
                                    className="inline-flex items-center gap-0.5 text-xs font-bold text-[#0B6B4F] hover:underline"
                                  >
                                    View Details <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                )
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="calendar-mode"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Previous month"
                      onClick={() =>
                        setCalMonth((prev) =>
                          prev.month === 0
                            ? { year: prev.year - 1, month: 11 }
                            : { year: prev.year, month: prev.month - 1 }
                        )
                      }
                      className="w-8 h-8 rounded-lg border border-[#D7E4DD] flex items-center justify-center text-[#305246] hover:bg-[#F3F8F5]"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div className="text-sm font-extrabold text-[#08211A] min-w-[140px] text-center">
                      {MONTHS_FULL[calMonth.month]} {calMonth.year}
                    </div>
                    <button
                      type="button"
                      aria-label="Next month"
                      onClick={() =>
                        setCalMonth((prev) =>
                          prev.month === 11
                            ? { year: prev.year + 1, month: 0 }
                            : { year: prev.year, month: prev.month + 1 }
                        )
                      }
                      className="w-8 h-8 rounded-lg border border-[#D7E4DD] flex items-center justify-center text-[#305246] hover:bg-[#F3F8F5]"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {sortedMilestones.map((m) => {
                      const theme = getMilestoneTheme(m.key);
                      return (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => focusCalendarDate(m.date)}
                          className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border transition-opacity hover:opacity-85 ${theme.chipCls}`}
                        >
                          {theme.pillLabel} • {formatShortDate(m.date).slice(0, 6)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-extrabold uppercase tracking-wider text-[#6E877D]">
                  {WEEKDAYS_SHORT.map((w) => (
                    <div key={w} className="py-1">{w}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {calendarCells.map((cell, i) => {
                    if (!cell.day || !cell.iso) {
                      return <div key={`blank-${i}`} className="h-14 sm:h-16 rounded-xl bg-[#F8FBF9]" />;
                    }
                    const events = calendarEventsByDate.get(cell.iso) ?? [];
                    const hasEvents = events.length > 0;
                    return (
                      <div
                        key={cell.iso}
                        className={`h-14 sm:h-16 rounded-xl p-1.5 border flex flex-col justify-between overflow-hidden ${
                          hasEvents
                            ? 'bg-[#F5FBF8] border-[#8CCBB0]'
                            : 'bg-white border-[#EAEFEC]'
                        }`}
                      >
                        <div className={`text-[11px] font-bold ${hasEvents ? 'text-[#0B6B4F]' : 'text-[#39554B]'}`}>
                          {cell.day}
                        </div>
                        <div className="space-y-0.5 overflow-hidden">
                          {events.slice(0, 2).map((ev, j) => (
                            <div
                              key={j}
                              className={`text-[9px] font-bold px-1 py-0.5 rounded border truncate ${ev.chipCls}`}
                              title={ev.label}
                            >
                              {ev.label}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-xl bg-[#F5F9F6] border border-[#E0EBE4] p-3">
                  <div className="text-[11px] font-bold text-[#08211A] mb-1.5">
                    Events in {MONTHS_FULL[calMonth.month]} {calMonth.year}
                  </div>
                  {monthEvents.length === 0 ? (
                    <div className="text-[11px] text-[#6E877D]">
                      No admission deadlines in this month. Use the jump pills above to navigate to a milestone.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {monthEvents.map(([iso, evs]) => (
                        <div key={iso} className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-[#0B6B4F] min-w-[92px]">
                            {formatShortDate(iso)}
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {evs.map((ev, k) => (
                              <span key={k} className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${ev.chipCls}`}>
                                {ev.label}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom Soft Mint Callout Strip */}
          <div className="bg-[#EEF7F3] border-t border-[#DCEAE2] px-4 sm:px-5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-[11px] text-[#284D40] min-w-0">
              <Info className="w-4 h-4 text-[#0B7A57] shrink-0" />
              <span className="truncate sm:whitespace-normal">
                <strong>{cycle.year_label}</strong> window is <strong>{cycle.window_status}</strong>.{' '}
                {isStaffManager
                  ? 'Use Set Year & Dates above to update.'
                  : 'Official dates • Read-only.'}
              </span>
            </div>
            <div className="flex items-center gap-2.5 shrink-0 no-print">
              <button
                type="button"
                onClick={() => downloadScheduleIcs(cycle.year_label, sortedMilestones)}
                className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#0B6B4F] hover:underline"
              >
                <CalendarDays className="w-3.5 h-3.5" />
                Export .ics
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#C6E2D4] text-[11.5px] font-bold text-[#0B6B4F] hover:bg-[#F5FBF8] transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                Download PDF
                <Download className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Pinned Notices + Dark Emerald Reminders Card (4 cols) */}
        <div className="xl:col-span-4 space-y-4">
          {/* Card 1: Pinned Notices & Announcements */}
          <div className="rounded-2xl bg-white border border-[#DFEAE4] shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] overflow-hidden flex flex-col">
            <div className="px-4 py-3.5 border-b border-[#E7EFEA] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Pin className="w-4 h-4 text-[#B88D22] shrink-0" />
                <h2 className="text-sm font-extrabold text-[#08211A] truncate">
                  Pinned Notices &amp; Announcements
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0 no-print">
                {isStaffManager && (
                  <button
                    type="button"
                    onClick={() => setShowComposer((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#063B2C] text-white text-[10.5px] font-bold hover:brightness-110"
                  >
                    <Plus className="w-3 h-3" />
                    {showComposer ? 'Close' : 'Post'}
                  </button>
                )}
                {announcements.length > annPageSize && (
                  <button
                    type="button"
                    onClick={() => {
                      setAnnPageSize(Math.max(4, announcements.length));
                      setAnnPage(0);
                    }}
                    className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#0B6B4F] hover:underline"
                  >
                    View All <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Staff Announcement Composer */}
            <AnimatePresence>
              {isStaffManager && showComposer && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handlePublishAnnouncement}
                  className="p-4 border-b border-[#DCE8E1] bg-[#F4FAF6] space-y-2.5 overflow-hidden no-print"
                >
                  <div>
                    <label className="block text-[10.5px] font-bold text-[#203830] mb-1">
                      Notice Title
                    </label>
                    <input
                      type="text"
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="e.g., Verification window update"
                      required
                      className="w-full h-[36px] glass-input rounded-xl px-3 text-xs text-[#08211A]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10.5px] font-bold text-[#203830] mb-1">Priority</label>
                      <select
                        value={annPriority}
                        onChange={(e) =>
                          setAnnPriority(e.target.value as 'HIGH' | 'IMPORTANT' | 'INFO')
                        }
                        className="w-full h-[36px] glass-input rounded-xl px-2.5 text-xs text-[#08211A]"
                      >
                        <option value="HIGH">HIGH</option>
                        <option value="IMPORTANT">IMPORTANT</option>
                        <option value="INFO">INFO</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-bold text-[#203830] mb-1">
                        Deadline (opt.)
                      </label>
                      <input
                        type="date"
                        value={annDeadline}
                        onChange={(e) => setAnnDeadline(e.target.value)}
                        className="w-full h-[36px] glass-input rounded-xl px-2 text-xs text-[#08211A]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-[#203830] mb-1">Message</label>
                    <textarea
                      rows={2}
                      value={annMessage}
                      onChange={(e) => setAnnMessage(e.target.value)}
                      placeholder="Enter official instructions..."
                      required
                      className="w-full glass-input rounded-xl px-3 py-2 text-xs text-[#08211A]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#2A4A3E] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={annPinned}
                        onChange={(e) => setAnnPinned(e.target.checked)}
                        className="w-3.5 h-3.5 rounded accent-[#0B6B4F]"
                      />
                      Pin to top
                    </label>
                    <button
                      type="submit"
                      disabled={publishingAnn}
                      className="px-3.5 py-1.5 rounded-lg bg-[#063B2C] text-white text-xs font-bold hover:brightness-110 disabled:opacity-60"
                    >
                      {publishingAnn ? 'Publishing...' : 'Publish Notice'}
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {/* Announcements List */}
            <div className="divide-y divide-[#EEF3F0]">
              {pagedAnnouncements.items.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#6E877D]">
                  No official notices posted yet for {cycle.year_label}.
                </div>
              ) : (
                pagedAnnouncements.items.map((a: AnnouncementModel) => {
                  const iconStyle =
                    a.priority === 'HIGH'
                      ? { bg: 'bg-[#FAF0CE] text-[#B08316]', Icon: Megaphone }
                      : a.priority === 'IMPORTANT'
                      ? { bg: 'bg-[#E6F5EE] text-[#0B7A57]', Icon: Bell }
                      : { bg: 'bg-[#F0EBFA] text-[#6D3FBF]', Icon: FileText };
                  const badgeStyle = a.pinned
                    ? { cls: 'bg-[#FAF0CE] text-[#7A5B10] border-[#E7CE82]', label: 'Pinned' }
                    : a.priority === 'HIGH'
                    ? { cls: 'bg-rose-50 text-rose-700 border-rose-200', label: 'Urgent' }
                    : { cls: 'bg-[#F1F5F3] text-[#4C685E] border-[#DCE6E0]', label: 'Notice' };
                  const IconComp = iconStyle.Icon;

                  return (
                    <div key={a.announcement_id} className="p-3.5 hover:bg-[#F9FCFA] transition-colors">
                      <div className="flex items-start gap-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${iconStyle.bg}`}>
                          <IconComp className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-xs font-extrabold text-[#08211A] leading-snug">
                              {a.title}
                            </h3>
                            <div className="flex items-center gap-1 shrink-0">
                              {a.pinned && <Pin className="w-3.5 h-3.5 text-[#C59621]" />}
                              {isStaffManager && (
                                <button
                                  type="button"
                                  disabled={deletingId === a.announcement_id}
                                  onClick={() => handleDeleteAnnouncement(a.announcement_id)}
                                  title="Delete announcement"
                                  className="p-1 rounded-md text-[#8AA298] hover:text-rose-600 hover:bg-rose-50 no-print"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-[11px] text-[#5E786E] leading-relaxed line-clamp-2">
                            {a.message}
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                            <span className="text-[10px] text-[#7D968C] truncate">
                              {formatTimestampShort(a.created_at)} • {a.created_by_email.split('@')[0]}
                              {a.deadline_date ? ` • Due ${formatShortDate(a.deadline_date)}` : ''}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold border ${badgeStyle.cls}`}>
                              {badgeStyle.label}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Link / Pagination */}
            {announcements.length > 0 && (
              <div className="border-t border-[#E7EFEA] bg-[#F8FBF9]">
                {announcements.length > annPageSize ? (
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
                ) : (
                  <div className="px-4 py-2.5 text-center text-[11px] font-bold text-[#0B6B4F]">
                    Showing all {announcements.length} announcement{announcements.length === 1 ? '' : 's'}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Card 2: DARK Forest Emerald Reminders Card (Matching Reference!) */}
          <div
            ref={remindersRef}
            className="rounded-2xl p-4 text-white border border-[#164B3B] shadow-[0_18px_36px_-18px_rgba(4,24,19,0.52)] space-y-3"
            style={{
              background:
                'radial-gradient(ellipse 80% 55% at 10% 0%, rgba(16, 185, 129, 0.16) 0%, transparent 65%), linear-gradient(155deg, #06251D 0%, #072E23 55%, #041914 100%)',
            }}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#E5C158]" />
                <h2 className="text-sm font-extrabold text-white">Reminders</h2>
              </div>
              <div className="no-print">
                {isApplicant ? (
                  <button
                    type="button"
                    disabled={sendingMyReminder}
                    onClick={handleSendMyReminder}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E5C158] hover:text-[#F3D87D] disabled:opacity-60"
                  >
                    {sendingMyReminder ? 'Sending...' : 'Email Me'} <ArrowRight className="w-3 h-3" />
                  </button>
                ) : isStaffManager ? (
                  <button
                    type="button"
                    onClick={() => setShowBroadcast((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E5C158] hover:text-[#F3D87D]"
                  >
                    {showBroadcast ? 'Close' : 'Broadcast'} <ArrowRight className="w-3 h-3" />
                  </button>
                ) : (
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E5C158] hover:text-[#F3D87D]"
                  >
                    Sign In <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              {reminders.map((r) => {
                const checked = Boolean(checkedReminders[r.reminder_key]);
                const urgencyColor =
                  r.urgency === 'CRITICAL'
                    ? 'text-rose-300'
                    : r.urgency === 'SOON'
                    ? 'text-[#E5C158]'
                    : r.urgency === 'COMPLETED'
                    ? 'text-[#7DA192]'
                    : 'text-emerald-300';
                return (
                  <div
                    key={r.reminder_key}
                    className="flex items-start justify-between gap-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] px-3 py-2.5 transition-colors"
                  >
                    <label className="flex items-start gap-2.5 cursor-pointer min-w-0 flex-1 select-none">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCheckedReminder(r.reminder_key)}
                        className="sr-only"
                      />
                      <span
                        className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                          checked
                            ? 'bg-[#10B981] border-[#10B981] text-[#051D17]'
                            : 'bg-transparent border-white/35 text-transparent'
                        }`}
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                      <div className="min-w-0">
                        <div className={`text-[11.5px] font-bold leading-snug ${checked ? 'line-through text-white/55' : 'text-white'}`}>
                          {r.title}
                        </div>
                        <div className="text-[10px] text-[#98B9AC] mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span className="font-mono">{formatShortDate(r.due_date)}</span>
                          <span>•</span>
                          <span className={`font-bold ${urgencyColor}`}>{daysLabel(r.days_remaining)}</span>
                        </div>
                      </div>
                    </label>
                    <button
                      type="button"
                      disabled={isApplicant && sendingMyReminder}
                      onClick={() => {
                        if (isApplicant) handleSendMyReminder();
                        else if (isStaffManager) setShowBroadcast(true);
                        else toast.info('Sign in as an applicant to receive email reminders.');
                      }}
                      aria-label="Reminder action"
                      className="text-white/55 hover:text-[#E5C158] transition-colors shrink-0 mt-0.5 no-print"
                    >
                      <Bell className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Staff Broadcast Panel */}
            <AnimatePresence>
              {isStaffManager && showBroadcast && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleBroadcastReminders}
                  className="pt-3 border-t border-white/12 space-y-2.5 overflow-hidden no-print"
                >
                  <div className="text-[11px] font-bold text-[#E5C158]">
                    Broadcast Email to Active Applicants
                  </div>
                  <input
                    type="text"
                    value={broadcastSubject}
                    onChange={(e) => setBroadcastSubject(e.target.value)}
                    placeholder={`Subject (default: Deadline Reminder - ${cycle.year_label})`}
                    className="w-full h-[34px] rounded-lg bg-white/10 border border-white/20 px-2.5 text-[11px] text-white placeholder:text-white/45 focus:outline-none focus:border-[#E5C158]"
                  />
                  <textarea
                    rows={2}
                    value={broadcastMessage}
                    onChange={(e) => setBroadcastMessage(e.target.value)}
                    placeholder="Optional custom message (blank sends automatic summary)..."
                    className="w-full rounded-lg bg-white/10 border border-white/20 px-2.5 py-2 text-[11px] text-white placeholder:text-white/45 focus:outline-none focus:border-[#E5C158]"
                  />
                  <button
                    type="submit"
                    disabled={broadcasting}
                    className="w-full py-2 rounded-lg bg-gradient-to-r from-[#E5C158] to-[#C89920] text-[#06211A] text-xs font-extrabold flex items-center justify-center gap-1.5 hover:brightness-105 disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {broadcasting ? 'Sending Emails...' : 'Send to All Applicants'}
                  </button>
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* ==================== COMPACT FOOTER STRIP ==================== */}
      <div className="pt-2 border-t border-[#DCE7E1] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#647E74]">
        <span>EduAdmit Admissions Portal • {cycle.year_label}</span>
        <span>
          Need help?{' '}
          {user ? (
            <Link to="/helpdesk" className="font-bold text-[#0B6B4F] hover:underline">
              Open Student Helpdesk →
            </Link>
          ) : (
            <Link to="/login" className="font-bold text-[#0B6B4F] hover:underline">
              Sign In for Helpdesk →
            </Link>
          )}
        </span>
      </div>
    </motion.div>
  );
}
