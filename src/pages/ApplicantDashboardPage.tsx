import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Bell, Award, FileCheck2, Clock, ArrowRight, AlertTriangle } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { pageVariants, staggerContainer } from '../lib/motion.ts';
import { SevenStageTracker } from '../components/SevenStageTracker.tsx';
import { paginateList, type ApplicantDashboardModel } from '../common/models.ts';
import { SkeletonDashboard } from '../common/components/Skeleton.tsx';
import { Pagination } from '../common/components/Pagination.tsx';
import { ScoreBarChart } from '../common/components/Charts.tsx';
import { KpiCard, PageHeader, StatusBadge } from '../common/components/UiPrimitives.tsx';

export function ApplicantDashboardPage() {
  const [notifPage, setNotifPage] = useState(0);
  const { data, isLoading } = useQuery({
    queryKey: ['applicant-dashboard'],
    queryFn: () => apiFetch<ApplicantDashboardModel>('/api/v1/applicant/dashboard'),
  });

  if (isLoading) {
    return <SkeletonDashboard />;
  }

  const app = data?.application;
  const activeAlloc = data?.allocations?.[0];
  const verifiedDocs = (data?.documents ?? []).filter((d) => d.verify_status === 'VERIFIED').length;
  const totalDocs = (data?.documents ?? []).length;
  const queryDocs = (data?.documents ?? []).filter((d) => d.verify_status === 'QUERY_RAISED');
  const paidPayment = (data?.payments ?? []).find(
    (p) => p.status === 'VERIFIED' && p.fee_type !== 'APPLICATION_FEE'
  );

  const requiredDocsCount =
    data?.profile?.category && data.profile.category !== 'UNRESERVED' ? 6 : 5;

  let countdownLabel = 'Pending';
  if (paidPayment) countdownLabel = 'Confirmed';
  else if (activeAlloc?.status === 'EXPIRED') countdownLabel = 'Expired';
  else if (activeAlloc?.expires_at) {
    const msLeft = new Date(activeAlloc.expires_at).getTime() - Date.now();
    countdownLabel = msLeft <= 0 ? 'Expired' : `${Math.ceil(msLeft / 3600000)}h left`;
  }

  const pagedNotifs = paginateList(data?.notifications ?? [], notifPage, 3);

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-4"
    >
      <PageHeader
        title={`Welcome back, ${data?.profile?.full_name ?? 'Applicant'}`}
        subtitle={`Application No: ${app?.application_no ?? 'Not Started'} • ${data?.cycle?.year_label ?? 'AY 2027-28'}`}
        badge={app ? <StatusBadge status={app.status} /> : undefined}
        actions={
          <>
            {activeAlloc && (activeAlloc.status === 'OFFERED' || activeAlloc.status === 'CONFIRMED') && !paidPayment && (
              <Link
                to="/applicant/payments"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-500/30"
              >
                SEAT ALLOTTED ({activeAlloc.program_code}) • Accept &amp; Pay Fee
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
            {paidPayment && (
              <Link
                to="/applicant/payments"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold"
              >
                Download Offer Letter &amp; QR ID
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
            {(!app || app.status === 'DRAFT' || app.status === 'QUERY_RAISED') && (
              <Link
                to="/applicant/apply"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold"
              >
                {app?.status === 'QUERY_RAISED' ? 'Resolve Document Query' : 'Continue 4-Step Application'}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </>
        }
      />

      {queryDocs.length > 0 && (
        <div className="rounded-2xl bg-amber-50/85 backdrop-blur-md border border-amber-200 p-4 flex items-start gap-3 shadow-sm">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 space-y-1">
            <div className="font-bold">Action Required: Faculty Verifier raised a document re-upload query</div>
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

      <SevenStageTracker
        applicationStatus={app?.status}
        hasMeritRank={Boolean(app?.merit_rank)}
        hasPaidFee={Boolean(paidPayment)}
      />

      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-stretch"
      >
        <KpiCard
          label={`Merit Rank (${data?.profile?.category ?? 'GEN'})`}
          value={app?.merit_rank ? `#${app.merit_rank}` : 'Pending'}
          sub={
            app?.composite_score !== null && app?.composite_score !== undefined
              ? `Score: ${app.composite_score}`
              : 'Score: Pending'
          }
          icon={Award}
          accent="blue"
        />
        <KpiCard
          label="Allotted Program"
          value={activeAlloc ? activeAlloc.program_code : app?.pref1_code ?? 'None'}
          sub={activeAlloc ? `${activeAlloc.status} (${activeAlloc.quota_category})` : 'Pref #1 Selected'}
          icon={Award}
          accent="emerald"
        />
        <KpiCard
          label="Document Status"
          value={`${verifiedDocs} / ${Math.max(totalDocs, requiredDocsCount)}`}
          sub={
            app?.status === 'VERIFIED' || app?.status === 'SEAT_ALLOTTED' || app?.status === 'ENROLLED'
              ? 'Faculty Verified'
              : 'Under Scrutiny'
          }
          icon={FileCheck2}
          accent="violet"
        />
        <KpiCard
          label="Seat Lock Window"
          value={countdownLabel}
          sub="72-hour confirmation SLA"
          icon={Clock}
          accent="amber"
        />
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 flex flex-col gap-4">
          {data?.profile && (
            <ScoreBarChart
              title="Academic Credentials & Merit Score Profile"
              subtitle="Class X, Class XII, Core Stream & Entrance Percentile"
              items={[
                { label: `Class X (${data.profile.board_x_name})`, value: data.profile.board_x_pct, color: '#2563EB' },
                { label: `Class XII (${data.profile.board_xii_name})`, value: data.profile.board_xii_pct, color: '#0EA5E9' },
                { label: `Class XII Core (${data.profile.stream})`, value: data.profile.board_xii_core_pct, color: '#7C3AED' },
                { label: `${data.profile.entrance_exam}`, value: data.profile.entrance_pct, hint: '%ile', color: '#F59E0B' },
                ...(app?.composite_score !== null && app?.composite_score !== undefined
                  ? [{ label: 'Composite Merit Score', value: app.composite_score, hint: 'pts', color: '#10B981' }]
                  : []),
              ]}
            />
          )}

          <div className="glass-panel rounded-2xl p-4 flex-1">
            <h3 className="text-sm font-bold text-slate-900 mb-2">Program Preferences &amp; Allotment Status</h3>
            {app ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-blue-100 text-slate-500 uppercase text-[10px]">
                      <th className="py-1.5">Pref</th>
                      <th className="py-1.5">Program</th>
                      <th className="py-1.5">Merit</th>
                      <th className="py-1.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-blue-100/60">
                    {[
                      { num: '#1', code: app.pref1_code, title: app.pref1_title },
                      app.pref2_code ? { num: '#2', code: app.pref2_code, title: app.pref2_title } : null,
                      app.pref3_code ? { num: '#3', code: app.pref3_code, title: app.pref3_title } : null,
                    ]
                      .filter((x): x is { num: string; code: string; title: string | null } => Boolean(x))
                      .map((pref) => {
                        const isAllotted = activeAlloc?.program_code === pref.code;
                        return (
                          <tr key={pref.num}>
                            <td className="py-2 font-mono font-bold text-slate-600">{pref.num}</td>
                            <td className="py-2 font-semibold text-slate-900">
                              {pref.title} <span className="text-slate-400 font-mono">({pref.code})</span>
                            </td>
                            <td className="py-2 font-mono">{app.composite_score ?? '—'}</td>
                            <td className="py-2">
                              <StatusBadge status={isAllotted ? activeAlloc.status : app.status} />
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-4 text-center text-xs text-slate-500">
                No application draft created yet.{' '}
                <Link to="/applicant/apply" className="text-blue-700 font-bold underline">
                  Start Application
                </Link>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          {data?.profile && (
            <div className="glass-panel rounded-2xl p-4">
              <h3 className="text-sm font-bold text-slate-900 mb-2.5">Applicant Profile Summary</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 interactive-tile">
                  <div className="text-[10px] uppercase text-slate-400 font-bold">DOB / Gender</div>
                  <div className="font-semibold text-slate-800 mt-0.5 truncate">
                    {data.profile.dob} • {data.profile.gender}
                  </div>
                </div>
                <div className="p-2.5 interactive-tile">
                  <div className="text-[10px] uppercase text-slate-400 font-bold">Category</div>
                  <div className="font-semibold text-slate-800 mt-0.5">{data.profile.category}</div>
                </div>
                <div className="p-2.5 interactive-tile">
                  <div className="text-[10px] uppercase text-slate-400 font-bold">Phone / Guardian</div>
                  <div className="font-semibold text-slate-800 mt-0.5 truncate">
                    {data.profile.phone || '—'} • {data.profile.guardian_name || '—'}
                  </div>
                </div>
                <div className="p-2.5 interactive-tile">
                  <div className="text-[10px] uppercase text-slate-400 font-bold">Address</div>
                  <div className="font-semibold text-slate-800 mt-0.5 truncate">
                    {data.profile.address || '—'}
                  </div>
                </div>
                <div className="p-2.5 interactive-tile">
                  <div className="text-[10px] uppercase text-slate-400 font-bold">Class X ({data.profile.board_x_name})</div>
                  <div className="font-mono font-bold text-slate-900 mt-0.5">{data.profile.board_x_pct}%</div>
                </div>
                <div className="p-2.5 interactive-tile">
                  <div className="text-[10px] uppercase text-slate-400 font-bold">
                    Class XII ({data.profile.board_xii_name} • {data.profile.stream})
                  </div>
                  <div className="font-mono font-bold text-slate-900 mt-0.5">
                    {data.profile.board_xii_pct}% (Core: {data.profile.board_xii_core_pct}%)
                  </div>
                </div>
                <div className="p-2.5 interactive-tile">
                  <div className="text-[10px] uppercase text-slate-400 font-bold">{data.profile.entrance_exam}</div>
                  <div className="font-mono font-bold text-blue-700 mt-0.5 truncate">
                    {data.profile.entrance_pct}%ile
                    {data.profile.entrance_roll_no ? ` • ${data.profile.entrance_roll_no}` : ''}
                    {data.profile.all_india_rank ? ` • AIR #${data.profile.all_india_rank}` : ''}
                  </div>
                </div>
                <div className="p-2.5 interactive-tile">
                  <div className="text-[10px] uppercase text-slate-400 font-bold">DPDP Consent</div>
                  <div className="font-semibold text-slate-800 mt-0.5 truncate">
                    {data.profile.dpdp_consent ? 'Accepted' : 'Pending'}
                    {app?.submitted_at ? ` • ${new Date(app.submitted_at).toLocaleDateString()}` : ''}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="glass-panel rounded-2xl overflow-hidden flex-1 flex flex-col justify-between">
            <div className="p-4">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-sm font-bold text-slate-900">Recent System Notifications</h3>
                <Bell className="w-4 h-4 text-blue-600" />
              </div>
              <div className="space-y-2">
                {pagedNotifs.items.length === 0 ? (
                  <div className="text-xs text-slate-400 py-4 text-center">No notifications yet.</div>
                ) : (
                  pagedNotifs.items.map((n) => (
                    <div key={n.notif_id} className="p-2.5 rounded-xl glass-pill">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-bold text-slate-800 truncate">{n.subject}</div>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          {new Date(n.sent_at).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5 leading-snug">{n.message}</div>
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
      </div>
    </motion.div>
  );
}
