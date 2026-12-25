import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Bell,
  Award,
  FileCheck2,
  Clock,
  ArrowRight,
  AlertTriangle,
  FileText,
  GraduationCap,
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { pageVariants } from '../lib/motion.ts';
import { paginateList, type ApplicantDashboardModel } from '../common/models.ts';
import { SkeletonDashboard } from '../common/components/Skeleton.tsx';
import { Pagination } from '../common/components/Pagination.tsx';
import { ErrorRetryCard, StatusBadge } from '../common/components/UiPrimitives.tsx';
import {
  FunnelBarList,
  GroupedIntakeBarChart,
  InsightsBannerRow,
  QuotaDonutCard,
  SparkKpiCard,
} from '../components/SuiteDashboardPrimitives.tsx';

export function ApplicantDashboardPage() {
  const [notifPage, setNotifPage] = useState(0);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['applicant-dashboard'],
    queryFn: () => apiFetch<ApplicantDashboardModel>('/api/v1/applicant/dashboard'),
  });

  if (isLoading) {
    return <SkeletonDashboard />;
  }

  if (isError) {
    return (
      <div className="space-y-4 max-w-[1440px] mx-auto">
        <ErrorRetryCard
          title="Unable to load your dashboard"
          message="Could not fetch your live application profile right now. Please try again."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const app = data?.application;
  const profile = data?.profile;
  const activeAlloc = data?.allocations?.[0];
  const docs = data?.documents ?? [];
  const verifiedDocs = docs.filter((d) => d.verify_status === 'VERIFIED').length;
  const pendingDocs = docs.filter((d) => d.verify_status === 'PENDING').length;
  const queryDocs = docs.filter((d) => d.verify_status === 'QUERY_RAISED');
  const paidPayment = (data?.payments ?? []).find(
    (p) => p.status === 'VERIFIED' && p.fee_type !== 'APPLICATION_FEE'
  );
  const appFeePaid = (data?.payments ?? []).some(
    (p) => p.status === 'VERIFIED' && p.fee_type === 'APPLICATION_FEE'
  );

  const requiredDocsCount = profile?.category && profile.category !== 'UNRESERVED' ? 6 : 5;
  const missingDocsCount = Math.max(0, requiredDocsCount - docs.length);
  const docPct = requiredDocsCount > 0 ? Math.round((verifiedDocs / requiredDocsCount) * 100) : 0;

  let countdownLabel = 'Pending';
  if (paidPayment) countdownLabel = 'Confirmed';
  else if (activeAlloc?.status === 'EXPIRED') countdownLabel = 'Expired';
  else if (activeAlloc?.expires_at) {
    const msLeft = new Date(activeAlloc.expires_at).getTime() - Date.now();
    countdownLabel = msLeft <= 0 ? 'Expired' : `${Math.ceil(msLeft / 3600000)}h left`;
  }

  let completedStage = 0;
  if (app?.status === 'DRAFT') completedStage = 1;
  else if (app?.status === 'SUBMITTED' || app?.status === 'DOC_PENDING' || app?.status === 'QUERY_RAISED') completedStage = 2;
  else if (app?.status === 'VERIFIED') completedStage = app.merit_rank ? 4 : 3;
  else if (app?.status === 'SEAT_ALLOTTED' || app?.status === 'WAITLISTED') completedStage = 5;
  else if (app?.status === 'ENROLLED') completedStage = 7;
  if (paidPayment && completedStage < 6) completedStage = 6;

  const progressSteps = [
    { label: 'Draft', count: completedStage >= 1 ? 1 : 0, pctOfBase: completedStage >= 1 ? 100 : 0, icon: FileText, gradient: 'bg-gradient-to-r from-[#043628] to-[#0A5E46]' },
    { label: 'Submitted', count: completedStage >= 2 ? 1 : 0, pctOfBase: completedStage >= 2 ? 100 : 0, icon: ShieldCheck, gradient: 'bg-gradient-to-r from-[#064E3B] to-[#0B7756]' },
    { label: 'Verified', count: completedStage >= 3 ? 1 : 0, pctOfBase: completedStage >= 3 ? 100 : 0, icon: FileCheck2, gradient: 'bg-gradient-to-r from-[#0B6B4F] to-[#11966B]' },
    { label: 'Merit', count: completedStage >= 4 ? 1 : 0, pctOfBase: completedStage >= 4 ? 100 : 0, icon: Award, gradient: 'bg-gradient-to-r from-[#0F8460] to-[#19A978]' },
    { label: 'Allotted', count: completedStage >= 5 ? 1 : 0, pctOfBase: completedStage >= 5 ? 100 : 0, icon: GraduationCap, gradient: 'bg-gradient-to-r from-[#139168] to-[#22B583]' },
    { label: 'Fee Paid', count: completedStage >= 6 ? 1 : 0, pctOfBase: completedStage >= 6 ? 100 : 0, icon: CreditCard, gradient: 'bg-gradient-to-r from-[#B89029] to-[#E2BE5B]', isGold: true },
  ];

  const academicBars = profile
    ? [
        { label: 'Class X', primary: Math.round(profile.board_x_pct), secondary: 60 },
        { label: 'Class XII', primary: Math.round(profile.board_xii_pct), secondary: 60 },
        { label: 'Core %', primary: Math.round(profile.board_xii_core_pct), secondary: 60 },
        { label: 'Entrance', primary: Math.round(profile.entrance_pct), secondary: app?.composite_score ? Math.round(app.composite_score) : 0 },
      ]
    : [];

  const docSlices = [
    { label: 'Verified', value: verifiedDocs, color: '#0B6B4F' },
    { label: 'Pending', value: pendingDocs, color: '#C69F3D' },
    { label: 'Query', value: queryDocs.length, color: '#E11D48' },
    { label: 'Missing', value: missingDocsCount, color: '#9DB8AC' },
  ];

  const nextActionTo = paidPayment
    ? '/applicant/payments'
    : activeAlloc && (activeAlloc.status === 'OFFERED' || activeAlloc.status === 'CONFIRMED')
    ? '/applicant/payments'
    : '/applicant/apply';
  const nextActionLabel = paidPayment
    ? 'Download Offer Letter'
    : activeAlloc && (activeAlloc.status === 'OFFERED' || activeAlloc.status === 'CONFIRMED')
    ? 'Accept & Pay Fee'
    : app?.status === 'QUERY_RAISED'
    ? 'Resolve Query'
    : 'Continue Form';

  const pagedNotifs = paginateList(data?.notifications ?? [], notifPage, 3);

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-5"
    >
      {/* Title Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-[1.75rem] font-extrabold text-[#061F18] tracking-tight leading-tight">
              Welcome, {profile?.full_name ?? 'Applicant'}
            </h1>
            {app && <StatusBadge status={app.status} />}
          </div>
          <p className="text-xs sm:text-[13px] text-[#5D766D] mt-0.5">
            Application No: <strong className="font-mono text-[#08211A]">{app?.application_no ?? 'Not Started'}</strong> • {data?.cycle?.year_label ?? 'AY 2027-28'}
            {data?.cycle?.open_date && data?.cycle?.close_date
              ? ` • Window: ${data.cycle.open_date} to ${data.cycle.close_date}`
              : ''}
          </p>
        </div>

        <Link
          to={nextActionTo}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold shrink-0"
        >
          {nextActionLabel} <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {queryDocs.length > 0 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 space-y-1">
            <div className="font-bold">Action Required: Faculty Verifier raised a document query</div>
            {queryDocs.map((qd) => (
              <div key={qd.doc_id}>
                • <strong>{qd.doc_type}</strong>: {qd.verifier_remarks}
              </div>
            ))}
            <Link to="/applicant/apply" className="inline-block font-bold text-amber-800 underline mt-1">
              Open Document Vault to Re-upload →
            </Link>
          </div>
        </div>
      )}

      {/* Row 1: 4 Carbon-Copy Sparkline KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SparkKpiCard
          label={`Merit Rank (${profile?.category ?? 'GEN'})`}
          value={app?.merit_rank ? `#${app.merit_rank}` : 'Pending'}
          badgeText={app?.composite_score !== null && app?.composite_score !== undefined ? `${app.composite_score} pts` : 'Awaiting'}
          badgeTone="emerald"
          subCaption="40% Class XII + 60% Entrance"
          icon={Award}
          tone="emerald"
          sparkValues={[
            profile?.board_x_pct ?? 10,
            profile?.board_xii_pct ?? 15,
            profile?.entrance_pct ?? 18,
            app?.composite_score ?? 20,
          ]}
        />
        <SparkKpiCard
          label="Allotted Program"
          value={activeAlloc ? activeAlloc.program_code : app?.pref1_code ?? 'None'}
          badgeText={activeAlloc ? activeAlloc.status : 'Pref #1'}
          badgeTone={activeAlloc ? 'emerald' : 'neutral'}
          subCaption={activeAlloc ? `Quota: ${activeAlloc.quota_category}` : 'Primary preference'}
          icon={GraduationCap}
          tone="emerald"
          sparkValues={[20, 35, 50, completedStage * 14]}
        />
        <SparkKpiCard
          label="Document Vault"
          value={`${verifiedDocs} / ${requiredDocsCount}`}
          badgeText={`${docPct}% Done`}
          badgeTone={docPct === 100 ? 'emerald' : 'gold'}
          subCaption={queryDocs.length > 0 ? `${queryDocs.length} query raised` : `${pendingDocs} under review`}
          icon={FileCheck2}
          tone="gold"
          sparkValues={[0, Math.max(1, docs.length), Math.max(1, verifiedDocs + pendingDocs), verifiedDocs]}
        />
        <SparkKpiCard
          label="Seat Lock & Fees"
          value={countdownLabel}
          badgeText={paidPayment ? 'Paid' : appFeePaid ? 'App Fee Paid' : 'Unpaid'}
          badgeTone={paidPayment ? 'emerald' : 'gold'}
          subCaption="72-hour confirmation SLA"
          icon={Clock}
          tone="emerald"
          sparkValues={[10, appFeePaid ? 45 : 15, activeAlloc ? 70 : 25, paidPayment ? 100 : 30]}
        />
      </div>

      {/* Row 2: 3-Column Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-5">
          <FunnelBarList
            title="Admission Lifecycle"
            subtitle="Your live step-by-step progress"
            actionLabel="Completeness"
            actionTo="/applicant/completeness"
            steps={progressSteps}
            summaryText={`Stage ${Math.max(1, completedStage)} of 7 • ${app?.status ?? 'DRAFT'} status`}
          />
        </div>

        <div className="lg:col-span-4">
          <GroupedIntakeBarChart
            title="Academic Credentials"
            subtitle="Your scores vs. benchmark %"
            primaryLabel="Your Score"
            secondaryLabel="Ref / Score"
            data={academicBars}
            valueSuffix="%"
          />
        </div>

        <div className="lg:col-span-3">
          <QuotaDonutCard
            title="Document Status"
            subtitle="Mandatory credentials checklist"
            slices={docSlices}
            centerValue={`${verifiedDocs}/${requiredDocsCount}`}
            centerLabel="Verified Docs"
            utilizationLabel="Verification progress"
            utilizationPct={docPct}
          />
        </div>
      </div>

      {/* Row 3: Insights + Dark Forest Next-Step Banner */}
      <InsightsBannerRow
        insights={[
          {
            icon: Sparkles,
            tone: 'emerald',
            content: (
              <span>
                Your profile is <strong>{Math.round(((completedStage) / 7) * 100)}%</strong> through the 7-gate admission lifecycle.
              </span>
            ),
          },
          {
            icon: CheckCircle2,
            tone: 'gold',
            content: (
              <span>
                <strong>{verifiedDocs}</strong> of <strong>{requiredDocsCount}</strong> required documents verified by faculty.
              </span>
            ),
          },
          {
            icon: CreditCard,
            tone: 'emerald',
            content: (
              <span>
                {paidPayment
                  ? 'Admission fee verified — download your QR Offer Letter now.'
                  : appFeePaid
                  ? 'Application fee paid. Track allotment & tuition step.'
                  : 'Complete your form and pay ₹1,000 application fee to submit.'}
              </span>
            ),
          },
        ]}
        bannerTitle={paidPayment ? 'Offer Ready!' : 'Next Admission Step'}
        bannerSubtitle={
          paidPayment
            ? 'Download your official PDF letter & QR Student ID.'
            : 'Complete pending form, upload, or fee steps.'
        }
        primaryActionLabel={nextActionLabel}
        primaryActionTo={nextActionTo}
        secondaryActionLabel="Helpdesk"
        secondaryActionTo="/helpdesk"
      />

      {/* Row 4: Preferences Table + Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 glass-panel rounded-2xl p-4 sm:p-5">
          <h3 className="text-sm font-extrabold text-[#08211A] mb-3">
            Program Preferences &amp; Allotment Status
          </h3>
          {app ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCE7E1] text-[#647E74] uppercase text-[10px]">
                    <th className="py-2">Pref</th>
                    <th className="py-2">Program</th>
                    <th className="py-2">Merit</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EFEA]">
                  {[
                    { num: '#1', code: app.pref1_code, title: app.pref1_title },
                    app.pref2_code ? { num: '#2', code: app.pref2_code, title: app.pref2_title } : null,
                    app.pref3_code ? { num: '#3', code: app.pref3_code, title: app.pref3_title } : null,
                  ]
                    .filter((x): x is { num: string; code: string; title: string | null } => Boolean(x))
                    .map((pref) => {
                      const isAllotted = activeAlloc?.program_code === pref.code;
                      return (
                        <tr key={pref.num} className="hover:bg-[#F5F9F6]">
                          <td className="py-2.5 font-mono font-bold text-[#0B6B4F]">{pref.num}</td>
                          <td className="py-2.5 font-semibold text-[#08211A]">
                            {pref.title} <span className="text-[#738B82] font-mono">({pref.code})</span>
                          </td>
                          <td className="py-2.5 font-mono">{app.composite_score ?? '—'}</td>
                          <td className="py-2.5">
                            <StatusBadge status={isAllotted ? activeAlloc.status : app.status} />
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-slate-500">
              No application draft created yet.{' '}
              <Link to="/applicant/apply" className="text-[#0B6B4F] font-bold underline">
                Start 4-Step Application
              </Link>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 glass-panel rounded-2xl overflow-hidden flex flex-col justify-between">
          <div className="p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-extrabold text-[#08211A]">Recent Notifications</h3>
              <Bell className="w-4 h-4 text-[#0B6B4F]" />
            </div>
            <div className="space-y-2">
              {pagedNotifs.items.length === 0 ? (
                <div className="text-xs text-slate-400 py-6 text-center">No notifications yet.</div>
              ) : (
                pagedNotifs.items.map((n) => (
                  <div key={n.notif_id} className="p-2.5 interactive-tile">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-[#08211A] truncate">{n.subject}</div>
                      <span className="text-[10px] font-mono text-[#738B82] shrink-0">
                        {new Date(n.sent_at).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#4E645D] mt-0.5 leading-snug">{n.message}</div>
                  </div>
                ))
              )}
            </div>
          </div>
          {(data?.notifications?.length ?? 0) > 3 && (
            <Pagination
              pageIndex={pagedNotifs.pageIndex}
              pageSize={pagedNotifs.pageSize}
              totalItems={pagedNotifs.totalItems}
              onPageChange={setNotifPage}
            />
          )}
        </div>
      </div>
    </motion.div>
  );
}
