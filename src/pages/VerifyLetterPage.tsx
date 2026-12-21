import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { QrCode, ShieldCheck, ShieldAlert, Search, Camera, CheckCircle2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError } from '../lib/api.ts';
import { pageVariants } from '../lib/motion.ts';
import type { VerifyLetterResponseModel } from '../common/models.ts';
import { PageHeader, StatusBadge } from '../common/components/UiPrimitives.tsx';

export function VerifyLetterPage() {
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

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-4 max-w-4xl mx-auto"
    >
      <PageHeader
        title="QR Code Admission Letter Verification"
        subtitle="Scan a Digital Student ID / Admission Letter QR code or enter its verification token to validate authenticity"
        badge={
          <span className="px-3 py-1 rounded-full glass-pill text-blue-700 text-xs font-bold">
            Cryptographic HMAC-SHA256
          </span>
        }
      />

      <form onSubmit={handleSubmit} className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
        <label className="block text-xs font-bold text-slate-700">
          Verification Code (`EDU-VRF-...`), QR Payload, or Application ID (`EDU-2027-...`)
        </label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <QrCode className="w-4 h-4 text-blue-600 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Paste QR code URL / EDU-VRF-EDU-2027-... token or EDU-2027-XXXXX"
              className="w-full glass-input rounded-xl pl-9 pr-3 py-2.5 text-xs font-mono text-slate-900"
            />
          </div>
          <button
            type="button"
            disabled={scanningCamera}
            onClick={handleCameraScan}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl glass-pill text-xs font-bold text-slate-800 hover:bg-white disabled:opacity-60"
          >
            <Camera className="w-4 h-4 text-blue-600" />
            {scanningCamera ? 'Scanning...' : 'Scan Camera QR'}
          </button>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl glass-btn-primary text-xs font-bold disabled:opacity-60"
          >
            <Search className="w-4 h-4" />
            {loading ? 'Verifying...' : 'Verify Letter'}
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="glass-panel rounded-2xl p-5 border border-rose-200 bg-rose-50/70 flex items-start gap-3">
          <ShieldAlert className="w-6 h-6 text-rose-600 shrink-0" />
          <div>
            <div className="text-sm font-extrabold text-rose-900">Verification Failed</div>
            <p className="text-xs text-rose-700 mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}

      {result && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={`glass-panel rounded-2xl p-5 sm:p-6 space-y-4 border ${
            result.verified ? 'border-emerald-200' : 'border-amber-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-100/70 pb-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-sm ${
                  result.verified
                    ? 'bg-gradient-to-br from-emerald-500 to-teal-600'
                    : 'bg-gradient-to-br from-amber-500 to-orange-600'
                }`}
              >
                {result.verified ? (
                  <ShieldCheck className="w-6 h-6" />
                ) : (
                  <CheckCircle2 className="w-6 h-6" />
                )}
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  {result.verified
                    ? 'Authentic Institutional Admission Record'
                    : 'Provisional / Unallotted Application Record'}
                </h2>
                <div className="text-[11px] font-mono text-slate-500">
                  Token: {result.verification_code}
                </div>
              </div>
            </div>
            {result.application_status && <StatusBadge status={result.application_status} />}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-white/75 border border-white">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Candidate Name</div>
              <div className="font-extrabold text-slate-900 mt-0.5">{result.candidate_name}</div>
            </div>
            <div className="p-3 rounded-xl bg-white/75 border border-white">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Application No</div>
              <div className="font-mono font-extrabold text-blue-700 mt-0.5">
                {result.application_no}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white/75 border border-white">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Academic Cycle</div>
              <div className="font-bold text-slate-900 mt-0.5">
                {result.cycle_year} ({result.category})
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white/75 border border-white sm:col-span-2">
              <div className="text-[10px] font-bold text-slate-500 uppercase">
                Allotted / Applied Program
              </div>
              <div className="font-extrabold text-slate-900 mt-0.5">
                {result.program_code} — {result.program_title}
              </div>
              <div className="text-[11px] text-slate-500">{result.department}</div>
            </div>
            <div className="p-3 rounded-xl bg-white/75 border border-white">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Merit &amp; Quota</div>
              <div className="font-mono font-bold text-slate-900 mt-0.5">
                {result.merit_rank ? `Rank #${result.merit_rank}` : 'Rank Pending'}{' '}
                {result.allotted_quota ? `• ${result.allotted_quota}` : ''}
              </div>
            </div>
            {result.payment_receipt_no && (
              <div className="p-3 rounded-xl bg-emerald-50/75 border border-emerald-200 sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-emerald-800">
                  Tuition Receipt Verified: <span className="font-mono">{result.payment_receipt_no}</span>
                </span>
                <span className="font-mono font-extrabold text-emerald-700">
                  INR {(result.paid_amount ?? 0).toLocaleString('en-IN')}.00
                </span>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
