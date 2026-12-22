import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createColumnHelper } from '@tanstack/react-table';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import { CreditCard, ShieldCheck, Printer, Lock, Download, Receipt, FileText } from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError, getStoredToken } from '../lib/api.ts';
import { pageVariants, springDrawer } from '../lib/motion.ts';
import type {
  ApplicantDashboardModel,
  FeePaymentModel,
  PaymentHistoryResponseModel,
} from '../common/models.ts';
import { DataTable } from '../common/components/DataTable.tsx';
import { SkeletonDashboard } from '../common/components/Skeleton.tsx';
import { AlertBanner, PageHeader, StatusBadge } from '../common/components/UiPrimitives.tsx';

const txColHelper = createColumnHelper<FeePaymentModel>();

export function PaymentAndOfferPage() {
  const queryClient = useQueryClient();
  const [checkoutOrder, setCheckoutOrder] = useState<{
    gateway_order_id: string;
    amount: number;
    alloc_id: number | null;
    fee_type?: 'APPLICATION_FEE' | 'ADMISSION_FEE';
  } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [processing, setProcessing] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['applicant-dashboard'],
    queryFn: () => apiFetch<ApplicantDashboardModel>('/api/v1/applicant/dashboard'),
  });

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['payment-history'],
    queryFn: () => apiFetch<PaymentHistoryResponseModel>('/api/v1/payments/history'),
  });

  const app = data?.application;
  const profile = data?.profile;
  const activeAlloc = data?.allocations?.[0];
  const verifiedPayment = data?.payments?.find(
    (p) => p.status === 'VERIFIED' && p.fee_type !== 'APPLICATION_FEE'
  );
  const pendingPayment = data?.payments?.find(
    (p) =>
      p.status === 'CREATED' &&
      p.fee_type !== 'APPLICATION_FEE' &&
      (!activeAlloc || p.alloc_id === activeAlloc.alloc_id)
  );
  const appFeeVerified = (historyData?.transactions ?? data?.payments ?? []).find(
    (p) => p.fee_type === 'APPLICATION_FEE' && p.status === 'VERIFIED'
  );
  const appFeePending = (historyData?.transactions ?? data?.payments ?? []).find(
    (p) => p.fee_type === 'APPLICATION_FEE' && p.status === 'CREATED'
  );

  const handlePayApplicationFee = async () => {
    setFeedback(null);
    setProcessing(true);
    try {
      const res = await apiFetch<{
        message: string;
        order: { gateway_order_id: string; amount: number; alloc_id: number | null; fee_type?: 'APPLICATION_FEE' | 'ADMISSION_FEE' };
      }>('/api/v1/payments/application-fee/order', {
        method: 'POST',
      });
      setCheckoutOrder({ ...res.order, fee_type: 'APPLICATION_FEE' });
      toast.info(res.message);
      await queryClient.invalidateQueries({ queryKey: ['payment-history'] });
      await queryClient.invalidateQueries({ queryKey: ['applicant-dashboard'] });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to create application fee order.';
      setFeedback({ type: 'err', msg });
      toast.error(msg);
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadReceiptPdf = async (payId: number, receiptNo?: string | null) => {
    try {
      const token = getStoredToken();
      const res = await fetch(`/api/v1/payments/${payId}/receipt-pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const errText = await res.text();
        let cleanErr = 'Could not download receipt PDF.';
        try {
          const parsed = JSON.parse(errText) as { error?: string };
          if (parsed.error) cleanErr = parsed.error;
        } catch {
          if (errText) cleanErr = errText;
        }
        throw new Error(cleanErr);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${receiptNo ?? `Receipt_${payId}`}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Automatic Payment Receipt ${receiptNo ?? ''} downloaded.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Receipt download failed.');
    }
  };

  const txColumns = useMemo(
    () => [
      txColHelper.accessor('fee_type', {
        header: 'Fee Type',
        cell: (info) => (
          <span className="text-xs font-bold text-slate-900">
            {info.getValue() === 'APPLICATION_FEE' ? 'Application Fee' : 'Admission Tuition Fee'}
          </span>
        ),
      }),
      txColHelper.accessor('gateway_order_id', {
        header: 'Order / Payment ID',
        cell: (info) => (
          <div>
            <div className="font-mono text-[11px] font-bold text-slate-800">{info.getValue()}</div>
            <div className="font-mono text-[10px] text-slate-500">
              {info.row.original.gateway_payment_id ?? 'Awaiting capture'}
            </div>
          </div>
        ),
      }),
      txColHelper.accessor('amount', {
        header: 'Amount',
        cell: (info) => (
          <span className="font-mono text-xs font-extrabold text-slate-900">
            ₹{info.getValue().toLocaleString('en-IN')}.00
          </span>
        ),
      }),
      txColHelper.accessor('receipt_no', {
        header: 'Receipt No',
        cell: (info) => (
          <span className="font-mono text-xs font-semibold text-teal-700">
            {info.getValue() ?? '—'}
          </span>
        ),
      }),
      txColHelper.accessor('paid_at', {
        header: 'Date',
        cell: (info) => {
          const dt = info.getValue() ?? info.row.original.created_at;
          return (
            <span className="font-mono text-[11px] text-slate-600">
              {dt ? new Date(dt).toLocaleDateString() : '—'}
            </span>
          );
        },
      }),
      txColHelper.accessor('status', {
        header: 'Status',
        cell: (info) => <StatusBadge status={info.getValue()} />,
      }),
      txColHelper.display({
        id: 'receiptAction',
        header: 'Receipt',
        cell: (info) => {
          const row = info.row.original;
          return row.status === 'VERIFIED' ? (
            <button
              type="button"
              onClick={() => handleDownloadReceiptPdf(row.pay_id, row.receipt_no)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-pill text-[11px] font-bold text-teal-700 hover:bg-white transition-colors"
            >
              <Download className="w-3 h-3" /> PDF Receipt
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                setCheckoutOrder({
                  gateway_order_id: row.gateway_order_id,
                  amount: row.amount,
                  alloc_id: row.alloc_id,
                  fee_type: row.fee_type,
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-btn-primary text-[11px] font-bold"
            >
              Pay Now
            </button>
          );
        },
      }),
    ],
    []
  );

  if (isLoading) {
    return <SkeletonDashboard />;
  }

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
      const res = await apiFetch<{ receipt_no: string; fee_type?: string }>('/api/v1/payments/simulate-checkout', {
        method: 'POST',
        body: JSON.stringify({ gateway_order_id: checkoutOrder.gateway_order_id }),
      });
      setCheckoutOrder(null);
      await queryClient.invalidateQueries({ queryKey: ['applicant-dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['payment-history'] });
      const msg =
        res.fee_type === 'APPLICATION_FEE'
          ? `Application Fee Paid! Automatic Receipt ${res.receipt_no} generated.`
          : `HMAC-SHA256 Webhook Verified! GST Receipt ${res.receipt_no} issued & Enrollment Confirmed.`;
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
        let cleanErr = 'Failed to generate admission PDF letter.';
        try {
          const parsed = JSON.parse(errText) as { error?: string };
          if (parsed.error) cleanErr = parsed.error;
        } catch {
          if (errText) cleanErr = errText;
        }
        throw new Error(cleanErr);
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

  const verificationCode = app?.verification_code ?? app?.application_no ?? '';
  const qrPayload = verificationCode
    ? `${window.location.origin}/verify-letter?code=${encodeURIComponent(verificationCode)}`
    : '';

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
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl glass-pill text-teal-700 hover:bg-white text-xs font-bold transition-transform active:scale-95"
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

      {/* Application Fee Payment Card (Available prior to Merit Allotment) */}
      <div className="no-print glass-panel rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-600 to-teal-500 text-white flex items-center justify-center shrink-0 glass-sphere">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">Application Processing Fee</h2>
              <span className="px-2.5 py-0.5 rounded-full glass-pill text-[11px] font-bold font-mono text-teal-700">
                ₹{(historyData?.application_fee_amount ?? 1000).toLocaleString('en-IN')}.00 ({profile?.category ?? 'UNRESERVED'})
              </span>
              {appFeeVerified && <StatusBadge status="VERIFIED" />}
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              {appFeeVerified
                ? `Paid via Razorpay • Automatic Receipt: ${appFeeVerified.receipt_no}`
                : app
                ? `Pay one-time processing fee for application ${app.application_no} with instant automatic PDF receipt.`
                : 'Save Step 1 of your 4-Step Application to enable online Application Fee payment.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {appFeeVerified ? (
            <button
              type="button"
              onClick={() => handleDownloadReceiptPdf(appFeeVerified.pay_id, appFeeVerified.receipt_no)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-pill text-teal-700 hover:bg-white text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" /> Download Receipt ({appFeeVerified.receipt_no})
            </button>
          ) : appFeePending ? (
            <button
              type="button"
              disabled={processing}
              onClick={() =>
                setCheckoutOrder({
                  gateway_order_id: appFeePending.gateway_order_id,
                  amount: appFeePending.amount,
                  alloc_id: null,
                  fee_type: 'APPLICATION_FEE',
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold"
            >
              <CreditCard className="w-3.5 h-3.5" /> Complete Application Fee (₹{appFeePending.amount})
            </button>
          ) : (
            <button
              type="button"
              disabled={processing || !app}
              onClick={handlePayApplicationFee}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-primary disabled:opacity-50 text-xs font-bold"
            >
              <CreditCard className="w-3.5 h-3.5" />
              Pay Application Fee (₹{(historyData?.application_fee_amount ?? 1000).toLocaleString('en-IN')})
            </button>
          )}
        </div>
      </div>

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
              <span className="px-2.5 py-0.5 rounded-full glass-pill text-teal-700 text-[11px] font-bold">
                Round {activeAlloc.round_no}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-200/80 space-y-1">
              <div className="text-[11px] font-bold uppercase text-teal-700">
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
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-teal-100 pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-teal-700">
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

              <div className="sm:col-span-4 bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 text-white rounded-2xl p-4 flex flex-col items-center text-center shadow-lg border border-teal-300/40">
                <div className="text-[10px] font-bold uppercase tracking-widest text-teal-200 mb-2">
                  Digital Student ID
                </div>
                <div className="bg-white p-2 rounded-xl shadow-inner">
                  <QRCodeSVG value={qrPayload} size={108} level="M" />
                </div>
                <div className="mt-2.5 text-xs font-bold truncate max-w-full">{profile?.full_name}</div>
                <div className="text-[10px] font-mono text-teal-200/80">{app?.application_no}</div>
                <div className="mt-1 px-2 py-0.5 rounded bg-white/15 text-white text-[10px] font-semibold">
                  {activeAlloc.program_code}
                </div>
                {verificationCode && (
                  <Link
                    to="/verify-letter"
                    search={{ code: verificationCode }}
                    className="mt-2 text-[10px] font-semibold underline text-teal-200 hover:text-white"
                  >
                    Verify QR Authenticity →
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Online Transaction History & Automatic Payment Receipts */}
      <div className="no-print">
        <DataTable
          title="Online Fee Transaction History & Automatic Payment Receipts"
          titleIcon={
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-teal-600 to-teal-500 text-white flex items-center justify-center shrink-0">
              <FileText className="w-3.5 h-3.5" />
            </div>
          }
          subtitle={`Total Verified Payments: ₹${(historyData?.total_paid ?? 0).toLocaleString('en-IN')}.00 • Automatic receipts generated on HMAC-SHA256 webhook confirmation`}
          data={historyData?.transactions ?? []}
          columns={txColumns}
          isLoading={historyLoading}
          defaultPageSize={5}
          pageSizeOptions={[5, 10, 20]}
          searchPlaceholder="Search order ID or receipt no..."
          emptyMessage="No online fee transactions yet."
        />
      </div>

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
                  <CreditCard className="w-5 h-5 text-teal-600" />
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
                  <span className="font-mono font-extrabold text-teal-700 text-sm">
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
