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
    <div className="glass-panel rounded-2xl p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Live Application Lifecycle Tracker
          </h3>
          <span className="text-[11px] text-slate-500">
            • 7 Institutional Admission Gates
          </span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 border border-teal-200 text-teal-800">
          Stage {Math.max(1, completedStep)} of 7
        </span>
      </div>

      <div className="relative pt-1 pb-0.5">
        {/* Background track */}
        <div className="hidden md:block absolute top-4 left-6 right-6 h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-emerald-500 via-teal-600 to-amber-500 rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5 relative z-10">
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
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold border-2 transition-colors ${
                    isDone
                      ? 'bg-gradient-to-br from-emerald-500 to-teal-500 border-white text-white shadow-md shadow-emerald-500/30'
                      : isCurrent
                      ? 'bg-gradient-to-br from-teal-600 to-[#071A1F] border-white text-amber-300 ring-4 ring-teal-200/80 shadow-md shadow-teal-600/35'
                      : 'bg-white border-slate-200 text-slate-400'
                  }`}
                >
                  {isDone ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : isCurrent ? (
                    <Clock className="w-3 h-3 animate-pulse" />
                  ) : (
                    stage.step
                  )}
                </div>
                <span
                  className={`mt-1.5 text-[10.5px] font-semibold leading-tight ${
                    isDone ? 'text-slate-900' : isCurrent ? 'text-teal-800 font-bold' : 'text-slate-400'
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
