import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { CheckCircle2, XCircle, Search, ShieldCheck, FileText, Clock, Users, AlertTriangle } from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError, getStoredUser } from '../lib/api.ts';
import { pageVariants } from '../lib/motion.ts';
import { DOC_TYPE_LABELS } from '../../shared/types.ts';
import { paginateList, type VerifierApplicationModel } from '../common/models.ts';
import { SkeletonWorkbench } from '../common/components/Skeleton.tsx';
import { Pagination } from '../common/components/Pagination.tsx';
import { AlertBanner, ErrorRetryCard, FilterChips, StatusBadge } from '../common/components/UiPrimitives.tsx';
import { SparkKpiCard } from '../components/SuiteDashboardPrimitives.tsx';

export function VerifierWorkbenchPage() {
  const user = getStoredUser();
  const isVerifier = user?.role === 'DOC_VERIFIER';
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'QUERY_RAISED' | 'VERIFIED'>('ALL');
  const [queuePage, setQueuePage] = useState(0);
  const [selectedAppId, setSelectedAppId] = useState<number | null>(null);
  const [selectedDocId, setSelectedDocId] = useState<number | null>(null);
  const [remarks, setRemarks] = useState('');
  const [remarksError, setRemarksError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['verifier-queue'],
    queryFn: () => apiFetch<{ queue: VerifierApplicationModel[] }>('/api/v1/verifier/queue'),
  });

  const filteredQueue = (data?.queue ?? []).filter((a) => {
    const matchesSearch =
      a.full_name.toLowerCase().includes(search.toLowerCase()) ||
      a.application_no.toLowerCase().includes(search.toLowerCase());
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'PENDING'
        ? a.status === 'SUBMITTED' || a.status === 'DOC_PENDING'
        : a.status === statusFilter);
    return matchesSearch && matchesStatus;
  });

  const pagedQueue = paginateList(filteredQueue, queuePage, 5);
  const activeApp =
    filteredQueue.find((a) => a.app_id === selectedAppId) ?? pagedQueue.items[0] ?? null;
  const activeDoc =
    activeApp?.documents.find((d) => d.doc_id === selectedDocId) ?? activeApp?.documents[0] ?? null;

  useEffect(() => {
    if (activeApp && (!selectedAppId || selectedAppId !== activeApp.app_id)) {
      setSelectedAppId(activeApp.app_id);
      if (activeApp.documents[0]) setSelectedDocId(activeApp.documents[0].doc_id);
    }
  }, [activeApp?.app_id]);

  const handleDecision = async (status: 'VERIFIED' | 'QUERY_RAISED') => {
    if (!activeDoc) return;
    setFeedback(null);
    setRemarksError(null);
    if (status === 'QUERY_RAISED' && remarks.trim().length < 5) {
      const errMsg = 'Please provide clear remarks (min 5 chars) explaining what needs to be re-uploaded.';
      setRemarksError(errMsg);
      toast.warning(errMsg);
      return;
    }
    try {
      const res = await apiFetch<{ application_status: string }>(
        `/api/v1/verifier/documents/${activeDoc.doc_id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status, remarks: remarks.trim() }),
        }
      );
      await queryClient.invalidateQueries({ queryKey: ['verifier-queue'] });
      const okMsg = `Document marked ${status}. Application status is now ${res.application_status}.`;
      setFeedback({ type: 'ok', msg: okMsg });
      if (status === 'VERIFIED') toast.success(okMsg);
      else toast.info(okMsg);
    } catch (err) {
      const errMsg = err instanceof ApiError ? err.message : 'Action failed.';
      setFeedback({ type: 'err', msg: errMsg });
      toast.error(errMsg);
    }
  };

  if (isLoading) {
    return <SkeletonWorkbench />;
  }

  if (isError) {
    return (
      <div className="space-y-4 max-w-[1440px] mx-auto">
        <ErrorRetryCard
          title="Unable to load verification queue"
          message="Could not fetch pending applicant documents right now. Please try again."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const allQueue = data?.queue ?? [];
  const totalCount = allQueue.length;
  const pendingCount = allQueue.filter((a) => a.status === 'SUBMITTED' || a.status === 'DOC_PENDING').length;
  const queryCount = allQueue.filter((a) => a.status === 'QUERY_RAISED').length;
  const verifiedCount = allQueue.filter(
    (a) => a.status === 'VERIFIED' || a.status === 'SEAT_ALLOTTED' || a.status === 'ENROLLED'
  ).length;
  const verifiedRate = totalCount > 0 ? Math.round((verifiedCount / totalCount) * 100) : 0;

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-5"
    >
      {/* Title & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[1.75rem] font-extrabold text-[#061F18] tracking-tight leading-tight">
            Verification Workbench
          </h1>
          <p className="text-xs sm:text-[13px] text-[#5D766D] mt-0.5">
            Side-by-side inline certificate inspection against claimed scores &amp; SHA-256 digests.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <FilterChips
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setQueuePage(0);
            }}
            options={[
              { value: 'ALL', label: 'All' },
              { value: 'PENDING', label: 'Pending' },
              { value: 'QUERY_RAISED', label: 'Queries' },
              { value: 'VERIFIED', label: 'Verified' },
            ]}
          />
          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 text-[#6C867C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setQueuePage(0);
              }}
              placeholder="Search candidate or EDU-2027..."
              className="w-full pl-8.5 pr-3 py-2 rounded-xl glass-input text-xs"
            />
          </div>
        </div>
      </div>

      {/* Live Sparkline KPI Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SparkKpiCard
          label="Total Submitted"
          value={totalCount}
          badgeText="Live Queue"
          badgeTone="emerald"
          subCaption="Non-draft applications"
          icon={Users}
          tone="emerald"
          sparkValues={[0, Math.max(1, pendingCount), Math.max(1, totalCount - 1), totalCount]}
        />
        <SparkKpiCard
          label="Pending Review"
          value={pendingCount}
          badgeText={pendingCount > 0 ? 'Action Needed' : 'Clear'}
          badgeTone={pendingCount > 0 ? 'gold' : 'emerald'}
          subCaption="Submitted or in scrutiny"
          icon={Clock}
          tone="gold"
          sparkValues={[totalCount, Math.max(0, pendingCount + 1), pendingCount, pendingCount]}
        />
        <SparkKpiCard
          label="Queries Raised"
          value={queryCount}
          badgeText="Re-upload"
          badgeTone={queryCount > 0 ? 'rose' : 'neutral'}
          subCaption="Awaiting student response"
          icon={AlertTriangle}
          tone="gold"
          sparkValues={[0, queryCount > 0 ? 1 : 0, queryCount, queryCount]}
        />
        <SparkKpiCard
          label="Approved Profiles"
          value={verifiedCount}
          badgeText={`${verifiedRate}% Done`}
          badgeTone="emerald"
          subCaption="Cleared for merit ranking"
          icon={CheckCircle2}
          tone="emerald"
          sparkValues={[0, Math.max(0, verifiedCount / 2), verifiedCount, verifiedCount]}
        />
      </div>

      {feedback && <AlertBanner type={feedback.type} message={feedback.msg} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-3 glass-panel rounded-2xl overflow-hidden">
          <div className="p-3 space-y-2 max-h-[300px] lg:max-h-none overflow-y-auto">
            <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Queue ({filteredQueue.length})
            </div>
            {pagedQueue.items.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">No applications in this filter.</div>
            ) : (
              pagedQueue.items.map((app) => {
                const isSelected = activeApp?.app_id === app.app_id;
                return (
                  <button
                    key={app.app_id}
                    type="button"
                    onClick={() => {
                      setSelectedAppId(app.app_id);
                      setSelectedDocId(app.documents[0]?.doc_id ?? null);
                      setRemarks('');
                      setRemarksError(null);
                    }}
                    className={`w-full text-left p-3 rounded-2xl transition-all ${
                      isSelected
                        ? 'bg-white/95 ring-2 ring-teal-500/40 shadow-md'
                        : 'interactive-tile'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[11px] font-bold text-teal-700">
                        {app.application_no}
                      </span>
                      <StatusBadge status={app.status} />
                    </div>
                    <div className="text-xs font-bold text-slate-900 mt-1">{app.full_name}</div>
                    <div className="text-[11px] text-slate-500">
                      {app.pref1_code} • {app.category}
                    </div>
                  </button>
                );
              })
            )}
          </div>
          <Pagination
            pageIndex={pagedQueue.pageIndex}
            pageSize={pagedQueue.pageSize}
            totalItems={pagedQueue.totalItems}
            onPageChange={setQueuePage}
          />
        </div>

        <div className="lg:col-span-5 glass-panel rounded-2xl p-4 space-y-3">
          {activeDoc ? (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-teal-100/80 pb-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{activeDoc.file_name}</div>
                  <div className="text-[10px] font-mono text-slate-400 truncate">
                    SHA-256: {activeDoc.sha256_hash.slice(0, 28)}...
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50/90 text-emerald-700 text-[10px] font-mono font-bold shrink-0">
                  <ShieldCheck className="w-3 h-3" /> {activeDoc.mime_type}
                </span>
              </div>

              <div className="rounded-2xl bg-white/55 overflow-hidden min-h-[260px] sm:min-h-[380px] flex items-center justify-center shadow-inner">
                {activeDoc.mime_type === 'application/pdf' && !activeDoc.file_url.includes('preview-sample') ? (
                  <object data={activeDoc.file_url} type="application/pdf" className="w-full h-[320px] sm:h-[420px]">
                    <div className="p-6 text-xs text-slate-500 text-center">
                      PDF uploaded ({activeDoc.file_name}).{' '}
                      <a href={activeDoc.file_url} target="_blank" rel="noreferrer" className="text-teal-700 underline">
                        Open PDF
                      </a>
                    </div>
                  </object>
                ) : (
                  <img
                    src={activeDoc.file_url}
                    alt={activeDoc.file_name}
                    className="w-full h-auto object-contain max-h-[430px]"
                  />
                )}
              </div>
            </>
          ) : (
            <div className="p-12 text-center text-xs text-slate-400">
              No documents uploaded for this application yet.
            </div>
          )}
        </div>

        <div className="lg:col-span-4 glass-panel rounded-2xl p-4 space-y-4">
          {activeApp ? (
            <>
              <div className="border-b border-teal-100/80 pb-3">
                <h2 className="text-sm font-bold text-slate-900">Claim vs. Document Check</h2>
                <p className="text-[11px] text-slate-500">
                  {activeApp.full_name} • <span className="font-mono">{activeApp.email}</span>
                </p>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between p-2.5 interactive-tile">
                  <span className="text-slate-500">Claimed Class X %</span>
                  <span className="font-mono font-bold text-slate-800">{activeApp.board_x_pct}%</span>
                </div>
                <div className="flex justify-between p-2.5 interactive-tile">
                  <span className="text-slate-500">Claimed Class XII %</span>
                  <span className="font-mono font-bold text-emerald-700">{activeApp.board_xii_pct}%</span>
                </div>
                <div className="flex justify-between p-2.5 interactive-tile">
                  <span className="text-slate-500">Claimed PCM Core %</span>
                  <span className="font-mono font-bold text-emerald-700">{activeApp.board_xii_core_pct}%</span>
                </div>
                <div className="flex justify-between p-2.5 interactive-tile">
                  <span className="text-slate-500">Entrance Percentile</span>
                  <span className="font-mono font-bold text-teal-700">{activeApp.entrance_pct} %ile</span>
                </div>
                {activeDoc?.verifier_remarks && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                    <strong>Current Doc Remark:</strong> {activeDoc.verifier_remarks}
                  </div>
                )}
              </div>

              <div>
                <div className="text-[11px] font-bold uppercase text-slate-400 mb-2">
                  Applicant Document Checklist
                </div>
                <div className="space-y-1.5">
                  {activeApp.documents.map((doc) => (
                    <button
                      key={doc.doc_id}
                      type="button"
                      onClick={() => {
                        setSelectedDocId(doc.doc_id);
                        setRemarks('');
                        setRemarksError(null);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all ${
                        activeDoc?.doc_id === doc.doc_id
                          ? 'bg-white/95 ring-2 ring-teal-500/35 font-bold text-teal-900 shadow-sm'
                          : 'interactive-tile text-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{DOC_TYPE_LABELS[doc.doc_type]}</span>
                      </span>
                      <StatusBadge status={doc.verify_status} />
                    </button>
                  ))}
                </div>
              </div>

              {isVerifier && activeDoc && (
                <div className="pt-2 border-t border-slate-100 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Verification Remarks (XSS-Sanitized)
                    </label>
                    <textarea
                      rows={2}
                      value={remarks}
                      placeholder="Enter verification remarks (mandatory if raising a query)..."
                      onChange={(e) => {
                        setRemarks(e.target.value);
                        setRemarksError(null);
                      }}
                      className={`w-full px-3 py-2 rounded-xl glass-input text-xs ${
                        remarksError ? '!border-rose-400 !bg-rose-50/50' : ''
                      }`}
                    />
                    {remarksError && (
                      <p className="text-[11px] font-semibold text-rose-600 mt-1">{remarksError}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleDecision('QUERY_RAISED')}
                      className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Raise Query
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision('VERIFIED')}
                      className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve Doc
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="p-8 text-center text-xs text-slate-400">Select an application from the queue.</div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
