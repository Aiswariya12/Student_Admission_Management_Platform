import { useEffect, useMemo, useState } from 'react';
import { useForm } from '@tanstack/react-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createColumnHelper } from '@tanstack/react-table';
import { motion } from 'framer-motion';
import { ShieldCheck, Save, Lock, Unlock, PlusCircle, SlidersHorizontal } from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError } from '../lib/api.ts';
import { pageVariants } from '../lib/motion.ts';
import type { UserRoleType } from '../../shared/types.ts';
import type {
  AdminUserRowModel,
  AuditLogRowModel,
  CycleAdminResponseModel,
  QuotaAdminRowModel,
} from '../common/models.ts';
import { DataTable } from '../common/components/DataTable.tsx';
import { SkeletonTable } from '../common/components/Skeleton.tsx';
import { AlertBanner, ErrorRetryCard, FilterChips, PageHeader } from '../common/components/UiPrimitives.tsx';

const quotaColHelper = createColumnHelper<QuotaAdminRowModel>();
const userColHelper = createColumnHelper<AdminUserRowModel>();
const auditColHelper = createColumnHelper<AuditLogRowModel>();

export function AdminCyclesPage() {
  const queryClient = useQueryClient();
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [catFilter, setCatFilter] = useState<'ALL' | 'UNRESERVED' | 'OBC' | 'SC' | 'ST' | 'EWS'>('ALL');
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [courseLevel, setCourseLevel] = useState('UG - 4 Years');
  const [courseDept, setCourseDept] = useState('');
  const [courseDuration, setCourseDuration] = useState(4);
  const [courseIntake, setCourseIntake] = useState(60);
  const [courseCutoff, setCourseCutoff] = useState(55);
  const [courseFee, setCourseFee] = useState(68000);
  const [selectedQuotaId, setSelectedQuotaId] = useState<number>(0);
  const [quotaSeats, setQuotaSeats] = useState<number>(0);
  const [quotaCutoff, setQuotaCutoff] = useState<number>(0);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-cycles'],
    queryFn: () => apiFetch<CycleAdminResponseModel>('/api/v1/admin/cycles'),
  });

  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiFetch<{ users: AdminUserRowModel[] }>('/api/v1/admin/users'),
  });

  const activeCycle = data?.cycles?.[0];

  const form = useForm({
    defaultValues: {
      year_label: activeCycle?.year_label ?? 'AY 2027-28',
      weight_xii: activeCycle?.weight_xii ?? 0.4,
      weight_entrance: activeCycle?.weight_entrance ?? 0.6,
      open_date: activeCycle?.open_date ?? '2027-09-01',
      close_date: activeCycle?.close_date ?? '2027-12-30',
      merit_publish_date: activeCycle?.merit_publish_date ?? '2027-12-15',
      fee_cutoff_date: activeCycle?.fee_cutoff_date ?? '2027-12-28',
    },
    onSubmit: async ({ value }) => {
      if (!activeCycle) return;
      setMsg(null);
      const cleanYear = value.year_label.trim();
      if (cleanYear.length < 2 || cleanYear.length > 40) {
        const errText = 'Admission year label must be between 2 and 40 characters (e.g., AY 2027-28).';
        setMsg({ type: 'err', text: errText });
        toast.error(errText);
        return;
      }
      if (
        value.weight_xii < 0 ||
        value.weight_entrance < 0 ||
        Math.abs(value.weight_xii + value.weight_entrance - 1.0) > 0.001
      ) {
        const errText = 'Class XII weight and Entrance weight must sum to exactly 1.00.';
        setMsg({ type: 'err', text: errText });
        toast.error(errText);
        return;
      }
      if (value.close_date <= value.open_date) {
        const errText = 'Close date must be after Open date.';
        setMsg({ type: 'err', text: errText });
        toast.error(errText);
        return;
      }
      if (value.merit_publish_date < value.open_date) {
        const errText = 'Merit publish date cannot be earlier than Open date.';
        setMsg({ type: 'err', text: errText });
        toast.error(errText);
        return;
      }
      if (value.fee_cutoff_date < value.open_date) {
        const errText = 'Fee cutoff date cannot be earlier than Open date.';
        setMsg({ type: 'err', text: errText });
        toast.error(errText);
        return;
      }
      try {
        await apiFetch(`/api/v1/admin/cycles/${activeCycle.cycle_id}`, {
          method: 'PUT',
          body: JSON.stringify({ ...value, year_label: cleanYear }),
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['admin-cycles'] }),
          queryClient.invalidateQueries({ queryKey: ['public-programs'] }),
          queryClient.invalidateQueries({ queryKey: ['admission-schedule'] }),
          queryClient.invalidateQueries({ queryKey: ['applicant-dashboard'] }),
          queryClient.invalidateQueries({ queryKey: ['officer-analytics'] }),
        ]);
        const okText = `Admission year (${cleanYear}), dates & merit weights published.`;
        setMsg({ type: 'ok', text: okText });
        toast.success(okText);
      } catch (err) {
        const errText = err instanceof ApiError ? err.message : 'Update failed.';
        setMsg({ type: 'err', text: errText });
        toast.error(errText);
      }
    },
  });

  useEffect(() => {
    if (activeCycle) {
      form.setFieldValue('year_label', activeCycle.year_label);
      form.setFieldValue('weight_xii', activeCycle.weight_xii);
      form.setFieldValue('weight_entrance', activeCycle.weight_entrance);
      form.setFieldValue('open_date', activeCycle.open_date);
      form.setFieldValue('close_date', activeCycle.close_date);
      form.setFieldValue('merit_publish_date', activeCycle.merit_publish_date);
      form.setFieldValue('fee_cutoff_date', activeCycle.fee_cutoff_date);
    }
  }, [activeCycle?.cycle_id]);

  const handleRoleChange = async (userId: number, role: UserRoleType) => {
    setMsg(null);
    try {
      await apiFetch(`/api/v1/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      const okText = `Updated RBAC role for user #${userId} to ${role}.`;
      setMsg({ type: 'ok', text: okText });
      toast.success(okText);
    } catch (err) {
      const errText = err instanceof ApiError ? err.message : 'Role update failed.';
      setMsg({ type: 'err', text: errText });
      toast.error(errText);
    }
  };

  const handleUnlock = async (userId: number) => {
    setMsg(null);
    try {
      await apiFetch(`/api/v1/admin/users/${userId}/unlock`, { method: 'PATCH' });
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      const okText = `Cleared login lockout for user #${userId}.`;
      setMsg({ type: 'ok', text: okText });
      toast.success(okText);
    } catch (err) {
      const errText = err instanceof ApiError ? err.message : 'Unlock failed.';
      setMsg({ type: 'err', text: errText });
      toast.error(errText);
    }
  };

  const filteredQuotas = useMemo(
    () => (data?.quotas ?? []).filter((q) => catFilter === 'ALL' || q.category === catFilter),
    [data?.quotas, catFilter]
  );

  const quotaCols = useMemo(
    () => [
      quotaColHelper.accessor('quota_id', {
        header: 'ID',
        cell: (info) => <span className="font-mono text-xs text-slate-500">#{info.getValue()}</span>,
      }),
      quotaColHelper.accessor('program_code', {
        header: 'Program',
        cell: (info) => (
          <div>
            <div className="font-mono text-xs font-bold text-slate-800">{info.getValue()}</div>
            <div className="text-[11px] text-slate-500">{info.row.original.program_title}</div>
          </div>
        ),
      }),
      quotaColHelper.accessor('category', {
        header: 'Category',
        cell: (info) => <span className="text-xs font-semibold">{info.getValue()}</span>,
      }),
      quotaColHelper.accessor('allocated_seats', {
        header: 'Allocated Seats',
        cell: (info) => <span className="font-mono text-xs">{info.getValue()}</span>,
      }),
      quotaColHelper.accessor('filled_seats', {
        header: 'Filled',
        cell: (info) => <span className="font-mono text-xs font-bold text-emerald-700">{info.getValue()}</span>,
      }),
      quotaColHelper.accessor('cutoff_score', {
        header: 'Prev Cutoff',
        cell: (info) => <span className="font-mono text-xs">{info.getValue()}%</span>,
      }),
      quotaColHelper.accessor('version', {
        header: '@Version',
        cell: (info) => <span className="font-mono text-xs text-teal-700 font-bold">v{info.getValue()}</span>,
      }),
    ],
    []
  );

  const userCols = useMemo(
    () => [
      userColHelper.accessor('user_id', {
        header: 'ID',
        cell: (info) => <span className="font-mono text-xs text-slate-500">#{info.getValue()}</span>,
      }),
      userColHelper.accessor('full_name', {
        header: 'Name',
        cell: (info) => <span className="text-xs font-bold text-slate-900">{info.getValue()}</span>,
      }),
      userColHelper.accessor('email', {
        header: 'Email',
        cell: (info) => <span className="font-mono text-xs text-slate-600">{info.getValue()}</span>,
      }),
      userColHelper.accessor('role', {
        header: 'RBAC Role',
        cell: (info) => (
          <select
            value={info.getValue()}
            onChange={(e) => handleRoleChange(info.row.original.user_id, e.target.value as UserRoleType)}
            className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
          >
            <option value="APPLICANT">APPLICANT</option>
            <option value="DOC_VERIFIER">DOC_VERIFIER</option>
            <option value="ADMISSION_OFFICER">ADMISSION_OFFICER</option>
            <option value="SUPER_ADMIN">SUPER_ADMIN</option>
          </select>
        ),
      }),
      userColHelper.accessor('active', {
        header: 'Account',
        cell: (info) => (
          <span
            className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
              info.getValue() ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
            }`}
          >
            {info.getValue() ? 'ACTIVE' : 'DISABLED'}
          </span>
        ),
      }),
      userColHelper.accessor('created_at', {
        header: 'Created',
        cell: (info) => <span className="font-mono text-[11px] text-slate-500">{info.getValue().slice(0, 10)}</span>,
      }),
      userColHelper.display({
        id: 'lockState',
        header: 'Lockout Status',
        cell: (info) => {
          const lockedUntil = info.row.original.locked_until;
          const isLocked = lockedUntil && new Date(lockedUntil).getTime() > Date.now();
          return isLocked ? (
            <button
              type="button"
              onClick={() => handleUnlock(info.row.original.user_id)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold"
            >
              <Unlock className="w-3 h-3" /> Unlock
            </button>
          ) : (
            <span className="text-[11px] font-semibold text-emerald-700">Unlocked</span>
          );
        },
      }),
    ],
    []
  );

  if (isLoading) {
    return <SkeletonTable rows={6} cols={6} />;
  }

  if (isError || !activeCycle) {
    return (
      <div className="space-y-4 max-w-[1440px] mx-auto">
        <PageHeader
          breadcrumb="/ admin / cycles"
          title="Admission Cycles, Category Quotas & RBAC Console"
          subtitle="Manage academic cycle dates, statutory seat matrices, courses, and user accounts"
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
      className="space-y-6"
    >
      <PageHeader
        title="Academic Cycle, Category Quotas & RBAC Governance Console"
        subtitle="Super Admin configuration mapped to academic_cycles, program_quotas, and users"
        badge={
          <span className="px-3 py-1 rounded-full glass-pill text-teal-700 text-xs font-bold">
            {activeCycle.year_label}
          </span>
        }
      />

      {msg && <AlertBanner type={msg.type} message={msg.text} />}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          form.handleSubmit();
        }}
        className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Admission Year, Dates &amp; Composite Merit Scoring</h2>
            <p className="text-[11px] text-slate-500">
              Manually set the active admission year and dates. Students view these read-only and cannot change them.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-[10.5px] font-bold text-amber-800">
            <Lock className="w-3 h-3" /> Admin Only
          </span>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <form.Field name="year_label">
            {(field) => (
              <div className="sm:col-span-2 lg:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Admission Year Label
                </label>
                <input
                  type="text"
                  maxLength={40}
                  placeholder="e.g., AY 2027-28"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
                />
              </div>
            )}
          </form.Field>
          <form.Field name="weight_xii">
            {(field) => (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Class XII Weight (0.0 – 1.0)
                </label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  max={1}
                  value={field.state.value}
                  onChange={(e) => field.handleChange(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
            )}
          </form.Field>
          <form.Field name="weight_entrance">
            {(field) => (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Entrance Weight (0.0 – 1.0)
                </label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  max={1}
                  value={field.state.value}
                  onChange={(e) => field.handleChange(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
            )}
          </form.Field>
          <form.Field name="open_date">
            {(field) => (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Cycle Open Date</label>
                <input
                  type="date"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            )}
          </form.Field>
          <form.Field name="close_date">
            {(field) => (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Cycle Close Date</label>
                <input
                  type="date"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            )}
          </form.Field>
          <form.Field name="merit_publish_date">
            {(field) => (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Merit Publish Date</label>
                <input
                  type="date"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            )}
          </form.Field>
          <form.Field name="fee_cutoff_date">
            {(field) => (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Fee Cutoff Date</label>
                <input
                  type="date"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            )}
          </form.Field>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl glass-btn-primary text-xs font-bold"
        >
          <Save className="w-4 h-4" /> Save &amp; Publish Cycle Rules
        </button>
      </form>

      <DataTable
        title="Program Quota Allocation Matrix (Optimistic @Version Protected)"
        subtitle="Paginated across all 30 program-category quota rows"
        data={filteredQuotas}
        columns={quotaCols}
        isLoading={isLoading}
        defaultPageSize={5}
        pageSizeOptions={[5, 10, 15, 30]}
        searchPlaceholder="Search program code or category..."
        headerExtra={
          <FilterChips
            value={catFilter}
            onChange={setCatFilter}
            options={[
              { value: 'ALL', label: 'All' },
              { value: 'UNRESERVED', label: 'GEN' },
              { value: 'OBC', label: 'OBC' },
              { value: 'SC', label: 'SC' },
              { value: 'ST', label: 'ST' },
              { value: 'EWS', label: 'EWS' },
            ]}
          />
        }
      />

      <DataTable
        title="User & RBAC Access Control"
        subtitle="Assign institutional roles or clear 15-minute failed-login lockouts"
        data={usersData?.users ?? []}
        columns={userCols}
        isLoading={usersLoading}
        defaultPageSize={5}
        pageSizeOptions={[5, 10, 20]}
        searchPlaceholder="Search user name or email..."
      />

      {/* Additive Course & Seat Management Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-teal-600" />
            <h2 className="text-sm font-bold text-slate-900">Add New Degree Program (Course &amp; Seat Matrix)</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Course Code</label>
              <input
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                placeholder="e.g. BT-IT"
                className="w-full px-3 py-2 rounded-xl glass-input font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-600 mb-1">Course Title</label>
              <input
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                placeholder="e.g. B.Tech Information Technology"
                className="w-full px-3 py-2 rounded-xl glass-input"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Degree Level</label>
              <select
                value={courseLevel}
                onChange={(e) => setCourseLevel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl glass-input"
              >
                <option value="UG - 4 Years">UG - 4 Years</option>
                <option value="PG - 2 Years">PG - 2 Years</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Department</label>
              <input
                value={courseDept}
                onChange={(e) => setCourseDept(e.target.value)}
                placeholder="Dept. of IT"
                className="w-full px-3 py-2 rounded-xl glass-input"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Duration (Yrs)</label>
              <input
                type="number"
                min={1}
                max={6}
                value={courseDuration}
                onChange={(e) => setCourseDuration(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl glass-input font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Total Intake</label>
              <input
                type="number"
                min={5}
                value={courseIntake}
                onChange={(e) => setCourseIntake(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl glass-input font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Min Cutoff %</label>
              <input
                type="number"
                step="0.5"
                min={35}
                max={99}
                value={courseCutoff}
                onChange={(e) => setCourseCutoff(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl glass-input font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Annual Fee (INR)</label>
              <input
                type="number"
                min={1000}
                step={500}
                value={courseFee}
                onChange={(e) => setCourseFee(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl glass-input font-mono"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              if (courseCode.trim().length < 2 || courseTitle.trim().length < 3) {
                toast.warning('Enter a valid Course Code (min 2 chars) and Course Title (min 3 chars).');
                return;
              }
              try {
                await apiFetch('/api/v1/admin/programs', {
                  method: 'POST',
                  body: JSON.stringify({
                    code: courseCode.trim().toUpperCase(),
                    title: courseTitle.trim(),
                    degree_level: courseLevel,
                    department: courseDept.trim() || 'Engineering & Technology',
                    duration_years: courseDuration,
                    total_intake: courseIntake,
                    min_cutoff_pct: courseCutoff,
                    annual_fee: courseFee,
                  }),
                });
                toast.success(`Course ${courseCode.trim().toUpperCase()} & 5 category quotas created.`);
                setCourseCode('');
                setCourseTitle('');
                setCourseDept('');
                await queryClient.invalidateQueries({ queryKey: ['admin-cycles'] });
                await queryClient.invalidateQueries({ queryKey: ['public-programs'] });
                await queryClient.invalidateQueries({ queryKey: ['eligibility-matrix'] });
                await queryClient.invalidateQueries({ queryKey: ['officer-waitlist'] });
              } catch (err) {
                toast.error(err instanceof ApiError ? err.message : 'Failed to create course.');
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold"
          >
            <PlusCircle className="w-4 h-4" /> Create Course &amp; Generate Seat Matrix
          </button>
        </div>

        <div className="lg:col-span-5 glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-teal-600" />
            <h2 className="text-sm font-bold text-slate-900">Adjust Program Seat Quota</h2>
          </div>
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Select Program Quota Row</label>
              <select
                value={selectedQuotaId}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  setSelectedQuotaId(id);
                  const row = (data?.quotas ?? []).find((q) => q.quota_id === id);
                  if (row) {
                    setQuotaSeats(row.allocated_seats);
                    setQuotaCutoff(row.cutoff_score);
                  }
                }}
                className="w-full px-3 py-2 rounded-xl glass-input"
              >
                <option value={0}>-- Choose Program &amp; Category --</option>
                {(data?.quotas ?? []).map((q) => (
                  <option key={q.quota_id} value={q.quota_id}>
                    {q.program_code} • {q.category} (Seats: {q.allocated_seats}, Cutoff: {q.cutoff_score}%)
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Allocated Seats</label>
                <input
                  type="number"
                  min={0}
                  value={quotaSeats}
                  onChange={(e) => setQuotaSeats(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl glass-input font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Cutoff Score %</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  value={quotaCutoff}
                  onChange={(e) => setQuotaCutoff(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl glass-input font-mono"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={!selectedQuotaId}
              onClick={async () => {
                if (!selectedQuotaId) return;
                try {
                  await apiFetch(`/api/v1/admin/quotas/${selectedQuotaId}`, {
                    method: 'PUT',
                    body: JSON.stringify({ allocated_seats: quotaSeats, cutoff_score: quotaCutoff }),
                  });
                  toast.success('Program seat quota updated.');
                  await queryClient.invalidateQueries({ queryKey: ['admin-cycles'] });
                  await queryClient.invalidateQueries({ queryKey: ['public-programs'] });
                  await queryClient.invalidateQueries({ queryKey: ['eligibility-matrix'] });
                  await queryClient.invalidateQueries({ queryKey: ['officer-waitlist'] });
                } catch (err) {
                  toast.error(err instanceof ApiError ? err.message : 'Failed to update quota.');
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl glass-btn-primary disabled:opacity-50 text-xs font-bold"
            >
              <Save className="w-4 h-4" /> Update Seat Quota
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function AuditLogsPage() {
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'APPLICANT' | 'DOC_VERIFIER' | 'ADMISSION_OFFICER' | 'SUPER_ADMIN' | 'GATEWAY'>('ALL');
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: () => apiFetch<{ logs: AuditLogRowModel[] }>('/api/v1/admin/audit-logs?limit=200'),
  });

  const filteredLogs = useMemo(
    () => (data?.logs ?? []).filter((l) => roleFilter === 'ALL' || l.actor_role === roleFilter),
    [data?.logs, roleFilter]
  );

  const columns = useMemo(
    () => [
      auditColHelper.accessor('log_id', {
        header: 'Log ID',
        cell: (info) => <span className="font-mono text-xs text-slate-500">#{info.getValue()}</span>,
      }),
      auditColHelper.accessor('created_at', {
        header: 'Timestamp (UTC)',
        cell: (info) => <span className="font-mono text-[11px] text-slate-600">{info.getValue()}</span>,
      }),
      auditColHelper.accessor('actor_email', {
        header: 'Actor',
        cell: (info) => <span className="text-xs font-semibold text-slate-800">{info.getValue()}</span>,
      }),
      auditColHelper.accessor('actor_role', {
        header: 'Role',
        cell: (info) => (
          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
            {info.getValue()}
          </span>
        ),
      }),
      auditColHelper.accessor('action', {
        header: 'Action Type',
        cell: (info) => <span className="font-mono text-xs font-bold text-teal-700">{info.getValue()}</span>,
      }),
      auditColHelper.display({
        id: 'entity',
        header: 'Entity',
        cell: (info) => (
          <span className="font-mono text-[11px] text-slate-700">
            {info.row.original.entity_name}:{info.row.original.entity_id}
          </span>
        ),
      }),
      auditColHelper.accessor('details', {
        header: 'Event Details',
        cell: (info) => <span className="text-xs text-slate-600">{info.getValue()}</span>,
      }),
      auditColHelper.accessor('http_status', {
        header: 'HTTP',
        cell: (info) => {
          const code = info.getValue();
          return (
            <span
              className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                code >= 400 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {code}
            </span>
          );
        },
      }),
    ],
    []
  );

  if (isError) {
    return (
      <div className="space-y-4 max-w-[1440px] mx-auto">
        <PageHeader
          breadcrumb="/ admin / audit"
          title="System Audit Trail & Security Monitor"
          subtitle="Append-only governance ledger • Live RBAC & Concurrency Telemetry"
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
        breadcrumb="/ admin / audit"
        title="System Audit Trail, Validation Guards & Security Monitor"
        subtitle="Append-only governance ledger (Table: audit_logs) • Live RBAC & Concurrency Telemetry"
        actions={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E5F4EC] text-[#0B6B4F] border border-[#BBE2D0] text-xs font-bold">
            <ShieldCheck className="w-4 h-4" /> All Security Guards Active
          </span>
        }
      />

      <div className="grid md:grid-cols-3 gap-4">
        {[
          {
            title: 'GUARD 1 • RBAC SECURITY (TC-24 / TC-25)',
            desc: 'Unauthorized applicant/verifier calls to admin & merit endpoints rejected with HTTP 403.',
            color: 'border-rose-200 bg-rose-50/80 text-rose-900',
          },
          {
            title: 'GUARD 2 • FILE UPLOAD VALIDATION (TC-09)',
            desc: 'Disguised .exe / MZ binaries & oversized (>2 MB) uploads blocked before disk write with HTTP 400.',
            color: 'border-[#E7CE82] bg-[#FAF0CE]/60 text-[#5C4408]',
          },
          {
            title: 'GUARD 3 • CONCURRENCY LOCK (TC-18)',
            desc: 'Optimistic @Version locking on program_quotas prevents seat overselling with HTTP 409.',
            color: 'border-[#BBE2D0] bg-[#EDF8F2] text-[#0B5E43]',
          },
        ].map((g) => (
          <div key={g.title} className={`rounded-2xl border p-4 shadow-[0_8px_24px_-18px_rgba(5,29,23,0.14)] ${g.color}`}>
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
              <Lock className="w-3.5 h-3.5 shrink-0" /> {g.title}
            </div>
            <p className="text-xs opacity-85 mt-1.5 leading-relaxed">{g.desc}</p>
          </div>
        ))}
      </div>

      <DataTable
        title="Immutable System Audit Ledger"
        subtitle="Filter by actor role, search actions, and paginate across historical events"
        data={filteredLogs}
        columns={columns}
        isLoading={isLoading}
        defaultPageSize={8}
        pageSizeOptions={[8, 15, 30, 50]}
        searchPlaceholder="Filter logs by actor, action, HTTP..."
        headerExtra={
          <FilterChips
            value={roleFilter}
            onChange={setRoleFilter}
            options={[
              { value: 'ALL', label: 'All' },
              { value: 'APPLICANT', label: 'Applicant' },
              { value: 'DOC_VERIFIER', label: 'Verifier' },
              { value: 'ADMISSION_OFFICER', label: 'Officer' },
              { value: 'SUPER_ADMIN', label: 'Admin' },
              { value: 'GATEWAY', label: 'Gateway' },
            ]}
          />
        }
      />
    </motion.div>
  );
}
