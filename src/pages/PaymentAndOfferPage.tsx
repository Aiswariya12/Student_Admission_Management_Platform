import { useId, useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowRight,
  Award,
  Building2,
  Calendar,
  Check,
  Clock,
  CreditCard,
  Download,
  FileText,
  GraduationCap,
  IdCard,
  Info,
  Landmark,
  Lock,
  Printer,
  Receipt,
  Search,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError, getStoredToken, getStoredUser } from '../lib/api.ts';
import { pageVariants, springDrawer } from '../lib/motion.ts';
import {
  paginateList,
  type ApplicantDashboardModel,
  type FeePaymentModel,
  type PaymentHistoryResponseModel,
} from '../common/models.ts';
import { SkeletonDashboard } from '../common/components/Skeleton.tsx';
import { AlertBanner } from '../common/components/UiPrimitives.tsx';
import { Pagination } from '../common/components/Pagination.tsx';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];

function formatDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

function formatTimeShort(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export function PaymentAndOfferPage() {
  const queryClient = useQueryClient();
  const user = getStoredUser();
  const uid = useId().replace(/:/g, '');
  const crestGoldId = `offerCrestGold-${uid}`;
  const crestBgId = `offerCrestBg-${uid}`;

  const [checkoutOrder, setCheckoutOrder] = useState<{
    gateway_order_id: string;
    amount: number;
    alloc_id: number | null;
    fee_type?: 'APPLICATION_FEE' | 'ADMISSION_FEE';
  } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [processing, setProcessing] = useState(false);

  // Payment History search & pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(5);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['applicant-dashboard'],
    queryFn: () => apiFetch<ApplicantDashboardModel>('/api/v1/applicant/dashboard'),
  });

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['payment-history'],
    queryFn: () => apiFetch<PaymentHistoryResponseModel>('/api/v1/payments/history'),
  });

  const allTransactions = useMemo(
    () => historyData?.transactions ?? data?.payments ?? [],
    [historyData?.transactions, data?.payments]
  );

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allTransactions;
    return allTransactions.filter((t) => {
      const hay = [
        t.receipt_no ?? '',
        t.gateway_order_id ?? '',
        t.gateway_payment_id ?? '',
        t.fee_type === 'APPLICATION_FEE' ? 'application fee' : 'admission tuition fee',
        t.payment_method ?? '',
        t.status ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [allTransactions, searchQuery]);

  const pagedTransactions = useMemo(
    () => paginateList(filteredTransactions, pageIndex, pageSize),
    [filteredTransactions, pageIndex, pageSize]
  );

  if (isLoading) {
    return <SkeletonDashboard />;
  }

  if (isError || !data) {
    return (
      <div className="space-y-4 max-w-[1400px] mx-auto">
        <div>
          <div className="text-[11px] font-mono text-[#6D867C]">/ applicant / payments</div>
          <h1
            className="text-2xl sm:text-[2rem] font-bold text-[#08211A] tracking-tight"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Payment &amp; Offer Letter
          </h1>
          <p className="text-xs text-[#647E74]">
            Pay your fees, view your offer and download your documents.
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#DFEAE4] p-8 text-center space-y-3 shadow-[0_8px_24px_-18px_rgba(5,29,23,0.14)]">
          <div className="w-11 h-11 mx-auto rounded-2xl bg-[#FAF0CE] text-[#A47914] border border-[#E7CE82] flex items-center justify-center">
            <Wallet className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-[#08211A]">Unable to load payment &amp; offer details</p>
          <p className="text-xs text-[#647E74]">Please check your connection and try again.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0B3D2E] to-[#11634A] text-white text-xs font-bold hover:brightness-110"
          >
            Retry Loading
          </button>
        </div>
      </div>
    );
  }

  const cycleLabel = data.cycle?.year_label ?? 'AY 2027-28';
  const app = data.application;
  const profile = data.profile;
  const activeAlloc = data.allocations?.[0];
  const verifiedPayment = data.payments?.find(
    (p) => p.status === 'VERIFIED' && p.fee_type !== 'APPLICATION_FEE'
  );
  const pendingPayment = data.payments?.find(
    (p) =>
      p.status === 'CREATED' &&
      p.fee_type !== 'APPLICATION_FEE' &&
      (!activeAlloc || p.alloc_id === activeAlloc.alloc_id)
  );
  const appFeeVerified = allTransactions.find(
    (p) => p.fee_type === 'APPLICATION_FEE' && p.status === 'VERIFIED'
  );
  const appFeePending = allTransactions.find(
    (p) => p.fee_type === 'APPLICATION_FEE' && p.status === 'CREATED'
  );

  const appFeeAmount = historyData?.application_fee_amount ?? 1000;
  const admissionFeeAmount = activeAlloc?.annual_fee ?? 0;
  const isWaitlisted = activeAlloc?.status === 'WAITLISTED';
  const remainingPayable =
    (appFeeVerified ? 0 : appFeeAmount) +
    (activeAlloc && !isWaitlisted && !verifiedPayment ? admissionFeeAmount : 0);

  const verificationCode = app?.verification_code ?? app?.application_no ?? '';
  const qrPayload = verificationCode
    ? `${window.location.origin}/verify-letter?code=${encodeURIComponent(verificationCode)}`
    : '';

  const handlePayApplicationFee = async () => {
    setFeedback(null);
    setProcessing(true);
    try {
      const res = await apiFetch<{
        message: string;
        order: {
          gateway_order_id: string;
          amount: number;
          alloc_id: number | null;
          fee_type?: 'APPLICATION_FEE' | 'ADMISSION_FEE';
        };
      }>('/api/v1/payments/application-fee/order', { method: 'POST' });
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
      setCheckoutOrder({ ...res.order, fee_type: 'ADMISSION_FEE' });
      toast.info('Seat locked optimistically! Complete Razorpay payment to enroll.');
      await queryClient.invalidateQueries({ queryKey: ['applicant-dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['payment-history'] });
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
      const res = await apiFetch<{ receipt_no: string; fee_type?: string }>(
        '/api/v1/payments/simulate-checkout',
        {
          method: 'POST',
          body: JSON.stringify({ gateway_order_id: checkoutOrder.gateway_order_id }),
        }
      );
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

  // Determine Primary Pay Now Action cleanly from real state
  const primaryAction = (() => {
    if (appFeePending) {
      return {
        label: `Complete Application Fee • ₹${appFeePending.amount.toLocaleString('en-IN')}`,
        onClick: () =>
          setCheckoutOrder({
            gateway_order_id: appFeePending.gateway_order_id,
            amount: appFeePending.amount,
            alloc_id: null,
            fee_type: 'APPLICATION_FEE',
          }),
        disabled: processing,
      };
    }
    if (!appFeeVerified && app) {
      return {
        label: `Pay Now • ₹${appFeeAmount.toLocaleString('en-IN')}`,
        onClick: handlePayApplicationFee,
        disabled: processing,
      };
    }
    if (pendingPayment) {
      return {
        label: `Complete Seat Fee • ₹${pendingPayment.amount.toLocaleString('en-IN')}`,
        onClick: () =>
          setCheckoutOrder({
            gateway_order_id: pendingPayment.gateway_order_id,
            amount: pendingPayment.amount,
            alloc_id: pendingPayment.alloc_id,
            fee_type: 'ADMISSION_FEE',
          }),
        disabled: processing,
      };
    }
    if (activeAlloc && !verifiedPayment && !isWaitlisted) {
      return {
        label: `Pay Now • ₹${activeAlloc.annual_fee.toLocaleString('en-IN')}`,
        onClick: handleConfirmSeat,
        disabled: processing,
      };
    }
    return null;
  })();

  const feeCardBadge = verifiedPayment
    ? { cls: 'bg-[#E5F4EC] text-[#0B6B4F] border-[#BBE2D0]', label: 'Enrolled' }
    : activeAlloc && !isWaitlisted
    ? { cls: 'bg-[#E5F4EC] text-[#0B6B4F] border-[#BBE2D0]', label: 'Seat Allotted' }
    : isWaitlisted
    ? { cls: 'bg-[#FAF0CE] text-[#7A5B10] border-[#E7CE82]', label: `Waitlisted #${activeAlloc.waitlist_no}` }
    : { cls: 'bg-[#F1F5F3] text-[#4C685E] border-[#DCE6E0]', label: app ? 'In Progress' : 'No Application' };

  const offerBadge = verifiedPayment
    ? { cls: 'bg-[#E5F4EC] text-[#0B6B4F] border-[#BBE2D0]', dot: 'bg-[#0B7A57]', label: 'Official' }
    : activeAlloc && !isWaitlisted
    ? { cls: 'bg-[#FAF0CE] text-[#7A5B10] border-[#E7CE82]', dot: 'bg-[#C59621]', label: 'Provisional' }
    : { cls: 'bg-[#F1F5F3] text-[#4C685E] border-[#DCE6E0]', dot: 'bg-[#7D968C]', label: 'Pending' };

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-4 max-w-[1440px] mx-auto"
    >
      {/* ==================== PAGE HEADER ==================== */}
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-mono text-[#6D867C]">/ applicant / payments</div>
          <h1
            className="text-2xl sm:text-[2.1rem] font-bold text-[#08211A] tracking-tight leading-tight mt-0.5"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Payment &amp; Offer Letter
          </h1>
          <p className="text-xs text-[#647E74] mt-0.5">
            Pay your fees, view your offer and download your documents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF0CE] border border-[#E6CE82] text-xs font-bold text-[#7A5B10]">
            <Calendar className="w-3.5 h-3.5 text-[#B4871D]" />
            {cycleLabel}
          </span>
          {activeAlloc && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white border border-[#D8E5DD] text-xs font-bold text-[#1D4034] hover:bg-[#F5F9F6] transition-colors shadow-[0_2px_8px_-6px_rgba(5,29,23,0.16)]"
            >
              <Printer className="w-3.5 h-3.5 text-[#0B6B4F]" />
              Print Offer
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="no-print">
          <AlertBanner type={feedback.type} message={feedback.msg} />
        </div>
      )}

      {/* ==================== TOP 2-COLUMN WORKSPACE ==================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* LEFT COLUMN: Fee Payment Card (6 cols) */}
        <div className="no-print xl:col-span-6 rounded-2xl bg-white border border-[#DFEAE4] p-4 sm:p-6 shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] flex flex-col justify-between gap-4">
          <div className="space-y-4">
            {/* Card Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#FCF4D9] border border-[#EBD48B] text-[#9A7214] flex items-center justify-center shrink-0">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    className="text-xl sm:text-[1.45rem] font-bold text-[#08211A] leading-tight"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    Fee Payment
                  </h2>
                  <p className="text-[11.5px] text-[#647E74] mt-0.5 leading-snug">
                    Complete your payment to confirm your seat for {cycleLabel}.
                  </p>
                </div>
              </div>
              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${feeCardBadge.cls}`}>
                {(verifiedPayment || (activeAlloc && !isWaitlisted)) && <Check className="w-3 h-3" />}
                {feeCardBadge.label}
              </span>
            </div>

            {/* Real Backend Itemized Fee Rows */}
            <div className="divide-y divide-[#EEF3F0] border-t border-b border-[#E7EFEA]">
              {/* Row 1: Application Processing Fee */}
              <div className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#F3F7F4] border border-[#DCE7E1] text-[#355A4C] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-[13px] font-extrabold text-[#08211A] leading-tight">
                      Application Fee
                    </div>
                    <div className="text-[11px] text-[#6E877D] leading-snug mt-0.5">
                      One-time • {profile?.category ?? 'UNRESERVED'}
                      {appFeeVerified?.receipt_no ? ` • ${appFeeVerified.receipt_no}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-sm sm:text-[15px] font-extrabold text-[#08211A] tabular-nums">
                    ₹{appFeeAmount.toLocaleString('en-IN')}
                  </span>
                  {appFeeVerified ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E5F4EC] text-[#0B6B4F] border border-[#BBE2D0] text-[10.5px] font-bold">
                      <Check className="w-3 h-3" /> Paid
                    </span>
                  ) : appFeePending ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF0CE] text-[#7A5B10] border border-[#E7CE82] text-[10.5px] font-bold">
                      Pending
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFF5D6] text-[#9A6F0D] border border-[#E9D189] text-[10.5px] font-bold">
                      Due
                    </span>
                  )}
                </div>
              </div>

              {/* Row 2: Admission Tuition Fee (from real allocation annual_fee) */}
              <div className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#F3F7F4] border border-[#DCE7E1] text-[#355A4C] flex items-center justify-center shrink-0">
                    <GraduationCap className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-[13px] font-extrabold text-[#08211A] leading-tight">
                      Admission Tuition Fee
                    </div>
                    <div className="text-[11px] text-[#6E877D] leading-snug mt-0.5">
                      {activeAlloc
                        ? `${activeAlloc.program_code} • ${activeAlloc.quota_category} • Round ${activeAlloc.round_no}`
                        : `Payable after seat allotment • ${cycleLabel}`}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-sm sm:text-[15px] font-extrabold text-[#08211A] tabular-nums">
                    {activeAlloc ? `₹${activeAlloc.annual_fee.toLocaleString('en-IN')}` : '—'}
                  </span>
                  {verifiedPayment ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E5F4EC] text-[#0B6B4F] border border-[#BBE2D0] text-[10.5px] font-bold">
                      <Check className="w-3 h-3" /> Paid
                    </span>
                  ) : pendingPayment ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF0CE] text-[#7A5B10] border border-[#E7CE82] text-[10.5px] font-bold">
                      Pending
                    </span>
                  ) : isWaitlisted ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF0CE] text-[#7A5B10] border border-[#E7CE82] text-[10.5px] font-bold">
                      Waitlist
                    </span>
                  ) : activeAlloc ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFF5D6] text-[#9A6F0D] border border-[#E9D189] text-[10.5px] font-bold">
                      Due
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F1F5F3] text-[#647E74] border border-[#DCE6E0] text-[10.5px] font-bold">
                      Awaiting
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Total Payable Row */}
            <div className="flex items-end justify-between gap-3 pt-0.5">
              <div>
                <div className="text-sm sm:text-base font-extrabold text-[#08211A]">
                  Total Payable
                </div>
                <div className="text-[11px] text-[#647E74]">
                  {remainingPayable === 0
                    ? 'All active fees settled'
                    : !app
                    ? 'Save Step 1 in 4-Step Application to pay'
                    : 'Remaining amount to pay'}
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl sm:text-[1.7rem] font-extrabold text-[#08211A] tabular-nums tracking-tight leading-none">
                  ₹{remainingPayable.toLocaleString('en-IN')}
                </div>
                <div className="text-[10.5px] text-[#6E877D] mt-1">
                  {remainingPayable === 0
                    ? `Total Paid: ₹${(historyData?.total_paid ?? 0).toLocaleString('en-IN')}`
                    : '(Inclusive of all charges)'}
                </div>
              </div>
            </div>

            {/* Primary Burnished Gold CTA or Verified Settlement Banner */}
            {verifiedPayment ? (
              <div className="p-3.5 rounded-xl bg-[#EDF8F2] border border-[#BFE5D1] space-y-1 text-xs">
                <div className="flex items-center gap-1.5 font-extrabold text-[#0B5E43]">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  Fee Payment Verified &amp; Seat Confirmed
                </div>
                <div className="text-[11px] font-mono text-[#1E5B45]">
                  Receipt: {verifiedPayment.receipt_no} • Order: {verifiedPayment.gateway_order_id}
                </div>
                <div className="text-[11px] text-[#2B6650]">
                  Amount Paid: <strong>₹{verifiedPayment.amount.toLocaleString('en-IN')}.00</strong> ({verifiedPayment.status})
                </div>
              </div>
            ) : primaryAction ? (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={primaryAction.disabled}
                  onClick={primaryAction.onClick}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-b from-[#F2D678] via-[#E4BC49] to-[#D1A026] hover:brightness-105 active:scale-[0.99] disabled:opacity-60 text-[#06211A] border border-[#C39522]/60 text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_10px_22px_-10px_rgba(186,142,34,0.68)] transition-all"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>{processing ? 'Processing...' : primaryAction.label}</span>
                  {!processing && <ArrowRight className="w-4 h-4" />}
                </button>
                {/* Secondary seat lock shortcut if app fee is unpaid AND seat is already allotted */}
                {!appFeeVerified && activeAlloc && !verifiedPayment && !isWaitlisted && (
                  <button
                    type="button"
                    disabled={processing}
                    onClick={handleConfirmSeat}
                    className="w-full py-2 rounded-xl bg-[#F4F9F6] hover:bg-[#E7F2EC] border border-[#CEE0D6] text-xs font-bold text-[#0B5A42] flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Confirm Seat (@Version Lock) &amp; Pay ₹{activeAlloc.annual_fee.toLocaleString('en-IN')}
                  </button>
                )}
              </div>
            ) : !app ? (
              <Link
                to="/applicant/apply"
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-b from-[#F2D678] via-[#E4BC49] to-[#D1A026] hover:brightness-105 text-[#06211A] border border-[#C39522]/60 text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_10px_22px_-10px_rgba(186,142,34,0.68)] transition-all"
              >
                <FileText className="w-4 h-4" />
                Start 4-Step Application to Unlock Fees
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <div className="p-3 rounded-xl bg-[#F5F9F6] border border-[#DCE7E1] text-center text-xs font-semibold text-[#48685B]">
                {isWaitlisted
                  ? `Currently Waitlisted (#${activeAlloc.waitlist_no}). Seat fee unlocks when promoted.`
                  : 'Application fee paid. Tuition fee unlocks after merit seat allotment.'}
              </div>
            )}
          </div>

          {/* Payment Method Badges + SSL Security Strip */}
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] text-[#5D786E]">
              <span className="font-medium">Pay securely via</span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F7FAF8] border border-[#DCE7E1] text-[10.5px] font-extrabold text-[#16362B]">
                UPI
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F7FAF8] border border-[#DCE7E1] text-[10.5px] font-bold text-[#16362B]">
                <CreditCard className="w-3 h-3 text-[#0B6B4F]" /> Card
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F7FAF8] border border-[#DCE7E1] text-[10.5px] font-bold text-[#16362B]">
                <Landmark className="w-3 h-3 text-[#0B6B4F]" /> Net Banking
              </span>
            </div>

            <div className="rounded-xl bg-[#F0F7F3] border border-[#DCEAE2] px-3 py-2 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#2E5446]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0B7A57] shrink-0" />
              <span>256-bit SSL secured payment • Instant receipt on email</span>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Regal Offer Letter Certificate Card (6 cols) */}
        <div className="xl:col-span-6 rounded-2xl bg-white border border-[#DFEAE4] p-4 sm:p-6 shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] flex flex-col justify-between gap-4">
          {/* Card Header */}
          <div className="no-print flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#FCF4D9] border border-[#EBD48B] text-[#9A7214] flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2
                  className="text-xl sm:text-[1.45rem] font-bold text-[#08211A] leading-tight"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  Offer Letter
                </h2>
                <p className="text-[11.5px] text-[#647E74] mt-0.5 leading-snug">
                  Your seat confirmation for {cycleLabel}.
                </p>
              </div>
            </div>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${offerBadge.cls}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${offerBadge.dot}`} />
              {offerBadge.label}
            </span>
          </div>

          {/* Double-Bordered Cream & Gold Certificate Preview */}
          <div
            className="flex-1 rounded-xl border-2 border-[#E3D19B] p-1.5 shadow-[inset_0_0_24px_rgba(198,159,61,0.08)]"
            style={{
              background:
                'radial-gradient(ellipse 90% 80% at 50% 25%, #FFFFFF 0%, #FDFBF2 68%, #F6EFE0 100%)',
            }}
          >
            <div className="h-full rounded-lg border border-[#DCC47E] p-4 sm:p-5 flex flex-col justify-between gap-4 relative">
              {/* Top Crest & Institute Title */}
              <div className="text-center space-y-1">
                <svg viewBox="0 0 44 48" className="w-9 h-10 mx-auto" aria-hidden="true">
                  <defs>
                    <linearGradient id={crestGoldId} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#F0D47E" />
                      <stop offset="100%" stopColor="#A98225" />
                    </linearGradient>
                    <linearGradient id={crestBgId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0E4232" />
                      <stop offset="100%" stopColor="#041914" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M22 2 L40 9 V23 C40 34 32 42 22 46 C12 42 4 34 4 23 V9 Z"
                    fill={`url(#${crestBgId})`}
                    stroke={`url(#${crestGoldId})`}
                    strokeWidth="2.3"
                  />
                  <text
                    x="22"
                    y="29"
                    textAnchor="middle"
                    fill={`url(#${crestGoldId})`}
                    fontSize="14"
                    fontWeight="800"
                    fontFamily="Plus Jakarta Sans, Inter, sans-serif"
                  >
                    EA
                  </text>
                </svg>
                <div className="text-xs font-extrabold text-[#0B2C22] tracking-tight">
                  EduAdmit Admissions Portal
                </div>
                <div className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-[#8F7023]">
                  {verifiedPayment ? 'Official Offer Letter' : 'Provisional Offer Letter'}
                </div>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <span className="w-14 h-px bg-[#DFC98A]" />
                  <span className="w-1.5 h-1.5 rotate-45 bg-[#C8A138]" />
                  <span className="w-14 h-px bg-[#DFC98A]" />
                </div>
              </div>

              {/* Center Congratulatory Headline & Program Capsule */}
              <div className="text-center space-y-2.5">
                {activeAlloc && !isWaitlisted ? (
                  <>
                    <div className="flex items-center justify-center gap-1.5">
                      <h3
                        className="text-2xl sm:text-[1.95rem] font-bold text-[#08211A] leading-none"
                        style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                      >
                        Congratulations!
                      </h3>
                      <Sparkles className="w-5 h-5 text-[#D1A026] shrink-0" />
                    </div>
                    <div className="text-[11.5px] font-semibold text-[#5E786E]">
                      {verifiedPayment ? 'Admission Confirmed • Enrolled' : 'Seat Allotted • Provisional Offer'}
                    </div>
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#E5F3EC] border border-[#BBDCCC] text-[#083D2C] text-xs sm:text-[13px] font-extrabold max-w-full">
                      <GraduationCap className="w-4 h-4 text-[#0B7A57] shrink-0" />
                      <span className="truncate">
                        {activeAlloc.program_code} — {activeAlloc.program_title}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <h3
                      className="text-xl sm:text-2xl font-bold text-[#08211A]"
                      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    >
                      {isWaitlisted ? `Waitlisted #${activeAlloc.waitlist_no}` : 'Offer Letter Pending'}
                    </h3>
                    <p className="text-[11.5px] text-[#5E786E] max-w-sm mx-auto leading-relaxed">
                      {isWaitlisted
                        ? `You are on the statutory waiting list for ${activeAlloc.program_title}. Your offer letter activates automatically upon promotion.`
                        : 'Once the Admission Officer publishes the merit list and allots a seat, your official offer letter and QR code seal appear here.'}
                    </p>
                  </>
                )}
              </div>

              {/* 3-Column Student / ID / Rank Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center border-t border-b border-[#EADCB6] py-3">
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#7D704A]">
                    Student Name
                  </div>
                  <div className="text-xs font-extrabold text-[#08211A] mt-0.5 truncate">
                    {profile?.full_name ?? user?.full_name ?? '—'}
                  </div>
                </div>
                <div className="sm:border-l sm:border-r sm:border-[#EADCB6]">
                  <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#7D704A]">
                    Application ID
                  </div>
                  <div className="text-xs font-mono font-extrabold text-[#08211A] mt-0.5 truncate">
                    {app?.application_no ?? '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#7D704A]">
                    Merit Rank
                  </div>
                  <div className="text-xs font-extrabold text-[#08211A] mt-0.5">
                    {app?.merit_rank ? `#${app.merit_rank.toLocaleString('en-IN')}` : '—'}
                  </div>
                  {app?.composite_score !== null && app?.composite_score !== undefined && (
                    <div className="text-[9.5px] text-[#6E877D]">
                      Score: {app.composite_score}
                    </div>
                  )}
                </div>
              </div>

              {/* Certificate Footer: Details + Real QR Seal */}
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="space-y-1 text-[10.5px] text-[#4C655B]">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#0B7A57] shrink-0" />
                    <span>Intake: <strong>{cycleLabel}</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#0B7A57] shrink-0" />
                    <span>
                      BPUT Hi-Tech Institute
                      {activeAlloc ? ` • ${activeAlloc.quota_category} (R${activeAlloc.round_no})` : ''}
                    </span>
                  </div>
                  {verifiedPayment?.receipt_no ? (
                    <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#0B6B4F] font-bold">
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      Receipt: {verifiedPayment.receipt_no}
                    </div>
                  ) : activeAlloc?.expires_at ? (
                    <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#9A6F0D]">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      Expires: {formatDateShort(activeAlloc.expires_at)}
                    </div>
                  ) : null}
                </div>

                {verificationCode && qrPayload ? (
                  <div className="flex flex-col items-center text-center bg-white rounded-lg border border-[#E0CE9B] p-1.5 shadow-sm">
                    <QRCodeSVG value={qrPayload} size={68} level="M" />
                    <span className="text-[8px] font-mono font-bold text-[#0B4A36] mt-1">
                      {verificationCode.slice(0, 12)}
                    </span>
                    <Link
                      to="/verify-letter"
                      search={{ code: verificationCode }}
                      className="no-print text-[8px] font-bold text-[#0B6B4F] hover:underline"
                    >
                      Verify QR →
                    </Link>
                  </div>
                ) : (
                  <div className="w-20 h-20 rounded-lg border border-dashed border-[#D8C794] bg-white/60 flex flex-col items-center justify-center text-[9px] text-[#8F7F55] text-center p-1">
                    <ShieldCheck className="w-4 h-4 mb-0.5 text-[#B99A46]" />
                    QR Seal Pending
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Two Action Buttons Side by Side */}
          <div className="no-print grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!activeAlloc || isWaitlisted}
              onClick={handleDownloadPdf}
              className="py-2.5 px-3 rounded-xl bg-gradient-to-b from-[#F2D678] via-[#E4BC49] to-[#D1A026] hover:brightness-105 disabled:opacity-50 text-[#06211A] border border-[#C39522]/60 text-xs font-extrabold whitespace-nowrap flex items-center justify-center gap-1.5 shadow-[0_8px_18px_-10px_rgba(186,142,34,0.6)] transition-all"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              Download Offer PDF
            </button>
            <button
              type="button"
              disabled={!activeAlloc || isWaitlisted}
              onClick={() => window.print()}
              className="py-2.5 px-3 rounded-xl bg-white hover:bg-[#F3F8F5] disabled:opacity-50 text-[#083D2C] border border-[#BDD4C7] text-xs font-extrabold whitespace-nowrap flex items-center justify-center gap-1.5 transition-colors"
            >
              <IdCard className="w-3.5 h-3.5 text-[#0B6B4F] shrink-0" />
              Print Offer &amp; ID
            </button>
          </div>
        </div>
      </div>

      {/* ==================== FULL-WIDTH PAYMENT HISTORY CARD ==================== */}
      <div className="no-print rounded-2xl bg-white border border-[#DFEAE4] shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E7EFEA] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FCF4D9] border border-[#EBD48B] text-[#9A7214] flex items-center justify-center shrink-0">
              <Receipt className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2
                className="text-lg sm:text-[1.35rem] font-bold text-[#08211A] leading-tight"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Payment History
              </h2>
              <p className="text-[11.5px] text-[#647E74]">
                All your fee payments and receipts for {cycleLabel} • Total verified:{' '}
                <strong className="text-[#0B6B4F]">
                  ₹{(historyData?.total_paid ?? 0).toLocaleString('en-IN')}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#7D968C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPageIndex(0);
                }}
                placeholder="Search receipt or order ID..."
                className="h-[34px] w-48 sm:w-56 pl-8 pr-3 rounded-xl bg-[#F5F9F6] border border-[#DCE7E1] text-xs text-[#08211A] placeholder:text-[#8CA29A] focus:outline-none focus:border-[#0B6B4F]"
              />
            </div>
            {filteredTransactions.length > pageSize && (
              <button
                type="button"
                onClick={() => {
                  setPageSize(Math.max(5, filteredTransactions.length));
                  setPageIndex(0);
                }}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#0B6B4F] hover:underline whitespace-nowrap"
              >
                View all <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[660px]">
            <thead>
              <tr className="bg-[#F6FAF7] border-b border-[#E7EFEA] text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#647E74]">
                <th className="py-2.5 pl-4 sm:pl-5 pr-3">Receipt</th>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Amount</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 pr-4 sm:pr-5 text-right">Download</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0]">
              {historyLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#6E877D]">
                    Loading payment history...
                  </td>
                </tr>
              ) : pagedTransactions.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#6E877D]">
                    {searchQuery.trim()
                      ? 'No matching payment records found.'
                      : 'No online fee transactions yet.'}
                  </td>
                </tr>
              ) : (
                pagedTransactions.items.map((row: FeePaymentModel) => {
                  const isPaid = row.status === 'VERIFIED';
                  const dt = row.paid_at ?? row.created_at;
                  const isAppFee = row.fee_type === 'APPLICATION_FEE';
                  return (
                    <tr key={row.pay_id} className="hover:bg-[#F8FBF9] transition-colors">
                      <td className="py-3 pl-4 sm:pl-5 pr-3 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-[#F2F7F4] border border-[#DCE7E1] text-[#355A4C] flex items-center justify-center shrink-0">
                            {isAppFee ? <FileText className="w-3.5 h-3.5" /> : <Calendar className="w-3.5 h-3.5" />}
                          </div>
                          <span className="font-mono text-xs font-extrabold text-[#08211A]">
                            {row.receipt_no ?? row.gateway_order_id}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-xs font-bold text-[#08211A]">
                          {isAppFee ? 'Application Fee' : 'Admission Tuition Fee'}
                        </div>
                        <div className="text-[11px] font-mono text-[#6E877D] truncate max-w-[260px]">
                          {(row.payment_method ?? 'Razorpay')} • {row.gateway_payment_id ?? row.gateway_order_id}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="text-xs font-semibold text-[#18332B]">{formatDateShort(dt)}</div>
                        <div className="text-[10.5px] text-[#6E877D]">{formatTimeShort(dt)}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="text-xs sm:text-[13px] font-extrabold text-[#08211A] tabular-nums">
                          ₹{row.amount.toLocaleString('en-IN')}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {isPaid ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E5F4EC] text-[#0B6B4F] border border-[#BBE2D0] text-[10.5px] font-bold">
                            <Check className="w-3 h-3" /> Paid
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF0CE] text-[#7A5B10] border border-[#E7CE82] text-[10.5px] font-bold">
                            <Clock className="w-3 h-3" /> Pending
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-4 sm:pr-5 text-right whitespace-nowrap">
                        {isPaid ? (
                          <button
                            type="button"
                            onClick={() => handleDownloadReceiptPdf(row.pay_id, row.receipt_no)}
                            aria-label={`Download receipt ${row.receipt_no ?? row.pay_id}`}
                            className="inline-flex items-center justify-center w-9 h-8 rounded-lg bg-white hover:bg-[#EDF6F1] border border-[#D4E2DA] text-[#0B6B4F] transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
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
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gradient-to-b from-[#F2D678] to-[#D4A429] text-[#06211A] text-[11px] font-extrabold hover:brightness-105"
                          >
                            Pay
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredTransactions.length > pageSize && (
          <div className="border-t border-[#E7EFEA] bg-[#F8FBF9]">
            <Pagination
              pageIndex={pagedTransactions.pageIndex}
              pageSize={pagedTransactions.pageSize}
              totalItems={pagedTransactions.totalItems}
              onPageChange={setPageIndex}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPageIndex(0);
              }}
              pageSizeOptions={[5, 10, 20]}
            />
          </div>
        )}

        {/* Bottom Soft Mint Receipt Email Note */}
        <div className="bg-[#EEF7F3] border-t border-[#DCEAE2] px-4 sm:px-5 py-2.5 flex items-center gap-2 text-[11px] text-[#284D40]">
          <Info className="w-3.5 h-3.5 text-[#0B7A57] shrink-0" />
          <span>
            Receipts are also sent to your registered email{' '}
            <strong>{user?.email ?? 'on file'}</strong>.
          </span>
        </div>
      </div>

      {/* Compact Page Footer */}
      <div className="no-print pt-2 border-t border-[#DCE7E1] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#647E74]">
        <span>EduAdmit Admissions Portal • {cycleLabel}</span>
        <span>
          Need help?{' '}
          <Link to="/helpdesk" className="font-bold text-[#0B6B4F] hover:underline">
            Open Student Helpdesk →
          </Link>
        </span>
      </div>

      {/* ==================== RAZORPAY CHECKOUT MODAL ==================== */}
      <AnimatePresence>
        {checkoutOrder && (
          <div className="no-print fixed inset-0 z-50 bg-[#031410]/65 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              variants={springDrawer}
              initial="initial"
              animate="animate"
              exit="exit"
              className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#DCE7E1] space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FCF4D9] border border-[#EBD48B] text-[#9A7214] flex items-center justify-center">
                    <CreditCard className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-[#08211A]">Razorpay Gateway Checkout</h3>
                    <div className="text-[10.5px] text-[#647E74]">
                      {checkoutOrder.fee_type === 'APPLICATION_FEE'
                        ? 'Application Processing Fee'
                        : 'Admission Tuition Fee'}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#EDF5F0] border border-[#CFE2D7] text-[#0B6B4F]">
                  HMAC-SHA256
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-[#F5F9F6] border border-[#DCE7E1] space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-[#647E74]">Order ID</span>
                  <span className="font-mono font-bold text-[#08211A]">{checkoutOrder.gateway_order_id}</span>
                </div>
                <div className="flex justify-between gap-2 pt-2 border-t border-[#E1EBE5]">
                  <span className="text-[#647E74] font-semibold">Payable Amount</span>
                  <span className="font-mono font-extrabold text-[#0B6B4F] text-sm">
                    ₹{checkoutOrder.amount.toLocaleString('en-IN')}.00
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-[#5E786E] leading-relaxed">
                Confirming dispatches a cryptographically signed{' '}
                <code className="font-mono bg-[#EDF5F0] text-[#0B5A42] px-1 rounded">
                  X-Razorpay-Signature
                </code>{' '}
                callback to{' '}
                <code className="font-mono bg-[#EDF5F0] text-[#0B5A42] px-1 rounded">
                  /api/v1/webhooks/razorpay
                </code>.
              </p>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setCheckoutOrder(null)}
                  className="flex-1 py-2.5 rounded-xl bg-white border border-[#D4E2DA] text-xs font-bold text-[#48685B] hover:bg-[#F5F9F6]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={processing}
                  onClick={handleCompleteRazorpayWebhook}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-b from-[#F2D678] via-[#E4BC49] to-[#D1A026] hover:brightness-105 text-[#06211A] border border-[#C39522]/60 text-xs font-extrabold"
                >
                  {processing ? 'Verifying...' : 'Complete Payment'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
