import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, ArrowRight, Mail, ClipboardCheck } from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError } from '../lib/api.ts';
import { pageVariants, staggerContainer, staggerItem } from '../lib/motion.ts';
import type { CompletenessResponseModel } from '../common/models.ts';
import { SkeletonDashboard } from '../common/components/Skeleton.tsx';
import { ErrorRetryCard, FilterChips, PageHeader, StatusBadge } from '../common/components/UiPrimitives.tsx';

export function CompletenessCheckerPage() {
  const queryClient = useQueryClient();
  const [sendingEmail, setSendingEmail] = useState(false);
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'COMPLETED'>('ALL');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['applicant-completeness'],
    queryFn: () => apiFetch<CompletenessResponseModel>('/api/v1/applicant/completeness'),
  });

  const handleSendSummaryEmail = async () => {
    setSendingEmail(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/v1/applicant/notifications/email-summary', {
        method: 'POST',
      });
      toast.success(res.message);
      await queryClient.invalidateQueries({ queryKey: ['applicant-dashboard'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not send completeness email.');
    } finally {
      setSendingEmail(false);
    }
  };

  if (isLoading) {
    return <SkeletonDashboard />;
  }

  if (isError || !data) {
    return (
      <div className="space-y-4 max-w-[1400px] mx-auto">
        <PageHeader
          breadcrumb="/ applicant / completeness"
          title="Application Completeness Checker"
          subtitle="Real-time dossier readiness inspection across identity, marks, preferences & documents"
        />
        <ErrorRetryCard onRetry={() => refetch()} />
      </div>
    );
  }

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (data.percentage / 100) * circumference;

  const visibleItems = data.items.filter((item) => {
    if (filter === 'COMPLETED') return item.completed;
    if (filter === 'PENDING') return !item.completed;
    return true;
  });

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-4 max-w-[1400px] mx-auto"
    >
      <PageHeader
        breadcrumb="/ applicant / completeness"
        title="Application Completeness Checker"
        subtitle="Real-time dossier readiness inspection across identity, marks, preferences & documents"
        badge={
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold border ${
              data.percentage === 100
                ? 'bg-[#E5F4EC] text-[#0B6B4F] border-[#BBE2D0]'
                : 'bg-[#FAF0CE] text-[#7A5B10] border-[#E7CE82]'
            }`}
          >
            {data.percentage}% Complete • {data.status_label}
          </span>
        }
        actions={
          <button
            type="button"
            disabled={sendingEmail}
            onClick={handleSendSummaryEmail}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0B3D2E] to-[#11634A] hover:brightness-110 text-white text-xs font-bold disabled:opacity-60 transition-all shadow-sm"
          >
            <Mail className="w-3.5 h-3.5 text-[#E5C158]" />
            {sendingEmail ? 'Sending Email...' : 'Email Summary Alert'}
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Dark Forest Emerald Readiness Ring Card */}
        <div
          className="lg:col-span-4 rounded-2xl p-6 text-white flex flex-col items-center text-center space-y-4 border border-[#164B3B] shadow-[0_20px_40px_-20px_rgba(4,24,19,0.52)]"
          style={{
            background:
              'radial-gradient(ellipse 80% 55% at 20% 10%, rgba(16,185,129,0.18) 0%, transparent 65%), linear-gradient(155deg, #06251D 0%, #072E23 55%, #041914 100%)',
          }}
        >
          <div className="relative w-36 h-36">
            <svg viewBox="0 0 124 124" className="w-full h-full -rotate-90">
              <circle cx="62" cy="62" r={radius} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="10" />
              <motion.circle
                cx="62"
                cy="62"
                r={radius}
                fill="none"
                stroke={data.percentage === 100 ? '#10B981' : '#E5C158'}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: dashOffset }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-extrabold font-mono text-white tabular-nums">{data.percentage}%</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#98B9AC]">
                {data.completed_count}/{data.total_count} Gates
              </span>
            </div>
          </div>

          <div className="space-y-1.5 w-full">
            <div className="text-sm font-extrabold text-white flex items-center justify-center gap-1.5">
              <ClipboardCheck className="w-4 h-4 text-[#E5C158]" />
              {data.status_label}
            </div>
            {data.application_no && (
              <div className="flex items-center justify-center gap-2 text-xs text-[#C7DDD4]">
                <span className="font-mono font-bold">{data.application_no}</span>
                {data.application_status && <StatusBadge status={data.application_status} />}
              </div>
            )}
            <p className="text-[11.5px] text-[#98B9AC] leading-relaxed">
              {data.percentage === 100
                ? 'Your application meets all institutional gates and has been submitted.'
                : data.ready_to_submit
                ? 'All profile and document requirements are satisfied. Lock your declaration in Step 4.'
                : 'Resolve the highlighted pending items on the right before final submission.'}
            </p>
          </div>

          <Link
            to="/applicant/apply"
            className="w-full py-2.5 rounded-xl bg-gradient-to-b from-[#F2D678] via-[#E4BC49] to-[#D1A026] hover:brightness-105 text-[#06211A] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm transition-all"
          >
            Open 4-Step Application <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Interactive Gate Checklist */}
        <div className="lg:col-span-8 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white border border-[#DFEAE4] px-4 py-3 shadow-[0_8px_24px_-18px_rgba(5,29,23,0.14)]">
            <div className="text-xs font-bold text-[#08211A]">
              Inspection Gates ({visibleItems.length} shown)
            </div>
            <FilterChips
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'ALL', label: `All (${data.items.length})` },
                { value: 'PENDING', label: `Pending (${data.items.filter((i) => !i.completed).length})` },
                { value: 'COMPLETED', label: `Completed (${data.items.filter((i) => i.completed).length})` },
              ]}
            />
          </div>

          <motion.div
            key={filter}
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            className="space-y-2.5"
          >
            {visibleItems.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#DFEAE4] p-8 text-center text-xs text-[#647E74]">
                No items in this filter view.
              </div>
            ) : (
              visibleItems.map((item) => (
                <motion.div
                  key={item.id}
                  variants={staggerItem}
                  whileHover={{ y: -2 }}
                  className={`rounded-2xl bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border shadow-[0_8px_24px_-18px_rgba(5,29,23,0.14)] transition-all ${
                    item.completed ? 'border-[#C1E4D2]' : 'border-[#E7CE82]'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 border ${
                        item.completed
                          ? 'bg-[#E5F4EC] text-[#0B7A57] border-[#BBE2D0]'
                          : 'bg-[#FAF0CE] text-[#9A7214] border-[#E7CE82]'
                      }`}
                    >
                      {item.completed ? <CheckCircle2 className="w-4.5 h-4.5" /> : <AlertCircle className="w-4.5 h-4.5" />}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs sm:text-[13px] font-extrabold text-[#08211A]">{item.title}</div>
                      <div className="text-[11px] text-[#647E74] leading-snug">{item.description}</div>
                      {item.missing_fields.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {item.missing_fields.map((mf) => (
                            <span
                              key={mf}
                              className="px-2 py-0.5 rounded-full bg-[#FAF0CE] text-[#7A5B10] border border-[#E7CE82] text-[10px] font-bold"
                            >
                              Missing: {mf}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {!item.completed && (
                    <Link
                      to={item.action_path}
                      className="inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#0B3D2E] to-[#11634A] hover:brightness-110 text-[11px] font-bold text-white shrink-0 transition-all"
                    >
                      {item.action_label} <ArrowRight className="w-3 h-3 text-[#E5C158]" />
                    </Link>
                  )}
                </motion.div>
              ))
            )}
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
