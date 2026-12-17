import { motion } from 'framer-motion';
import { Check, Clock } from 'lucide-react';
import { SEVEN_STAGES } from '../../shared/types.ts';

export function SevenStageTracker({
  applicationStatus,
  hasMeritRank,
  hasPaidFee,
}: {
  applicationStatus?: string | null;
  hasMeritRank?: boolean;
  hasPaidFee?: boolean;
}) {
  let completedStep = 0;
  if (applicationStatus === 'DRAFT') completedStep = 1;
  else if (
    applicationStatus === 'SUBMITTED' ||
    applicationStatus === 'DOC_PENDING' ||
    applicationStatus === 'QUERY_RAISED'
  ) {
    completedStep = 2;
  } else if (applicationStatus === 'VERIFIED') {
    completedStep = hasMeritRank ? 4 : 3;
  } else if (applicationStatus === 'SEAT_ALLOTTED' || applicationStatus === 'WAITLISTED') {
    completedStep = 5;
  } else if (applicationStatus === 'ENROLLED') {
    completedStep = 7;
  }
  if (hasPaidFee && completedStep < 6) completedStep = 6;

  const progressPct = Math.min(100, Math.round(((Math.max(1, completedStep) - 1) / 6) * 100));

  return (
    <div className="bg-white rounded-2xl border border-teal-900/10 p-4 sm:p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Live Application Lifecycle Tracker
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time progression across all 7 institutional admission gates
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-200">
          Stage {Math.max(1, completedStep)} of 7
        </span>
      </div>

      <div className="relative pt-2 pb-1">
        {/* Background track */}
        <div className="hidden md:block absolute top-6 left-6 right-6 h-1 bg-slate-100 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-emerald-500 to-teal-600 rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3 relative z-10">
          {SEVEN_STAGES.map((stage) => {
            const isDone = stage.step <= completedStep;
            const isCurrent = stage.step === completedStep + 1;
            return (
              <motion.div
                key={stage.key}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: stage.step * 0.04 }}
                className="flex flex-col items-center text-center"
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-colors ${
                    isDone
                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm shadow-emerald-200'
                      : isCurrent
                      ? 'bg-teal-600 border-teal-200 text-white ring-4 ring-teal-100'
                      : 'bg-white border-slate-200 text-slate-400'
                  }`}
                >
                  {isDone ? (
                    <Check className="w-4 h-4" />
                  ) : isCurrent ? (
                    <Clock className="w-3.5 h-3.5 animate-pulse" />
                  ) : (
                    stage.step
                  )}
                </div>
                <span
                  className={`mt-2 text-[11px] font-semibold leading-tight ${
                    isDone ? 'text-slate-800' : isCurrent ? 'text-teal-700' : 'text-slate-400'
                  }`}
                >
                  {stage.label}
                </span>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
