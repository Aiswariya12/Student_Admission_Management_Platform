import React, { useEffect, useId, useState } from 'react';
import { motion } from 'framer-motion';
import { QrCode, ShieldCheck, ShieldAlert, Search, Camera, CheckCircle2, Copy } from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError } from '../lib/api.ts';
import { pageVariants } from '../lib/motion.ts';
import type { VerifyLetterResponseModel } from '../common/models.ts';
import { PageHeader, StatusBadge } from '../common/components/UiPrimitives.tsx';

export function VerifyLetterPage() {
  const uid = useId().replace(/:/g, '');
  const crestGoldId = `verifyCrestGold-${uid}`;
  const crestBgId = `verifyCrestBg-${uid}`;
  const [codeInput, setCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyLetterResponseModel | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scanningCamera, setScanningCamera] = useState(false);

  const runVerification = async (rawCode: string) => {
    const trimmed = rawCode.trim();
    if (!trimmed) {
      toast.warning('Enter or scan a QR verification code or Application ID.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setResult(null);
    try {
      const res = await apiFetch<VerifyLetterResponseModel>(
        `/api/v1/verify-letter?code=${encodeURIComponent(trimmed)}`
      );
      setResult(res);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Verification failed.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (code && code.trim()) {
      setCodeInput(code.trim());
      void runVerification(code.trim());
    }
  }, []);

  const handleCameraScan = async () => {
    const w = window as unknown as {
      BarcodeDetector?: new (opts: { formats: string[] }) => {
        detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
      };
    };
    if (!navigator.mediaDevices?.getUserMedia || !w.BarcodeDetector) {
      toast.info(
        'Camera BarcodeDetector is unavailable in this browser. Paste your QR value or scan directly with a phone camera.'
      );
      return;
    }

    setScanningCamera(true);
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      const video = document.createElement('video');
      video.srcObject = stream;
      await video.play();

      const detector = new w.BarcodeDetector({ formats: ['qr_code'] });
      let found: string | null = null;
      for (let i = 0; i < 20; i++) {
        const codes = await detector.detect(video);
        if (codes.length > 0 && codes[0].rawValue) {
          found = codes[0].rawValue;
          break;
        }
        await new Promise((r) => setTimeout(r, 250));
      }
      if (found) {
        setCodeInput(found);
        toast.success('QR code scanned!');
        await runVerification(found);
      } else {
        toast.warning('No QR code detected. Try holding the letter QR steady or paste the code.');
      }
    } catch {
      toast.error('Camera permission denied or unavailable.');
    } finally {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      setScanningCamera(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runVerification(codeInput);
  };

  const copyToken = async (token?: string) => {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      toast.success('Verification token copied.');
    } catch {
      toast.info('Copy unavailable in this browser context.');
    }
  };

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-4 max-w-4xl mx-auto"
    >
      <PageHeader
        breadcrumb="/ verify-letter"
        title="QR Code Admission Letter Verification"
        subtitle="Scan a Digital Student ID / Admission Letter QR code or enter its verification token to validate authenticity"
        badge={
          <span className="px-3 py-1 rounded-full bg-[#FAF0CE] border border-[#E6CE82] text-[#7A5B10] text-xs font-bold">
            Cryptographic HMAC-SHA256
          </span>
        }
      />

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white border border-[#DFEAE4] p-4 sm:p-6 shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] space-y-3"
      >
        <label className="block text-xs font-bold text-[#08211A]">
          Verification Code (<span className="font-mono text-[#0B6B4F]">EDU-VRF-...</span>), QR Payload, or Application ID
        </label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <QrCode className="w-4 h-4 text-[#0B6B4F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Paste QR URL / EDU-VRF-... token or Application ID"
              className="w-full h-[40px] glass-input rounded-xl pl-9 pr-3 text-xs font-mono text-[#08211A]"
            />
          </div>
          <button
            type="button"
            disabled={scanningCamera}
            onClick={handleCameraScan}
            className="inline-flex items-center justify-center gap-1.5 px-4 h-[40px] rounded-xl bg-[#F4F9F6] hover:bg-[#E7F2EC] border border-[#CEE0D6] text-xs font-bold text-[#0B5A42] disabled:opacity-60 transition-colors"
          >
            <Camera className="w-4 h-4 text-[#0B6B4F]" />
            {scanningCamera ? 'Scanning...' : 'Scan Camera QR'}
          </button>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-5 h-[40px] rounded-xl bg-gradient-to-b from-[#F2D678] via-[#E4BC49] to-[#D1A026] hover:brightness-105 text-[#06211A] border border-[#C39522]/60 text-xs font-extrabold disabled:opacity-60 shadow-sm transition-all"
          >
            <Search className="w-4 h-4" />
            {loading ? 'Verifying...' : 'Verify Letter'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#647E74] pt-0.5">
          <span>Accepted formats:</span>
          <span className="px-2 py-0.5 rounded-full bg-[#F1F6F3] border border-[#DCE7E1] font-mono text-[#264238]">EDU-VRF-...</span>
          <span className="px-2 py-0.5 rounded-full bg-[#F1F6F3] border border-[#DCE7E1] font-mono text-[#264238]">EDU-2027-...</span>
          <span className="px-2 py-0.5 rounded-full bg-[#F1F6F3] border border-[#DCE7E1] font-mono text-[#264238]">Full QR URL</span>
        </div>
      </form>

      {errorMsg && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl p-5 border border-rose-200 bg-rose-50/85 flex items-start gap-3"
        >
          <ShieldAlert className="w-6 h-6 text-rose-600 shrink-0" />
          <div>
            <div className="text-sm font-extrabold text-rose-900">Verification Failed</div>
            <p className="text-xs text-rose-700 mt-0.5">{errorMsg}</p>
          </div>
        </motion.div>
      )}

      {result && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border-2 border-[#E3D19B] p-1.5 shadow-[0_18px_40px_-20px_rgba(5,29,23,0.22)]"
          style={{
            background:
              'radial-gradient(ellipse 90% 80% at 50% 25%, #FFFFFF 0%, #FDFBF2 68%, #F6EFE0 100%)',
          }}
        >
          <div className="rounded-xl border border-[#DCC47E] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EADCB6] pb-4">
              <div className="flex items-center gap-3">
                <svg viewBox="0 0 44 48" className="w-10 h-11 shrink-0" aria-hidden="true">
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
                <div>
                  <div className="flex items-center gap-1.5">
                    {result.verified ? (
                      <ShieldCheck className="w-4 h-4 text-[#0B7A57]" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-[#9A7214]" />
                    )}
                    <h2
                      className="text-lg font-bold text-[#08211A]"
                      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    >
                      {result.verified
                        ? 'Authentic Institutional Admission Record'
                        : 'Provisional / Unallotted Application Record'}
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#6E664B] mt-0.5">
                    <span>Token: {result.verification_code}</span>
                    {result.verification_code && (
                      <button
                        type="button"
                        onClick={() => copyToken(result.verification_code)}
                        className="inline-flex items-center gap-1 text-[#0B6B4F] hover:underline font-sans font-bold"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                    )}
                  </div>
                </div>
              </div>
              {result.application_status && <StatusBadge status={result.application_status} />}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-white/85 border border-[#EADCB6] p-3.5">
                <div className="text-[10px] font-bold text-[#7D704A] uppercase tracking-wider">Candidate Name</div>
                <div className="font-extrabold text-[#08211A] mt-0.5">{result.candidate_name}</div>
              </div>
              <div className="rounded-xl bg-white/85 border border-[#EADCB6] p-3.5">
                <div className="text-[10px] font-bold text-[#7D704A] uppercase tracking-wider">Application No</div>
                <div className="font-mono font-extrabold text-[#0B6B4F] mt-0.5">
                  {result.application_no}
                </div>
              </div>
              <div className="rounded-xl bg-white/85 border border-[#EADCB6] p-3.5">
                <div className="text-[10px] font-bold text-[#7D704A] uppercase tracking-wider">Academic Cycle</div>
                <div className="font-bold text-[#08211A] mt-0.5">
                  {result.cycle_year} ({result.category})
                </div>
              </div>
              <div className="rounded-xl bg-[#E5F4EC] border border-[#BBE2D0] p-3.5 sm:col-span-2">
                <div className="text-[10px] font-bold text-[#0B6B4F] uppercase tracking-wider">
                  Allotted / Applied Program
                </div>
                <div className="font-extrabold text-[#08211A] mt-0.5">
                  {result.program_code} — {result.program_title}
                </div>
                <div className="text-[11px] text-[#3B6253]">{result.department}</div>
              </div>
              <div className="rounded-xl bg-white/85 border border-[#EADCB6] p-3.5">
                <div className="text-[10px] font-bold text-[#7D704A] uppercase tracking-wider">Merit &amp; Quota</div>
                <div className="font-mono font-bold text-[#08211A] mt-0.5">
                  {result.merit_rank ? `Rank #${result.merit_rank}` : 'Rank Pending'}{' '}
                  {result.allotted_quota ? `• ${result.allotted_quota}` : ''}
                </div>
              </div>
              {result.payment_receipt_no && (
                <div className="p-3.5 rounded-xl bg-[#EDF8F2] border border-[#BFE5D1] sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#0B5E43]">
                    Tuition Receipt Verified: <span className="font-mono">{result.payment_receipt_no}</span>
                  </span>
                  <span className="font-mono font-extrabold text-[#0B6B4F]">
                    ₹{(result.paid_amount ?? 0).toLocaleString('en-IN')}.00
                  </span>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
