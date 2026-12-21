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
import { PageHeader, StatusBadge } from '../common/components/UiPrimitives.tsx';

export function CompletenessCheckerPage() {
  const queryClient = useQueryClient();
  const [sendingEmail, setSendingEmail] = useState(false);

  const { data, isLoading } = useQuery({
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

  if (isLoading || !data) {
    return <SkeletonDashboard />;
  }

  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (data.percentage / 100) * circumference;

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-4"
    >
      <PageHeader
        title="Application Completeness Checker"
        subtitle="Real-time dossier readiness inspection across identity, marks, preferences & documents"
        badge={
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold border ${
              data.percentage === 100
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'glass-pill text-blue-700'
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
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold disabled:opacity-60 transition-transform active:scale-95"
          >
            <Mail className="w-3.5 h-3.5" />
            {sendingEmail ? 'Sending Email...' : 'Email Summary Alert'}
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-4 glass-panel rounded-2xl p-5 flex flex-col items-center text-center space-y-4">
          <div className="relative w-32 h-32">
            <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90">
              <circle cx="56" cy="56" r={radius} fill="none" stroke="#DBEAFE" strokeWidth="10" />
              <motion.circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke={data.percentage === 100 ? '#10B981' : '#2563EB'}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: dashOffset }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-extrabold font-mono text-slate-900">{data.percentage}%</span>
              <span className="text-[10px] font-bold uppercase text-slate-500">
                {data.completed_count}/{data.total_count} Gates
              </span>
            </div>
          </div>

          <div className="space-y-1.5 w-full">
            <div className="text-sm font-bold text-slate-900 flex items-center justify-center gap-1.5">
              <ClipboardCheck className="w-4 h-4 text-blue-600" />
              {data.status_label}
            </div>
            {data.application_no && (
              <div className="flex items-center justify-center gap-2 text-xs text-slate-600">
                <span className="font-mono font-bold">{data.application_no}</span>
                {data.application_status && <StatusBadge status={data.application_status} />}
              </div>
            )}
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {data.percentage === 100
                ? 'Your application meets all institutional gates and has been submitted.'
                : data.ready_to_submit
                ? 'All profile and document requirements are satisfied. Lock your declaration in Step 4.'
                : 'Resolve the highlighted pending items on the right before final submission.'}
            </p>
          </div>

          <Link
            to="/applicant/apply"
            className="w-full py-2.5 rounded-xl glass-btn-primary text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            Open 4-Step Application <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="lg:col-span-8 space-y-2.5"
        >
          {data.items.map((item) => (
            <motion.div
              key={item.id}
              variants={staggerItem}
              className={`glass-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border ${
                item.completed ? 'border-emerald-200/80' : 'border-amber-200/80'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    item.completed ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {item.completed ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-bold text-slate-900">{item.title}</div>
                  <div className="text-[11px] text-slate-600">{item.description}</div>
                  {item.missing_fields.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {item.missing_fields.map((mf) => (
                        <span
                          key={mf}
                          className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold"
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
                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl glass-pill text-[11px] font-bold text-blue-700 hover:bg-white shrink-0 transition-colors"
                >
                  {item.action_label} <ArrowRight className="w-3 h-3" />
                </Link>
              )}
            </motion.div>
          ))}
        </motion.div>
      </div>
    </motion.div>
  );
}
