import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import { CreditCard, ShieldCheck, Printer, Lock, Download } from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError, getStoredToken } from '../lib/api.ts';
import { pageVariants, springDrawer } from '../lib/motion.ts';
import type { ApplicantDashboardModel } from '../common/models.ts';
import { SkeletonDashboard } from '../common/components/Skeleton.tsx';
import { AlertBanner, PageHeader } from '../common/components/UiPrimitives.tsx';

export function PaymentAndOfferPage() {
  const queryClient = useQueryClient();
  const [checkoutOrder, setCheckoutOrder] = useState<{
    gateway_order_id: string;
    amount: number;
    alloc_id: number;
  } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [processing, setProcessing] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['applicant-dashboard'],
    queryFn: () => apiFetch<ApplicantDashboardModel>('/api/v1/applicant/dashboard'),
  });

  if (isLoading) {
    return <SkeletonDashboard />;
  }

  const app = data?.application;
  const profile = data?.profile;
  const activeAlloc = data?.allocations?.[0];
  const verifiedPayment = data?.payments?.find((p) => p.status === 'VERIFIED');
  const pendingPayment = data?.payments?.find(
    (p) => p.status === 'CREATED' && (!activeAlloc || p.alloc_id === activeAlloc.alloc_id)
  );

  const handleConfirmSeat = async () => {
    if (!activeAlloc) return;
    setFeedback(null);
    setProcessing(true);
    try {
      const res = await apiFetch<{
        message: string;
        order: { gateway_order_id: string; amount: number; alloc_id: number };
      }>(`/api/v1/allocations/${activeAlloc.alloc_id}/confirm`, {
        method: 'POST',
        body: JSON.stringify({ version: activeAlloc.quota_version }),
      });
      setCheckoutOrder(res.order);
      toast.info('Seat locked optimistically! Complete Razorpay payment to enroll.');
      await queryClient.invalidateQueries({ queryKey: ['applicant-dashboard'] });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Seat lock failed.';
      setFeedback({ type: 'err', msg });
      toast.error(msg);
    } finally {
      setProcessing(false);
    }
  };

  const handleCompleteRazorpayWebhook = async () => {
    if (!checkoutOrder) return;
    setProcessing(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ receipt_no: string }>('/api/v1/payments/simulate-checkout', {
        method: 'POST',
        body: JSON.stringify({ gateway_order_id: checkoutOrder.gateway_order_id }),
      });
      setCheckoutOrder(null);
      await queryClient.invalidateQueries({ queryKey: ['applicant-dashboard'] });
      const msg = `HMAC-SHA256 Webhook Verified! GST Receipt ${res.receipt_no} issued & Enrollment Confirmed.`;
      setFeedback({ type: 'ok', msg });
      toast.success(msg);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Payment webhook failed.';
      setFeedback({ type: 'err', msg });
      toast.error(msg);
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      const token = getStoredToken();
      const res = await fetch('/api/v1/applicant/offer-pdf', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || 'Failed to generate admission PDF letter.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `EduAdmit_Admission_Letter_${app?.application_no ?? 'Offer'}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Official Admission Offer PDF downloaded.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'PDF download failed.');
    }
  };

  const qrPayload = JSON.stringify({
    platform: 'EduAdmit',
    appNo: app?.application_no,
    name: profile?.full_name,
    program: activeAlloc?.program_code,
    receiptNo: verifiedPayment?.receipt_no,
    status: app?.status,
  });

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-6"
    >
      <div className="no-print">
        <PageHeader
          title="Admission Fee Payment, Digital Receipt & Provisional Offer Letter"
          subtitle="Optimistic @Version seat locking + Razorpay HMAC-SHA256 webhook verification + QR Digital ID"
          actions={
            activeAlloc && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl glass-pill text-blue-700 hover:bg-white text-xs font-bold transition-transform active:scale-95"
                >
                  <Download className="w-4 h-4" /> Download PDF Letter
                </button>
                {verifiedPayment && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold transition-transform active:scale-95"
                  >
                    <Printer className="w-4 h-4" /> Print Offer Letter &amp; QR ID
                  </button>
                )}
              </div>
            )
          }
        />
      </div>

      {feedback && (
        <div className="no-print">
          <AlertBanner type={feedback.type} message={feedback.msg} />
        </div>
      )}

      {!activeAlloc ? (
        <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-500">
          No seat has been allotted yet. Once the Admission Officer executes the merit engine and you are allotted
          a seat, your fee breakdown and offer letter will appear here.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="no-print lg:col-span-5 glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Allotted Seat &amp; Fee Breakdown</h2>
              <span className="px-2.5 py-0.5 rounded-full glass-pill text-blue-700 text-[11px] font-bold">
                Round {activeAlloc.round_no}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200/80 space-y-1">
              <div className="text-[11px] font-bold uppercase text-blue-700">
                {activeAlloc.program_code} • {activeAlloc.status}
              </div>
              <div className="text-base font-extrabold text-slate-900">{activeAlloc.program_title}</div>
              <div className="text-xs text-slate-600">
                Quota: {activeAlloc.quota_category} (@Version v{activeAlloc.quota_version}) • Merit Rank #{app?.merit_rank ?? '—'}
              </div>
              {activeAlloc.expires_at && (
                <div className="text-[11px] font-mono text-slate-500">
                  Offer Expires: {new Date(activeAlloc.expires_at).toLocaleString()}
                </div>
              )}
            </div>

            <div className="space-y-2 text-xs border-t border-b border-slate-100 py-3">
              <div className="flex justify-between">
                <span className="text-slate-500">Program Annual Fee</span>
                <span className="font-mono font-semibold">₹{activeAlloc.annual_fee.toLocaleString('en-IN')}.00</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-100 text-sm font-extrabold text-slate-900">
                <span>Payable Admission Fee</span>
                <span className="font-mono">₹{activeAlloc.annual_fee.toLocaleString('en-IN')}.00</span>
              </div>
            </div>

            {verifiedPayment ? (
              <div className="p-4 rounded-xl bg-emerald-50/85 border border-emerald-200 space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                  <ShieldCheck className="w-4 h-4" /> Fee Payment Verified &amp; Seat Locked
                </div>
                <div className="text-emerald-700 font-mono">Receipt No: {verifiedPayment.receipt_no}</div>
                <div className="text-emerald-700 font-mono text-[11px]">
                  Order: {verifiedPayment.gateway_order_id} • Payment: {verifiedPayment.gateway_payment_id}
                </div>
                <div className="text-emerald-700 font-semibold">
                  Amount Paid: ₹{verifiedPayment.amount.toLocaleString('en-IN')}.00 ({verifiedPayment.status})
                </div>
              </div>
            ) : pendingPayment ? (
              <button
                type="button"
                disabled={processing}
                onClick={() =>
                  setCheckoutOrder({
                    gateway_order_id: pendingPayment.gateway_order_id,
                    amount: pendingPayment.amount,
                    alloc_id: pendingPayment.alloc_id,
                  })
                }
                className="w-full py-3 rounded-xl glass-btn-primary text-xs font-bold flex items-center justify-center gap-2"
              >
                <CreditCard className="w-4 h-4" />
                Resume Pending Razorpay Payment ({pendingPayment.gateway_order_id})
              </button>
            ) : (
              <button
                type="button"
                disabled={processing || activeAlloc.status === 'WAITLISTED'}
                onClick={handleConfirmSeat}
                className="w-full py-3 rounded-xl glass-btn-primary disabled:opacity-50 text-xs font-bold flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                {activeAlloc.status === 'WAITLISTED'
                  ? `Waitlisted #${activeAlloc.waitlist_no}`
                  : processing
                  ? 'Acquiring @Version Lock...'
                  : 'Confirm Seat (@Version Lock) & Pay via Razorpay'}
              </button>
            )}
          </div>

          <div className="lg:col-span-7 glass-panel rounded-2xl p-5 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-blue-100 pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-blue-700">
                  BPUT • HI-TECH INSTITUTE OF TECHNOLOGY
                </div>
                <h2 className="text-xl font-extrabold text-slate-900 mt-1">
                  PROVISIONAL ADMISSION OFFER LETTER
                </h2>
                <div className="text-xs text-slate-500 mt-0.5">
                  Cycle AY 2027-28 • Application {app?.application_no}
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold ${
                  verifiedPayment ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {verifiedPayment ? 'OFFICIALLY ENROLLED' : 'PROVISIONAL OFFER'}
              </span>
            </div>

            <div className="grid sm:grid-cols-12 gap-6 items-center">
              <div className="sm:col-span-8 space-y-3 text-xs text-slate-700 leading-relaxed">
                <p>
                  Dear <strong>{profile?.full_name}</strong>,
                </p>
                <p>
                  Based on your verified academic credentials (Class XII:{' '}
                  <strong>{profile?.board_xii_pct}%</strong>, Entrance Percentile:{' '}
                  <strong>{profile?.entrance_pct}</strong>, Composite Merit Score:{' '}
                  <strong>{app?.composite_score}</strong>, Rank <strong>#{app?.merit_rank}</strong>), you are
                  granted provisional admission to:
                </p>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="font-extrabold text-sm text-slate-900">{activeAlloc.program_title}</div>
                  <div className="text-xs text-slate-600">
                    Code: <span className="font-mono font-bold">{activeAlloc.program_code}</span> • Quota:{' '}
                    <strong>{activeAlloc.quota_category}</strong> • Round {activeAlloc.round_no}
                  </div>
                  {verifiedPayment && (
                    <div className="text-xs text-emerald-700 font-mono font-bold pt-1">
                      Receipt: {verifiedPayment.receipt_no} • Paid ₹{verifiedPayment.amount.toLocaleString('en-IN')}
                    </div>
                  )}
                </div>
              </div>

              <div className="sm:col-span-4 bg-gradient-to-br from-blue-700 via-blue-800 to-indigo-900 text-white rounded-2xl p-4 flex flex-col items-center text-center shadow-lg border border-blue-300/40">
                <div className="text-[10px] font-bold uppercase tracking-widest text-sky-200 mb-2">
                  Digital Student ID
                </div>
                <div className="bg-white p-2 rounded-xl shadow-inner">
                  <QRCodeSVG value={qrPayload} size={108} level="M" />
                </div>
                <div className="mt-2.5 text-xs font-bold truncate max-w-full">{profile?.full_name}</div>
                <div className="text-[10px] font-mono text-blue-200/80">{app?.application_no}</div>
                <div className="mt-1 px-2 py-0.5 rounded bg-white/15 text-white text-[10px] font-semibold">
                  {activeAlloc.program_code}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <AnimatePresence>
        {checkoutOrder && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              variants={springDrawer}
              initial="initial"
              animate="animate"
              exit="exit"
              className="glass-panel bg-white/90 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-blue-600" />
                  <h3 className="text-base font-bold text-slate-900">Razorpay Gateway Checkout</h3>
                </div>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded glass-pill text-slate-600">
                  HMAC-SHA256
                </span>
              </div>

              <div className="p-4 rounded-2xl glass-pill space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Order ID:</span>
                  <span className="font-mono font-bold text-slate-800">{checkoutOrder.gateway_order_id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payable Tuition:</span>
                  <span className="font-mono font-extrabold text-blue-700 text-sm">
                    ₹{checkoutOrder.amount.toLocaleString('en-IN')}.00
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-slate-500">
                Confirming dispatches a cryptographically signed{' '}
                <code className="font-mono bg-slate-100 px-1 rounded">X-Razorpay-Signature</code> callback to{' '}
                <code className="font-mono bg-slate-100 px-1 rounded">/api/v1/webhooks/razorpay</code>.
              </p>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setCheckoutOrder(null)}
                  className="flex-1 py-2.5 rounded-xl glass-pill text-xs font-bold text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={processing}
                  onClick={handleCompleteRazorpayWebhook}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  {processing ? 'Verifying Webhook...' : 'Simulate UPI Pay & Sign Webhook'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
