import React, { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Compass,
  Mail,
  MessageSquare,
  Phone,
  QrCode,
  RotateCcw,
  Send,
  ShieldCheck,
  User,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError, getStoredUser } from '../lib/api.ts';
import { pageVariants } from '../lib/motion.ts';
import {
  validateEmail,
  validatePhone,
  type ContactMessageModel,
  type EligibilityMatrixResponseModel,
} from '../common/models.ts';
import { AlertBanner, PageHeader } from '../common/components/UiPrimitives.tsx';

const QUICK_TOPICS = [
  'Admission Eligibility & Cutoffs',
  'Application Form & Documents',
  'Fee Payment & Receipts',
  'Counseling & Seat Allotment',
];

export function ContactPage() {
  const user = getStoredUser();

  const { data: portalMeta } = useQuery({
    queryKey: ['public-programs'],
    queryFn: () => apiFetch<EligibilityMatrixResponseModel>('/api/v1/programs/eligibility'),
    staleTime: 60_000,
  });

  const cycleLabel = portalMeta?.cycle?.year_label ?? 'AY 2027-28';

  const [fullName, setFullName] = useState(user?.full_name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedReceipt, setSubmittedReceipt] = useState<ContactMessageModel | null>(null);

  const clearErr = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (serverError) setServerError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const errs: Record<string, string> = {};
    if (fullName.trim().length < 2) errs.fullName = 'Full name must be at least 2 characters.';
    const emailErr = validateEmail(email);
    if (emailErr) errs.email = emailErr;
    const phoneErr = validatePhone(phone);
    if (phoneErr) errs.phone = phoneErr;
    if (subject.trim().length < 3) errs.subject = 'Subject must be at least 3 characters.';
    if (message.trim().length < 10) errs.message = 'Please enter at least 10 characters describing your inquiry.';

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      toast.error('Please fix the highlighted fields before sending.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string; contact: ContactMessageModel }>(
        '/api/v1/public/contact',
        {
          method: 'POST',
          body: JSON.stringify({
            full_name: fullName.trim(),
            email: email.trim(),
            phone: phone.trim() || null,
            subject: subject.trim(),
            message: message.trim(),
          }),
        }
      );
      setSubmittedReceipt(res.contact);
      toast.success(`Inquiry sent (${res.contact.reference_no}). Super Admin will review it.`);
      setSubject('');
      setMessage('');
      setPhone('');
      if (!user) {
        setFullName('');
        setEmail('');
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to submit inquiry right now.';
      setServerError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-4 max-w-[1200px] mx-auto"
    >
      <PageHeader
        breadcrumb="/ contact"
        title="Contact Admissions Administration"
        subtitle={`Send a direct inquiry for ${cycleLabel}. Every submitted message is routed to the Super Admin office desk.`}
        badge={
          <span className="px-3 py-1 rounded-full bg-[#FAF0CE] border border-[#E6CE82] text-[#7A5B10] text-xs font-bold">
            Public Inquiry Desk • {cycleLabel}
          </span>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* LEFT DARK FOREST EMERALD INSTITUTION CARD */}
        <div
          className="lg:col-span-5 rounded-2xl p-5 sm:p-7 text-white flex flex-col justify-between gap-6 border border-[#164B3B] shadow-[0_20px_42px_-20px_rgba(4,24,19,0.48)] relative overflow-hidden"
          style={{
            background:
              'radial-gradient(ellipse 75% 55% at 15% 15%, rgba(16,185,129,0.20) 0%, transparent 65%), radial-gradient(ellipse 55% 45% at 88% 85%, rgba(229,193,88,0.16) 0%, transparent 62%), linear-gradient(155deg, #041A14 0%, #072A20 55%, #041611 100%)',
          }}
        >
          <div className="space-y-4 relative z-10">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-[#E5C158]/35 text-[11px] font-bold text-[#F0D47E]">
              <ShieldCheck className="w-3.5 h-3.5" /> Official Institutional Channel
            </span>

            <h2
              className="text-2xl sm:text-[1.9rem] font-bold leading-tight text-white"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Have a question before applying?{' '}
              <span className="italic text-[#E5C158]">Write directly to us.</span>
            </h2>

            <p className="text-xs text-[#A9C4B9] leading-relaxed">
              No login is required to send a contact inquiry. Messages submitted here are logged directly
              for review by the <strong className="text-white">Super Admin</strong> desk.
            </p>

            <div className="space-y-3 pt-2 border-t border-white/10">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/10 border border-[#E5C158]/30 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4 text-[#E5C158]" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">BPUT Hi-Tech Institute of Technology</div>
                  <div className="text-[11px] text-[#98B9AC] mt-0.5">Central Admissions Administration Cell</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/10 border border-[#E5C158]/30 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-[#6EE7B7]" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Direct Super Admin Visibility</div>
                  <div className="text-[11px] text-[#98B9AC] mt-0.5">
                    Every submission receives a trackable <span className="font-mono text-[#E5C158]">CNT-2027-XXXXX</span> ID.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 relative z-10 pt-3 border-t border-white/10">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#DFC066]">
              Self-Service Portals
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/eligibility"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/16 border border-white/15 text-[11px] font-semibold text-white transition-colors"
              >
                <Compass className="w-3.5 h-3.5 text-[#E5C158]" /> Eligibility Matrix
              </Link>
              <Link
                to="/schedule"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/16 border border-white/15 text-[11px] font-semibold text-white transition-colors"
              >
                <CalendarClock className="w-3.5 h-3.5 text-[#6EE7B7]" /> Admission Schedule
              </Link>
              <Link
                to="/verify-letter"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/16 border border-white/15 text-[11px] font-semibold text-white transition-colors"
              >
                <QrCode className="w-3.5 h-3.5 text-[#E5C158]" /> Verify Letter QR
              </Link>
            </div>
          </div>
        </div>

        {/* RIGHT PUBLIC CONTACT FORM OR RECEIPT CARD */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-[#DFEAE4] p-5 sm:p-7 shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] flex flex-col justify-between">
          {submittedReceipt ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="my-auto space-y-5 text-center py-4"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#E5F4EC] border border-[#BBE2D0] text-[#0B7A57] flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF0CE] border border-[#E6CE82] text-[#7A5B10] font-mono text-xs font-extrabold">
                  {submittedReceipt.reference_no}
                </div>
                <h2
                  className="text-2xl font-bold text-[#08211A]"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  Inquiry Sent Successfully
                </h2>
                <p className="text-xs text-[#647E74] max-w-md mx-auto leading-relaxed">
                  Thank you, <strong>{submittedReceipt.full_name}</strong>. Your message has been stored and
                  is now visible in the <strong>Super Admin</strong> Public Contacts inbox.
                </p>
              </div>

              <div className="max-w-md mx-auto rounded-2xl bg-[#F5F9F6] border border-[#DCE7E1] p-4 text-left space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-[#647E74]">Email</span>
                  <span className="font-semibold text-[#08211A]">{submittedReceipt.email}</span>
                </div>
                {submittedReceipt.phone && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#647E74]">Phone</span>
                    <span className="font-mono font-semibold text-[#08211A]">{submittedReceipt.phone}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-[#647E74]">Subject</span>
                  <span className="font-bold text-[#08211A] text-right">{submittedReceipt.subject}</span>
                </div>
                <div className="pt-2 border-t border-[#E2ECE6]">
                  <div className="text-[#647E74] mb-1">Message</div>
                  <p className="text-[#203830] leading-relaxed whitespace-pre-wrap">{submittedReceipt.message}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setSubmittedReceipt(null)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-b from-[#F2D678] via-[#E4BC49] to-[#D1A026] hover:brightness-105 text-[#06211A] border border-[#C39522]/60 text-xs font-extrabold"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Send Another Inquiry
                </button>
                <Link
                  to="/"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F4F9F6] border border-[#CEE0D6] text-xs font-bold text-[#0B5A42] hover:bg-[#E7F2EC]"
                >
                  Return to Portal <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <h2
                  className="text-xl font-bold text-[#08211A]"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  Send a Public Message
                </h2>
                <p className="text-xs text-[#647E74] mt-0.5">
                  All fields marked with <span className="text-rose-500 font-bold">*</span> go directly to the Super Admin desk.
                </p>
              </div>

              {serverError && <AlertBanner type="err" message={serverError} />}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#203830] mb-1">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-[#7D968C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={fullName}
                      placeholder="e.g. Ananya Das"
                      onChange={(e) => {
                        setFullName(e.target.value);
                        clearErr('fullName');
                      }}
                      className={`w-full h-[38px] pl-8.5 pr-3 rounded-xl bg-white border text-xs text-[#08211A] placeholder:text-[#98ADA5] focus:outline-none focus:ring-2 focus:ring-emerald-600/15 ${
                        fieldErrors.fullName ? 'border-rose-400 bg-rose-50/40' : 'border-[#D5E1DA] focus:border-[#0B6B4F]'
                      }`}
                    />
                  </div>
                  {fieldErrors.fullName && (
                    <p className="text-[10.5px] font-semibold text-rose-600 mt-1">{fieldErrors.fullName}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#203830] mb-1">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-[#7D968C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={email}
                      placeholder="you@example.com"
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearErr('email');
                      }}
                      className={`w-full h-[38px] pl-8.5 pr-3 rounded-xl bg-white border text-xs text-[#08211A] placeholder:text-[#98ADA5] focus:outline-none focus:ring-2 focus:ring-emerald-600/15 ${
                        fieldErrors.email ? 'border-rose-400 bg-rose-50/40' : 'border-[#D5E1DA] focus:border-[#0B6B4F]'
                      }`}
                    />
                  </div>
                  {fieldErrors.email && (
                    <p className="text-[10.5px] font-semibold text-rose-600 mt-1">{fieldErrors.email}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#203830] mb-1">
                    Phone Number (Optional)
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-[#7D968C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      value={phone}
                      placeholder="e.g. +91 9876543210"
                      onChange={(e) => {
                        setPhone(e.target.value);
                        clearErr('phone');
                      }}
                      className={`w-full h-[38px] pl-8.5 pr-3 rounded-xl bg-white border text-xs text-[#08211A] placeholder:text-[#98ADA5] focus:outline-none focus:ring-2 focus:ring-emerald-600/15 ${
                        fieldErrors.phone ? 'border-rose-400 bg-rose-50/40' : 'border-[#D5E1DA] focus:border-[#0B6B4F]'
                      }`}
                    />
                  </div>
                  {fieldErrors.phone && (
                    <p className="text-[10.5px] font-semibold text-rose-600 mt-1">{fieldErrors.phone}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#203830] mb-1">
                    Subject <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <MessageSquare className="w-3.5 h-3.5 text-[#7D968C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={subject}
                      placeholder="What is your inquiry about?"
                      onChange={(e) => {
                        setSubject(e.target.value);
                        clearErr('subject');
                      }}
                      className={`w-full h-[38px] pl-8.5 pr-3 rounded-xl bg-white border text-xs text-[#08211A] placeholder:text-[#98ADA5] focus:outline-none focus:ring-2 focus:ring-emerald-600/15 ${
                        fieldErrors.subject ? 'border-rose-400 bg-rose-50/40' : 'border-[#D5E1DA] focus:border-[#0B6B4F]'
                      }`}
                    />
                  </div>
                  {fieldErrors.subject && (
                    <p className="text-[10.5px] font-semibold text-rose-600 mt-1">{fieldErrors.subject}</p>
                  )}
                </div>
              </div>

              {/* Interactive Topic Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10.5px] font-semibold text-[#647E74]">Quick topics:</span>
                {QUICK_TOPICS.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => {
                      setSubject(topic);
                      clearErr('subject');
                    }}
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border transition-colors ${
                      subject === topic
                        ? 'bg-[#063B2C] text-white border-[#063B2C]'
                        : 'bg-[#F4F9F6] text-[#284D40] border-[#DCE7E1] hover:border-[#0B6B4F]/40'
                    }`}
                  >
                    {topic}
                  </button>
                ))}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-[#203830]">
                    Your Message <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[10px] font-mono text-[#7D968C]">
                    {message.trim().length} chars (min 10)
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={message}
                  placeholder="Write your question, admission details, or request clearly..."
                  onChange={(e) => {
                    setMessage(e.target.value);
                    clearErr('message');
                  }}
                  className={`w-full rounded-xl bg-white border p-3 text-xs text-[#08211A] placeholder:text-[#98ADA5] focus:outline-none focus:ring-2 focus:ring-emerald-600/15 ${
                    fieldErrors.message ? 'border-rose-400 bg-rose-50/40' : 'border-[#D5E1DA] focus:border-[#0B6B4F]'
                  }`}
                />
                {fieldErrors.message && (
                  <p className="text-[10.5px] font-semibold text-rose-600 mt-1">{fieldErrors.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-b from-[#F2D678] via-[#E4BC49] to-[#D1A026] hover:brightness-105 disabled:opacity-60 text-[#06211A] border border-[#C39522]/60 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_10px_22px_-10px_rgba(186,142,34,0.6)] transition-all"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'Sending Inquiry...' : 'Submit Inquiry to Super Admin'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </motion.div>
  );
}
