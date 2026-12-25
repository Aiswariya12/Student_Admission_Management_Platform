import { useEffect, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useForm } from '@tanstack/react-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Save, Upload, Lock, ArrowRight, ArrowLeft, FileText } from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch, ApiError } from '../lib/api.ts';
import { pageVariants } from '../lib/motion.ts';
import {
  CATEGORY_LABELS,
  DOC_TYPE_LABELS,
  MANDATORY_DOC_TYPES,
  type CategoryType,
  type DocTypeType,
} from '../../shared/types.ts';
import {
  validatePercentage,
  validatePhone,
  validateRank,
  validateUploadFile,
  type ApplicantDashboardModel,
  type EligibilityMatrixResponseModel,
} from '../common/models.ts';
import { SkeletonTable } from '../common/components/Skeleton.tsx';
import { AlertBanner, ErrorRetryCard, PageHeader, StatusBadge } from '../common/components/UiPrimitives.tsx';

export function ApplicationFormPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(1);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [uploadingType, setUploadingType] = useState<string | null>(null);
  const hydratedProfileRef = useRef<number | null>(null);
  const hydratedAppRef = useRef<number | null>(null);

  const { data: dash, isLoading, isError, refetch } = useQuery({
    queryKey: ['applicant-dashboard'],
    queryFn: () => apiFetch<ApplicantDashboardModel>('/api/v1/applicant/dashboard'),
  });

  const { data: progData } = useQuery({
    queryKey: ['public-programs'],
    queryFn: () => apiFetch<EligibilityMatrixResponseModel>('/api/v1/programs/eligibility'),
  });

  const programs = progData?.programs ?? [];
  const isDocsLocked = Boolean(
    dash?.application?.status &&
      ['VERIFIED', 'SEAT_ALLOTTED', 'WAITLISTED', 'ENROLLED', 'REJECTED'].includes(dash.application.status)
  );
  const isFinalSubmitted = Boolean(
    dash?.application?.status &&
      !['DRAFT', 'QUERY_RAISED'].includes(dash.application.status)
  );

  const form = useForm({
    defaultValues: {
      full_name: String(dash?.profile?.full_name ?? ''),
      dob: String(dash?.profile?.dob ?? ''),
      gender: String(dash?.profile?.gender ?? 'Prefer not to say'),
      phone: String(dash?.profile?.phone ?? ''),
      guardian_name: String(dash?.profile?.guardian_name ?? ''),
      address: String(dash?.profile?.address ?? ''),
      category: (String(dash?.profile?.category ?? 'UNRESERVED') as CategoryType),
      board_x_name: String(dash?.profile?.board_x_name ?? 'CBSE'),
      board_x_pct: Number(dash?.profile?.board_x_pct ?? 0),
      board_xii_name: String(dash?.profile?.board_xii_name ?? 'CBSE'),
      board_xii_pct: Number(dash?.profile?.board_xii_pct ?? 0),
      board_xii_core_pct: Number(dash?.profile?.board_xii_core_pct ?? 0),
      stream: String(dash?.profile?.stream ?? 'PCM'),
      entrance_exam: String(dash?.profile?.entrance_exam ?? 'JEE Main 2027'),
      entrance_roll_no: String(dash?.profile?.entrance_roll_no ?? ''),
      entrance_pct: Number(dash?.profile?.entrance_pct ?? 0),
      all_india_rank: dash?.profile?.all_india_rank !== null && dash?.profile?.all_india_rank !== undefined
        ? String(dash.profile.all_india_rank)
        : '',
      pref1_prog_id: Number(dash?.application?.pref1_prog_id ?? programs[0]?.program_id ?? 1),
      pref2_prog_id: dash?.application?.pref2_prog_id ? Number(dash.application.pref2_prog_id) : (null as number | null),
      pref3_prog_id: dash?.application?.pref3_prog_id ? Number(dash.application.pref3_prog_id) : (null as number | null),
      dpdp_consent: Boolean(dash?.profile?.dpdp_consent ?? true),
      declaration_accepted: Boolean(dash?.application?.declaration_accepted),
    },
    onSubmit: async ({ value }) => {
      await saveApplication('SUBMIT', value);
    },
  });

  useEffect(() => {
    if (dash?.profile && hydratedProfileRef.current !== dash.profile.profile_id) {
      hydratedProfileRef.current = dash.profile.profile_id;
      form.setFieldValue('full_name', String(dash.profile.full_name ?? ''));
      form.setFieldValue('dob', String(dash.profile.dob ?? ''));
      form.setFieldValue('gender', String(dash.profile.gender ?? 'Prefer not to say'));
      form.setFieldValue('phone', String(dash.profile.phone ?? ''));
      form.setFieldValue('guardian_name', String(dash.profile.guardian_name ?? ''));
      form.setFieldValue('address', String(dash.profile.address ?? ''));
      form.setFieldValue('category', String(dash.profile.category ?? 'UNRESERVED') as CategoryType);
      form.setFieldValue('board_x_name', String(dash.profile.board_x_name ?? 'CBSE'));
      form.setFieldValue('board_x_pct', Number(dash.profile.board_x_pct ?? 0));
      form.setFieldValue('board_xii_name', String(dash.profile.board_xii_name ?? 'CBSE'));
      form.setFieldValue('board_xii_pct', Number(dash.profile.board_xii_pct ?? 0));
      form.setFieldValue('board_xii_core_pct', Number(dash.profile.board_xii_core_pct ?? 0));
      form.setFieldValue('stream', String(dash.profile.stream ?? 'PCM'));
      form.setFieldValue('entrance_exam', String(dash.profile.entrance_exam ?? 'JEE Main 2027'));
      form.setFieldValue('entrance_roll_no', String(dash.profile.entrance_roll_no ?? ''));
      form.setFieldValue('entrance_pct', Number(dash.profile.entrance_pct ?? 0));
      form.setFieldValue(
        'all_india_rank',
        dash.profile.all_india_rank !== null && dash.profile.all_india_rank !== undefined
          ? String(dash.profile.all_india_rank)
          : ''
      );
      form.setFieldValue('dpdp_consent', Boolean(dash.profile.dpdp_consent ?? true));
    }
    if (dash?.application && hydratedAppRef.current !== dash.application.app_id) {
      hydratedAppRef.current = dash.application.app_id;
      form.setFieldValue('pref1_prog_id', Number(dash.application.pref1_prog_id));
      form.setFieldValue('pref2_prog_id', dash.application.pref2_prog_id ? Number(dash.application.pref2_prog_id) : null);
      form.setFieldValue('pref3_prog_id', dash.application.pref3_prog_id ? Number(dash.application.pref3_prog_id) : null);
      form.setFieldValue('declaration_accepted', Boolean(dash.application.declaration_accepted));
    } else if (!dash?.application && hydratedAppRef.current === null && programs.length > 0 && !form.state.values.pref1_prog_id) {
      form.setFieldValue('pref1_prog_id', programs[0].program_id);
    }
  }, [dash, programs.length]);

  const clearFieldError = (...keys: string[]) => {
    setFieldErrors((prev) => {
      const hasAny = keys.some((k) => Boolean(prev[k]));
      if (!hasAny) return prev;
      const next = { ...prev };
      for (const k of keys) delete next[k];
      return next;
    });
    if (feedback?.type === 'err') {
      setFeedback(null);
    }
  };

  const validateFormValues = (vals: typeof form.state.values, isSubmit: boolean) => {
    const errs: Record<string, string> = {};
    if (vals.full_name.trim().length < 2) errs.full_name = 'Full name must be at least 2 characters.';
    if (!vals.dob) errs.dob = 'Date of birth is required.';
    if (isSubmit && !vals.phone.trim()) errs.phone = 'Mobile Number is required.';
    else if (vals.phone.trim()) {
      const phoneErr = validatePhone(vals.phone);
      if (phoneErr) errs.phone = phoneErr;
    }
    if (isSubmit && vals.guardian_name.trim().length < 2) errs.guardian_name = 'Guardian Name is required.';
    if (isSubmit && vals.address.trim().length < 5) errs.address = 'Residential Address is required.';

    if (isSubmit && vals.board_x_name.trim().length < 2) errs.board_x_name = 'Class X Board Name is required.';
    const eX =
      isSubmit && vals.board_x_pct <= 0
        ? 'Class X % is required (must be > 0).'
        : validatePercentage(vals.board_x_pct, 'Class X %');
    if (eX) errs.board_x_pct = eX;
    if (isSubmit && vals.board_xii_name.trim().length < 2) errs.board_xii_name = 'Class XII Board Name is required.';
    if (isSubmit && vals.stream.trim().length < 2) errs.stream = 'Class XII Stream is required.';
    const eXii =
      isSubmit && vals.board_xii_pct <= 0
        ? 'Class XII % is required (must be > 0).'
        : validatePercentage(vals.board_xii_pct, 'Class XII %');
    if (eXii) errs.board_xii_pct = eXii;
    const eCore =
      isSubmit && vals.board_xii_core_pct <= 0
        ? 'Class XII Core % is required (must be > 0).'
        : validatePercentage(vals.board_xii_core_pct, 'PCM Core %');
    if (eCore) errs.board_xii_core_pct = eCore;
    if (isSubmit && vals.entrance_exam.trim().length < 2) errs.entrance_exam = 'Entrance Exam Name is required.';
    const eEnt =
      isSubmit && vals.entrance_pct <= 0
        ? 'Entrance Percentile is required (must be > 0).'
        : validatePercentage(vals.entrance_pct, 'Entrance Percentile');
    if (eEnt) errs.entrance_pct = eEnt;
    if (isSubmit && vals.entrance_roll_no.trim().length < 3) errs.entrance_roll_no = 'Entrance Roll Number is required.';
    const parsedRank = vals.all_india_rank.trim() ? Number(vals.all_india_rank) : null;
    const rankErr = validateRank(parsedRank, 'All India Rank');
    if (rankErr) errs.all_india_rank = rankErr;

    if (!vals.pref1_prog_id) errs.pref1_prog_id = 'Preference #1 is required.';
    if (
      (vals.pref2_prog_id && vals.pref2_prog_id === vals.pref1_prog_id) ||
      (vals.pref3_prog_id &&
        (vals.pref3_prog_id === vals.pref1_prog_id || vals.pref3_prog_id === vals.pref2_prog_id))
    ) {
      errs.prefs = 'Ranked program preferences #1, #2, and #3 must be distinct branches.';
    }

    if (isSubmit) {
      if (!vals.dpdp_consent) {
        errs.dpdp_consent = 'Please accept DPDP Act 2023 processing consent before submitting.';
      }
      if (!vals.declaration_accepted) {
        errs.declaration_accepted = 'Please accept the statutory declaration before submitting.';
      }
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep1PersonalInfo = (vals = form.state.values) => {
    const errs: Record<string, string> = {};
    if (vals.full_name.trim().length < 2) {
      errs.full_name = 'Full Name is required (at least 2 characters).';
    }
    if (!vals.dob) {
      errs.dob = 'Date of Birth is required.';
    }
    if (!vals.gender) {
      errs.gender = 'Please select your gender.';
    }
    if (!vals.category) {
      errs.category = 'Statutory Category is required.';
    }
    if (!vals.phone.trim()) {
      errs.phone = 'Mobile Number is required.';
    } else {
      const phoneErr = validatePhone(vals.phone);
      if (phoneErr) errs.phone = phoneErr;
    }
    if (vals.guardian_name.trim().length < 2) {
      errs.guardian_name = 'Guardian Name is required.';
    }
    if (vals.address.trim().length < 5) {
      errs.address = 'Residential Address is required (at least 5 characters).';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...errs }));
      const msg =
        'Please complete all Personal Information fields in Step 1 (Full Name, Date of Birth, Mobile Number, Guardian Name, and Address) before moving to the next step.';
      setFeedback({ type: 'err', msg });
      toast.warning(msg);
      return false;
    }
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.full_name;
      delete next.dob;
      delete next.gender;
      delete next.category;
      delete next.phone;
      delete next.guardian_name;
      delete next.address;
      return next;
    });
    setFeedback(null);
    return true;
  };

  const validateStep2AcademicsAndPrefs = (vals = form.state.values) => {
    const errs: Record<string, string> = {};
    if (vals.board_x_name.trim().length < 2) {
      errs.board_x_name = 'Class X Board Name is required.';
    }
    const eX =
      vals.board_x_pct <= 0
        ? 'Class X % is required (must be greater than 0).'
        : validatePercentage(vals.board_x_pct, 'Class X %');
    if (eX) errs.board_x_pct = eX;

    if (vals.board_xii_name.trim().length < 2) {
      errs.board_xii_name = 'Class XII Board Name is required.';
    }
    if (vals.stream.trim().length < 2) {
      errs.stream = 'Class XII Stream is required.';
    }
    const eXii =
      vals.board_xii_pct <= 0
        ? 'Class XII % is required (must be greater than 0).'
        : validatePercentage(vals.board_xii_pct, 'Class XII %');
    if (eXii) errs.board_xii_pct = eXii;

    const eCore =
      vals.board_xii_core_pct <= 0
        ? 'Class XII Core % is required (must be greater than 0).'
        : validatePercentage(vals.board_xii_core_pct, 'Class XII Core %');
    if (eCore) errs.board_xii_core_pct = eCore;

    if (vals.entrance_exam.trim().length < 2) {
      errs.entrance_exam = 'Entrance Exam Name is required.';
    }
    const eEnt =
      vals.entrance_pct <= 0
        ? 'Entrance Percentile is required (must be greater than 0).'
        : validatePercentage(vals.entrance_pct, 'Entrance Percentile');
    if (eEnt) errs.entrance_pct = eEnt;

    if (vals.entrance_roll_no.trim().length < 3) {
      errs.entrance_roll_no = 'Entrance Roll Number is required (at least 3 chars).';
    }
    const parsedRank = vals.all_india_rank.trim() ? Number(vals.all_india_rank) : null;
    const rankErr = validateRank(parsedRank, 'All India Rank');
    if (rankErr) errs.all_india_rank = rankErr;

    if (!vals.pref1_prog_id) {
      errs.pref1_prog_id = 'Preference #1 is required.';
    }
    if (
      (vals.pref2_prog_id && vals.pref2_prog_id === vals.pref1_prog_id) ||
      (vals.pref3_prog_id &&
        (vals.pref3_prog_id === vals.pref1_prog_id || vals.pref3_prog_id === vals.pref2_prog_id))
    ) {
      errs.prefs = 'Ranked program preferences #1, #2, and #3 must be distinct branches.';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...errs }));
      const msg =
        'Please complete all Academic Marks, Entrance Score, Roll Number, and Program Preferences in Step 2 before proceeding.';
      setFeedback({ type: 'err', msg });
      toast.warning(msg);
      return false;
    }
    clearFieldError(
      'board_x_name',
      'board_x_pct',
      'board_xii_name',
      'stream',
      'board_xii_pct',
      'board_xii_core_pct',
      'entrance_exam',
      'entrance_pct',
      'entrance_roll_no',
      'all_india_rank',
      'pref1_prog_id',
      'prefs'
    );
    return true;
  };

  const validateStep3Documents = () => {
    const requiredDocs: DocTypeType[] = [
      ...MANDATORY_DOC_TYPES,
      ...(form.state.values.category !== 'UNRESERVED' ? (['CATEGORY_CERTIFICATE'] as DocTypeType[]) : []),
    ];
    const uploadedSet = new Set((dash?.documents ?? []).map((d) => d.doc_type));
    const missing = requiredDocs.filter((dt) => !uploadedSet.has(dt));

    if (missing.length > 0) {
      const errs: Record<string, string> = {
        documents: `Please upload all mandatory documents before moving to Step 4: ${missing
          .map((m) => DOC_TYPE_LABELS[m])
          .join(', ')}.`,
      };
      for (const dt of missing) {
        errs[`doc_${dt}`] = 'Mandatory document upload required.';
      }
      setFieldErrors((prev) => ({ ...prev, ...errs }));
      setFeedback({ type: 'err', msg: errs.documents });
      toast.warning(errs.documents);
      return false;
    }
    clearFieldError('documents', ...requiredDocs.map((dt) => `doc_${dt}`));
    return true;
  };

  const goToStep = (targetStep: number) => {
    if (targetStep <= step) {
      setFeedback(null);
      setStep(targetStep);
      return;
    }
    if (!validateStep1PersonalInfo()) {
      if (step !== 1) setStep(1);
      return;
    }
    if (targetStep > 2 && !validateStep2AcademicsAndPrefs()) {
      if (step !== 2) setStep(2);
      return;
    }
    if (targetStep > 3 && !validateStep3Documents()) {
      if (step !== 3) setStep(3);
      return;
    }
    setFeedback(null);
    setStep(targetStep);
  };

  const buildPayload = (action: 'DRAFT' | 'SUBMIT', vals: typeof form.state.values) => ({
    ...vals,
    all_india_rank: vals.all_india_rank.trim() ? Number(vals.all_india_rank) : null,
    action,
  });

  const saveApplication = async (action: 'DRAFT' | 'SUBMIT', vals = form.state.values) => {
    setFeedback(null);
    if (!validateFormValues(vals, action === 'SUBMIT')) {
      const msg = 'Please complete all highlighted required fields before saving or submitting.';
      setFeedback({ type: 'err', msg });
      toast.error(msg);
      return;
    }
    if (action === 'SUBMIT' && !validateStep3Documents()) {
      setStep(3);
      return;
    }

    try {
      const res = await apiFetch<{ application: { app_id: number; application_no: string; status: string } }>(
        '/api/v1/applications',
        {
          method: 'POST',
          body: JSON.stringify(buildPayload(action, vals)),
        }
      );
      await queryClient.invalidateQueries({ queryKey: ['applicant-dashboard'] });
      const okMsg =
        action === 'DRAFT'
          ? `Draft auto-saved (${res.application.application_no}).`
          : `Application ${res.application.application_no} locked and submitted for verification!`;
      setFeedback({ type: 'ok', msg: okMsg });
      toast.success(okMsg);
      if (action === 'SUBMIT') {
        setTimeout(() => navigate({ to: '/applicant/dashboard' }), 900);
      }
    } catch (err) {
      const errMsg = err instanceof ApiError ? err.message : 'Failed to save application.';
      setFeedback({ type: 'err', msg: errMsg });
      toast.error(errMsg);
    }
  };

  const handleFileUpload = async (docType: DocTypeType, file: File) => {
    setFeedback(null);
    const fileErr = validateUploadFile(file);
    if (fileErr) {
      setFeedback({ type: 'err', msg: fileErr });
      toast.error(fileErr);
      return;
    }

    let appId = dash?.application?.app_id;
    if (!appId) {
      if (!validateFormValues(form.state.values, false)) {
        const msg = 'Please complete required personal/academic fields (Step 1 & 2) before uploading documents.';
        setFeedback({ type: 'err', msg });
        toast.error(msg);
        return;
      }
      try {
        const draftRes = await apiFetch<{ application: { app_id: number } }>('/api/v1/applications', {
          method: 'POST',
          body: JSON.stringify(buildPayload('DRAFT', form.state.values)),
        });
        appId = draftRes.application.app_id;
      } catch (err) {
        const errMsg = err instanceof ApiError ? err.message : 'Save draft first failed.';
        setFeedback({ type: 'err', msg: errMsg });
        toast.error(errMsg);
        return;
      }
    }

    setUploadingType(docType);
    try {
      const fd = new FormData();
      fd.append('doc_type', docType);
      fd.append('file', file);
      await apiFetch(`/api/v1/applications/${appId}/documents`, {
        method: 'POST',
        body: fd,
      });
      await queryClient.invalidateQueries({ queryKey: ['applicant-dashboard'] });
      clearFieldError(`doc_${docType}`, 'documents');
      const okMsg = `${DOC_TYPE_LABELS[docType]} uploaded & SHA-256 checksum verified.`;
      setFeedback({ type: 'ok', msg: okMsg });
      toast.success(okMsg);
    } catch (err) {
      const errMsg = err instanceof ApiError ? err.message : 'Upload rejected.';
      setFeedback({ type: 'err', msg: errMsg });
      toast.error(errMsg);
    } finally {
      setUploadingType(null);
    }
  };

  if (isLoading) {
    return <SkeletonTable rows={6} cols={4} />;
  }

  if (isError) {
    return (
      <div className="space-y-4 max-w-[1440px] mx-auto">
        <PageHeader
          breadcrumb="/ applicant / apply"
          title="4-Step Admission Application"
          subtitle="Complete personal info, academic marks, program preferences, and mandatory documents"
        />
        <ErrorRetryCard onRetry={() => refetch()} />
      </div>
    );
  }

  const docTypesToShow: DocTypeType[] = [
    ...MANDATORY_DOC_TYPES,
    ...(form.state.values.category !== 'UNRESERVED' ? (['CATEGORY_CERTIFICATE'] as DocTypeType[]) : []),
  ];

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-6 max-w-5xl mx-auto"
    >
      <PageHeader
        title={`Online Admission Application Form (${dash?.application?.application_no ?? 'New Draft'})`}
        subtitle="4-step guided intake with live validation, cutoff screening, and SHA-256 document vault"
        badge={dash?.application ? <StatusBadge status={dash.application.status} /> : undefined}
        actions={
          <button
            type="button"
            disabled={isFinalSubmitted}
            onClick={() => saveApplication('DRAFT')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-pill hover:text-teal-700 disabled:opacity-40 text-xs font-bold text-slate-700"
          >
            <Save className="w-3.5 h-3.5" /> Save Draft
          </button>
        }
      />

      <div className="glass-panel rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700">
          <span>
            <strong className="text-slate-900">Admission Year:</strong>{' '}
            <span className="font-mono font-bold text-teal-800">
              {dash?.cycle?.year_label ?? progData?.cycle?.year_label ?? 'AY 2027-28'}
            </span>
          </span>
          {(dash?.cycle?.open_date ?? progData?.cycle?.open_date) &&
            (dash?.cycle?.close_date ?? progData?.cycle?.close_date) && (
              <span>
                <strong className="text-slate-900">Admission Dates:</strong>{' '}
                <span className="font-mono font-semibold text-slate-800">
                  {dash?.cycle?.open_date ?? progData?.cycle?.open_date} to{' '}
                  {dash?.cycle?.close_date ?? progData?.cycle?.close_date}
                </span>
              </span>
            )}
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10.5px] font-bold text-amber-800">
          <Lock className="w-3 h-3" /> Read-only • Set by Admin
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { num: 1, label: 'Step 1: Personal Info' },
          { num: 2, label: 'Step 2: Academics & Prefs' },
          { num: 3, label: 'Step 3: Document Vault' },
          { num: 4, label: 'Step 4: Declaration & Lock' },
        ].map((s) => (
          <button
            key={s.num}
            type="button"
            onClick={() => goToStep(s.num)}
            className={`px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
              step === s.num
                ? 'glass-btn-primary'
                : 'glass-pill text-slate-600 hover:text-teal-700'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {feedback && <AlertBanner type={feedback.type} message={feedback.msg} />}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          form.handleSubmit();
        }}
        className="glass-panel rounded-2xl p-4 sm:p-6"
      >
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
                Personal &amp; Guardian Particulars
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <form.Field name="full_name">
                  {(field) => (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name *</label>
                      <input
                        value={field.state.value}
                        onChange={(e) => {
                          field.handleChange(e.target.value);
                          clearFieldError('full_name');
                        }}
                        className={`w-full px-3 py-2 rounded-xl glass-input text-sm ${
                          fieldErrors.full_name ? '!border-rose-400 !bg-rose-50/50' : ''
                        }`}
                      />
                      {fieldErrors.full_name && (
                        <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.full_name}</p>
                      )}
                    </div>
                  )}
                </form.Field>
                <form.Field name="dob">
                  {(field) => (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Date of Birth *</label>
                      <input
                        type="date"
                        value={field.state.value}
                        onChange={(e) => {
                          field.handleChange(e.target.value);
                          clearFieldError('dob');
                        }}
                        className={`w-full px-3 py-2 rounded-xl glass-input text-sm ${
                          fieldErrors.dob ? '!border-rose-400 !bg-rose-50/50' : ''
                        }`}
                      />
                      {fieldErrors.dob && (
                        <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.dob}</p>
                      )}
                    </div>
                  )}
                </form.Field>
                <form.Field name="gender">
                  {(field) => (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Gender *</label>
                      <select
                        value={field.state.value}
                        onChange={(e) => {
                          field.handleChange(e.target.value);
                          clearFieldError('gender');
                        }}
                        className={`w-full px-3 py-2 rounded-xl glass-input text-sm bg-white ${
                          fieldErrors.gender ? '!border-rose-400 !bg-rose-50/50' : ''
                        }`}
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Non-Binary">Non-Binary</option>
                        <option value="Prefer not to say">Prefer not to say</option>
                      </select>
                      {fieldErrors.gender && (
                        <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.gender}</p>
                      )}
                    </div>
                  )}
                </form.Field>
                <form.Field name="category">
                  {(field) => (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Statutory Category *
                      </label>
                      <select
                        value={field.state.value}
                        onChange={(e) => {
                          field.handleChange(e.target.value as CategoryType);
                          clearFieldError('category');
                        }}
                        className="w-full px-3 py-2 rounded-xl glass-input text-sm"
                      >
                        {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </form.Field>
                <form.Field name="phone">
                  {(field) => (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Mobile Number *</label>
                      <input
                        value={field.state.value}
                        onChange={(e) => {
                          field.handleChange(e.target.value);
                          clearFieldError('phone');
                        }}
                        placeholder="+91-9876543210"
                        className={`w-full px-3 py-2 rounded-xl glass-input text-sm ${
                          fieldErrors.phone ? '!border-rose-400 !bg-rose-50/50' : ''
                        }`}
                      />
                      {fieldErrors.phone && (
                        <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.phone}</p>
                      )}
                    </div>
                  )}
                </form.Field>
                <form.Field name="guardian_name">
                  {(field) => (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Guardian Name *</label>
                      <input
                        value={field.state.value}
                        onChange={(e) => {
                          field.handleChange(e.target.value);
                          clearFieldError('guardian_name');
                        }}
                        className={`w-full px-3 py-2 rounded-xl glass-input text-sm ${
                          fieldErrors.guardian_name ? '!border-rose-400 !bg-rose-50/50' : ''
                        }`}
                      />
                      {fieldErrors.guardian_name && (
                        <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.guardian_name}</p>
                      )}
                    </div>
                  )}
                </form.Field>
                <form.Field name="address">
                  {(field) => (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Address *</label>
                      <input
                        value={field.state.value}
                        onChange={(e) => {
                          field.handleChange(e.target.value);
                          clearFieldError('address');
                        }}
                        className={`w-full px-3 py-2 rounded-xl glass-input text-sm ${
                          fieldErrors.address ? '!border-rose-400 !bg-rose-50/50' : ''
                        }`}
                      />
                      {fieldErrors.address && (
                        <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.address}</p>
                      )}
                    </div>
                  )}
                </form.Field>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="grid lg:grid-cols-12 gap-6"
            >
              <div className="lg:col-span-7 space-y-4">
                <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
                  Secondary &amp; Higher Secondary Academic Records
                </h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  <form.Field name="board_x_name">
                    {(field) => (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">Class X Board Name *</label>
                        <input
                          value={field.state.value}
                          onChange={(e) => {
                            field.handleChange(e.target.value);
                            clearFieldError('board_x_name');
                          }}
                          placeholder="CBSE / ICSE / State Board"
                          className={`w-full px-3 py-2 rounded-xl glass-input text-sm ${
                            fieldErrors.board_x_name ? '!border-rose-400 !bg-rose-50/50' : ''
                          }`}
                        />
                        {fieldErrors.board_x_name && (
                          <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.board_x_name}</p>
                        )}
                      </div>
                    )}
                  </form.Field>
                  <form.Field name="board_x_pct">
                    {(field) => (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">Class X % *</label>
                        <input
                          type="number"
                          step="0.01"
                          value={field.state.value}
                          onChange={(e) => {
                            field.handleChange(Number(e.target.value));
                            clearFieldError('board_x_pct');
                          }}
                          className={`w-full px-3 py-2 rounded-xl glass-input text-sm font-mono ${
                            fieldErrors.board_x_pct ? '!border-rose-400 !bg-rose-50/50' : ''
                          }`}
                        />
                        {fieldErrors.board_x_pct && (
                          <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.board_x_pct}</p>
                        )}
                      </div>
                    )}
                  </form.Field>
                  <form.Field name="board_xii_name">
                    {(field) => (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">Class XII Board Name *</label>
                        <input
                          value={field.state.value}
                          onChange={(e) => {
                            field.handleChange(e.target.value);
                            clearFieldError('board_xii_name');
                          }}
                          placeholder="CBSE / CHSE / ISC"
                          className={`w-full px-3 py-2 rounded-xl glass-input text-sm ${
                            fieldErrors.board_xii_name ? '!border-rose-400 !bg-rose-50/50' : ''
                          }`}
                        />
                        {fieldErrors.board_xii_name && (
                          <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.board_xii_name}</p>
                        )}
                      </div>
                    )}
                  </form.Field>
                  <form.Field name="stream">
                    {(field) => (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">Class XII Stream *</label>
                        <input
                          value={field.state.value}
                          onChange={(e) => {
                            field.handleChange(e.target.value);
                            clearFieldError('stream');
                          }}
                          placeholder="PCM / PCB / Commerce"
                          className={`w-full px-3 py-2 rounded-xl glass-input text-sm ${
                            fieldErrors.stream ? '!border-rose-400 !bg-rose-50/50' : ''
                          }`}
                        />
                        {fieldErrors.stream && (
                          <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.stream}</p>
                        )}
                      </div>
                    )}
                  </form.Field>
                  <form.Field name="board_xii_pct">
                    {(field) => (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Class XII Aggregate % *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={field.state.value}
                          onChange={(e) => {
                            field.handleChange(Number(e.target.value));
                            clearFieldError('board_xii_pct');
                          }}
                          className={`w-full px-3 py-2 rounded-xl glass-input text-sm font-mono ${
                            fieldErrors.board_xii_pct ? '!border-rose-400 !bg-rose-50/50' : ''
                          }`}
                        />
                        {fieldErrors.board_xii_pct && (
                          <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.board_xii_pct}</p>
                        )}
                      </div>
                    )}
                  </form.Field>
                  <form.Field name="board_xii_core_pct">
                    {(field) => (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Class XII Core % (Tie-Breaker) *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={field.state.value}
                          onChange={(e) => {
                            field.handleChange(Number(e.target.value));
                            clearFieldError('board_xii_core_pct');
                          }}
                          className={`w-full px-3 py-2 rounded-xl glass-input text-sm font-mono ${
                            fieldErrors.board_xii_core_pct ? '!border-rose-400 !bg-rose-50/50' : ''
                          }`}
                        />
                        {fieldErrors.board_xii_core_pct && (
                          <p className="text-[11px] font-semibold text-rose-600 mt-1">
                            {fieldErrors.board_xii_core_pct}
                          </p>
                        )}
                      </div>
                    )}
                  </form.Field>
                  <form.Field name="entrance_exam">
                    {(field) => (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">Entrance Exam *</label>
                        <input
                          value={field.state.value}
                          onChange={(e) => {
                            field.handleChange(e.target.value);
                            clearFieldError('entrance_exam');
                          }}
                          placeholder="JEE Main 2027 / OJEE / CAT"
                          className={`w-full px-3 py-2 rounded-xl glass-input text-sm ${
                            fieldErrors.entrance_exam ? '!border-rose-400 !bg-rose-50/50' : ''
                          }`}
                        />
                        {fieldErrors.entrance_exam && (
                          <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.entrance_exam}</p>
                        )}
                      </div>
                    )}
                  </form.Field>
                  <form.Field name="entrance_pct">
                    {(field) => (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Entrance Percentile *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={field.state.value}
                          onChange={(e) => {
                            field.handleChange(Number(e.target.value));
                            clearFieldError('entrance_pct');
                          }}
                          className={`w-full px-3 py-2 rounded-xl glass-input text-sm font-mono ${
                            fieldErrors.entrance_pct ? '!border-rose-400 !bg-rose-50/50' : ''
                          }`}
                        />
                        {fieldErrors.entrance_pct && (
                          <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.entrance_pct}</p>
                        )}
                      </div>
                    )}
                  </form.Field>
                  <form.Field name="entrance_roll_no">
                    {(field) => (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Entrance Roll Number *
                        </label>
                        <input
                          value={field.state.value}
                          onChange={(e) => {
                            field.handleChange(e.target.value);
                            clearFieldError('entrance_roll_no');
                          }}
                          className={`w-full px-3 py-2 rounded-xl glass-input text-sm font-mono ${
                            fieldErrors.entrance_roll_no ? '!border-rose-400 !bg-rose-50/50' : ''
                          }`}
                        />
                        {fieldErrors.entrance_roll_no && (
                          <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.entrance_roll_no}</p>
                        )}
                      </div>
                    )}
                  </form.Field>
                  <form.Field name="all_india_rank">
                    {(field) => (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          All India Rank
                        </label>
                        <input
                          type="number"
                          min={1}
                          step={1}
                          value={field.state.value}
                          onChange={(e) => {
                            field.handleChange(e.target.value);
                            clearFieldError('all_india_rank');
                          }}
                          placeholder="Optional"
                          className={`w-full px-3 py-2 rounded-xl glass-input text-sm font-mono ${
                            fieldErrors.all_india_rank ? '!border-rose-400 !bg-rose-50/50' : ''
                          }`}
                        />
                        {fieldErrors.all_india_rank && (
                          <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.all_india_rank}</p>
                        )}
                      </div>
                    )}
                  </form.Field>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-3">
                <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
                  Ranked Program Preferences (Max 3 Distinct)
                </h2>
                {fieldErrors.prefs && (
                  <p className="text-[11px] font-semibold text-rose-600">{fieldErrors.prefs}</p>
                )}
                {(['pref1_prog_id', 'pref2_prog_id', 'pref3_prog_id'] as const).map((prefKey, idx) => (
                  <form.Field key={prefKey} name={prefKey}>
                    {(field) => (
                      <div className="p-3 rounded-xl glass-pill border-teal-200/70">
                        <label className="block text-[11px] font-bold uppercase text-teal-700 mb-1">
                          Preference #{idx + 1} {idx === 0 ? '(Top Choice)' : '(Optional)'}
                        </label>
                        <select
                          value={field.state.value ?? ''}
                          onChange={(e) => {
                            field.handleChange(e.target.value ? Number(e.target.value) : (null as never));
                            clearFieldError('pref1_prog_id', 'prefs');
                          }}
                          className="w-full px-2.5 py-2 rounded-xl glass-input text-xs font-semibold"
                        >
                          {idx > 0 && <option value="">None</option>}
                          {programs.map((p) => (
                            <option key={p.program_id} value={p.program_id}>
                              {p.code} — {p.title} (Min {p.min_cutoff_pct}%)
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </form.Field>
                ))}
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Certificate &amp; Document Vault (PDF / JPEG / PNG • Max 2 MB • Magic-Byte Verified)
                </h2>
              </div>
              {fieldErrors.documents && (
                <p className="text-[11px] font-semibold text-rose-600">{fieldErrors.documents}</p>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                {docTypesToShow.map((dt) => {
                  const uploaded = dash?.documents?.find((d) => d.doc_type === dt);
                  const canReupload = !uploaded || uploaded.verify_status === 'QUERY_RAISED' || uploaded.verify_status === 'PENDING';
                  const docErr = fieldErrors[`doc_${dt}`];
                  return (
                    <div
                      key={dt}
                      className={`p-4 rounded-xl border ${
                        docErr
                          ? 'bg-rose-50/50 border-rose-400'
                          : uploaded?.verify_status === 'QUERY_RAISED'
                          ? 'bg-amber-50 border-amber-300'
                          : uploaded?.verify_status === 'VERIFIED'
                          ? 'bg-emerald-50/60 border-emerald-200'
                          : 'interactive-tile border-transparent'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-teal-600 shrink-0" />
                          <div className="text-xs font-bold text-slate-900">{DOC_TYPE_LABELS[dt]} *</div>
                        </div>
                        {uploaded && <StatusBadge status={uploaded.verify_status} />}
                      </div>
                      {docErr && (
                        <p className="text-[11px] font-semibold text-rose-600 mt-1">{docErr}</p>
                      )}

                      {uploaded && (
                        <div className="mt-2 text-[11px] text-slate-600 space-y-0.5">
                          <div className="truncate font-medium">
                            {uploaded.file_name}
                            {uploaded.file_size ? ` (${Math.round(uploaded.file_size / 1024)} KB)` : ''}
                          </div>
                          <div className="font-mono text-[10px] text-slate-400 truncate">
                            {uploaded.mime_type} • SHA-256: {uploaded.sha256_hash.slice(0, 24)}...
                          </div>
                          {uploaded.verifier_remarks && (
                            <div className="text-amber-800 font-semibold mt-1">
                              Remark: {uploaded.verifier_remarks}
                            </div>
                          )}
                        </div>
                      )}

                      {canReupload && !isDocsLocked && (
                        <label className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill cursor-pointer text-xs font-semibold text-slate-700 hover:text-teal-700">
                          <Upload className="w-3.5 h-3.5" />
                          {uploadingType === dt ? 'Checking Binary...' : uploaded ? 'Replace File' : 'Upload File'}
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (f) handleFileUpload(dt, f);
                            }}
                          />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {step === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
                Declaration &amp; Final Application Lock
              </h2>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2">
                <p>
                  • Applicant: <strong>{form.state.values.full_name || '—'}</strong> ({form.state.values.gender}) •
                  Category: <strong>{form.state.values.category}</strong>
                </p>
                <p>
                  • Academics: Class X ({form.state.values.board_x_name}): <strong>{form.state.values.board_x_pct}%</strong> •
                  Class XII ({form.state.values.board_xii_name} / {form.state.values.stream}):{' '}
                  <strong>{form.state.values.board_xii_pct}%</strong> • {form.state.values.entrance_exam}:{' '}
                  <strong>{form.state.values.entrance_pct}%ile</strong>
                  {form.state.values.all_india_rank ? ` (AIR #${form.state.values.all_india_rank})` : ''}
                </p>
                <p>
                  • Once submitted, academic scores and program preferences are locked against duplicate edits
                  under the active cycle (HTTP 409 guard).
                </p>
              </div>

              <form.Field name="dpdp_consent">
                {(field) => (
                  <div>
                    <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={field.state.value}
                        onChange={(e) => {
                          field.handleChange(e.target.checked);
                          clearFieldError('dpdp_consent');
                        }}
                        className="mt-0.5 rounded"
                      />
                      <span>
                        I grant DPDP Act 2023 consent for processing my academic &amp; admission profile records.
                      </span>
                    </label>
                    {fieldErrors.dpdp_consent && (
                      <p className="text-[11px] font-semibold text-rose-600 mt-1">
                        {fieldErrors.dpdp_consent}
                      </p>
                    )}
                  </div>
                )}
              </form.Field>

              <form.Field name="declaration_accepted">
                {(field) => (
                  <div>
                    <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={field.state.value}
                        onChange={(e) => {
                          field.handleChange(e.target.checked);
                          clearFieldError('declaration_accepted');
                        }}
                        className="mt-0.5 rounded"
                      />
                      <span>
                        I solemnly declare that all uploaded certificates and academic marks are genuine, and I
                        consent to institutional verification.
                      </span>
                    </label>
                    {fieldErrors.declaration_accepted && (
                      <p className="text-[11px] font-semibold text-rose-600 mt-1">
                        {fieldErrors.declaration_accepted}
                      </p>
                    )}
                  </div>
                )}
              </form.Field>

              <button
                type="submit"
                disabled={isFinalSubmitted}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold shadow-sm"
              >
                <Lock className="w-4 h-4" />
                {isFinalSubmitted ? 'Application Already Locked' : 'Lock & Final Submit Application'}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 disabled:opacity-40"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Previous
          </button>
          <button
            type="button"
            disabled={step === 4}
            onClick={() => goToStep(Math.min(4, step + 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-primary text-xs font-semibold disabled:opacity-40 transition-colors"
          >
            Next Step <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </motion.div>
  );
}
