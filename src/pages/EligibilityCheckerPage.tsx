import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  Lightbulb,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  XCircle,
  LayoutGrid,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { apiFetch } from '../lib/api.ts';
import { pageVariants } from '../lib/motion.ts';
import { CATEGORY_LABELS, DOC_TYPE_LABELS, type CategoryType } from '../../shared/types.ts';
import {
  validatePercentage,
  type EligibilityMatrixResponseModel,
  type ProgramEligibilityModel,
} from '../common/models.ts';

const CATEGORIES: CategoryType[] = ['UNRESERVED', 'OBC', 'SC', 'ST', 'EWS'];

const CAT_META: Record<CategoryType, { short: string; full: string; dot: string }> = {
  UNRESERVED: { short: 'UNRESERVED', full: 'General / Open Merit', dot: '#E5C158' },
  OBC: { short: 'OBC', full: 'Other Backward Classes', dot: '#38BDF8' },
  SC: { short: 'SC', full: 'Scheduled Caste', dot: '#A78BFA' },
  ST: { short: 'ST', full: 'Scheduled Tribe', dot: '#2DD4BF' },
  EWS: { short: 'EWS', full: 'Economically Weaker Section', dot: '#F472B6' },
};

export function EligibilityCheckerPage() {
  const [xiiPct, setXiiPct] = useState<string>('');
  const [entrancePct, setEntrancePct] = useState<string>('');
  const [category, setCategory] = useState<CategoryType>('UNRESERVED');
  const [qualification, setQualification] = useState<'HSC_10_2' | 'BACHELOR_CS_IT' | 'BACHELOR_ANY'>('HSC_10_2');
  const [subjects, setSubjects] = useState<'PCM' | 'MATHS_CS' | 'ANY'>('PCM');
  const [selectedCode, setSelectedCode] = useState<string>('BT-CSE');
  const [matrixScope, setMatrixScope] = useState<'selected' | 'all'>('selected');
  const [tableSearch, setTableSearch] = useState<string>('');
  const matrixRef = useRef<HTMLDivElement | null>(null);

  const hasXii = xiiPct.trim() !== '';
  const hasEnt = entrancePct.trim() !== '';
  const parsedXii = hasXii ? Number(xiiPct) : null;
  const parsedEnt = hasEnt ? Number(entrancePct) : null;

  const xiiError = parsedXii !== null ? validatePercentage(parsedXii, 'Class XII %') : null;
  const entError = parsedEnt !== null ? validatePercentage(parsedEnt, 'Entrance %ile') : null;
  const validXii = parsedXii !== null && !xiiError ? parsedXii : null;
  const validEnt = parsedEnt !== null && !entError ? parsedEnt : null;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['eligibility-matrix', validXii, validEnt, category, qualification, subjects],
    queryFn: () => {
      const params = new URLSearchParams({ category, qualification, subjects });
      if (validXii !== null) params.set('xiiPct', String(validXii));
      if (validEnt !== null) params.set('entrancePct', String(validEnt));
      return apiFetch<EligibilityMatrixResponseModel>(`/api/v1/programs/eligibility?${params.toString()}`);
    },
  });

  const programs = data?.programs ?? [];
  useEffect(() => {
    if (programs.length > 0 && !programs.some((p) => p.code === selectedCode)) {
      setSelectedCode(programs[0].code);
    }
  }, [programs, selectedCode]);

  const targetProgram: ProgramEligibilityModel | null = useMemo(
    () => programs.find((p) => p.code === selectedCode) ?? programs[0] ?? null,
    [programs, selectedCode]
  );

  const w12 = data?.cycle.weight_xii ?? 0.4;
  const wEnt = data?.cycle.weight_entrance ?? 0.6;
  const partXii = validXii !== null ? Number((w12 * validXii).toFixed(2)) : 0;
  const partEnt = validEnt !== null ? Number((wEnt * validEnt).toFixed(2)) : 0;
  const hasAnyScore = validXii !== null || validEnt !== null;
  const compositeScore = hasAnyScore ? Number((partXii + partEnt).toFixed(2)) : null;

  const targetQuota = targetProgram?.quotas.find((q) => q.category === category);
  const cutoffRef = targetQuota?.cutoff_score ?? targetProgram?.prev_year_cutoff ?? 0;
  const margin = compositeScore !== null && targetProgram ? Number((compositeScore - cutoffRef).toFixed(2)) : null;

  const eligiblePrograms = hasAnyScore ? programs.filter((p) => p.eligible) : [];
  const hasEvaluation = Boolean(hasAnyScore && targetProgram);
  const isTargetEligible = Boolean(hasEvaluation && targetProgram?.eligible);

  // Arc gauge math (240° sweep)
  const gaugeRadius = 66;
  const gaugeCirc = 2 * Math.PI * gaugeRadius;
  const arcFraction = 240 / 360;
  const arcTotal = gaugeCirc * arcFraction;
  const scorePct = compositeScore !== null ? Math.max(0, Math.min(100, compositeScore)) : 0;
  const arcFilled = (scorePct / 100) * arcTotal;

  const handleReset = () => {
    setXiiPct('');
    setEntrancePct('');
    setCategory('UNRESERVED');
    setQualification('HSC_10_2');
    setSubjects('PCM');
    setTableSearch('');
  };

  const handleDownloadCsv = () => {
    if (programs.length === 0) {
      toast.info('No seat matrix data available to export right now.');
      return;
    }
    const rows = [
      ['Program Code', 'Program Title', 'Category', 'Total Seats', 'Filled', 'Vacant', 'Vacancy %', 'Prev Cutoff %', 'Eligible'],
      ...programs.flatMap((p) =>
        p.quotas.map((q) => {
          const vacPct = q.allocated_seats > 0 ? ((q.vacant_seats / q.allocated_seats) * 100).toFixed(1) : '0.0';
          return [
            p.code,
            `"${p.title.replace(/"/g, '""')}"`,
            q.category,
            String(q.allocated_seats),
            String(q.allocated_seats - q.vacant_seats),
            String(q.vacant_seats),
            `${vacPct}%`,
            `${q.cutoff_score}%`,
            hasAnyScore ? (p.eligible ? 'Yes' : 'No') : 'Pending',
          ];
        })
      ),
    ];
    const csv = rows.map((r) => r.join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eduadmit_eligibility_${targetProgram?.code ?? 'matrix'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Eligibility & seat matrix CSV downloaded.');
  };

  const singleQuotaRows = useMemo(() => {
    if (!targetProgram) return [];
    const needle = tableSearch.trim().toLowerCase();
    return targetProgram.quotas
      .map((q) => {
        const filled = Math.max(0, q.allocated_seats - q.vacant_seats);
        const vacPct = q.allocated_seats > 0 ? (q.vacant_seats / q.allocated_seats) * 100 : 0;
        return { ...q, filled, vacPct };
      })
      .filter((q) => {
        if (!needle) return true;
        const meta = CAT_META[q.category as CategoryType];
        return (
          q.category.toLowerCase().includes(needle) ||
          (meta?.full ?? '').toLowerCase().includes(needle)
        );
      });
  }, [targetProgram, tableSearch]);

  const allProgramRows = useMemo(() => {
    const needle = tableSearch.trim().toLowerCase();
    return programs
      .filter((p) =>
        !needle ||
        p.code.toLowerCase().includes(needle) ||
        p.title.toLowerCase().includes(needle) ||
        p.department.toLowerCase().includes(needle)
      )
      .map((p) => {
        const total = p.quotas.reduce((s, q) => s + q.allocated_seats, 0);
        const vacant = p.quotas.reduce((s, q) => s + q.vacant_seats, 0);
        const filled = Math.max(0, total - vacant);
        const vacPct = total > 0 ? (vacant / total) * 100 : 0;
        return { ...p, total, vacant, filled, vacPct };
      });
  }, [programs, tableSearch]);

  const totalVacantTarget = singleQuotaRows.reduce((s, r) => s + r.vacant_seats, 0);
  const yearLabel = data?.cycle.year_label ?? 'AY 2027-28';

  const availabilityBadge = (vacPct: number, vacant: number) => {
    if (vacant <= 0) {
      return { label: 'Full', cls: 'bg-rose-500/18 text-rose-300 border-rose-400/30' };
    }
    if (vacPct >= 20) {
      return { label: 'Good Availability', cls: 'bg-emerald-500/18 text-emerald-300 border-emerald-400/30' };
    }
    if (vacPct >= 10) {
      return { label: 'Moderate', cls: 'bg-teal-500/18 text-teal-200 border-teal-400/30' };
    }
    return { label: 'Limited', cls: 'bg-amber-500/18 text-amber-300 border-amber-400/30' };
  };

  const sliderPctXii = Math.max(0, Math.min(100, validXii ?? 0));
  const sliderPctEnt = Math.max(0, Math.min(100, validEnt ?? 0));

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="relative rounded-[1.5rem] overflow-hidden border border-[#1E4739] shadow-[0_24px_60px_-22px_rgba(3,18,14,0.65)] text-[#EDF5F1] p-4 sm:p-6 lg:p-7 space-y-5"
      style={{
        background:
          'radial-gradient(ellipse 58% 46% at 88% 8%, rgba(16, 185, 129, 0.22) 0%, transparent 65%), radial-gradient(ellipse 50% 42% at 10% 92%, rgba(198, 159, 61, 0.14) 0%, transparent 62%), linear-gradient(155deg, #051612 0%, #07221B 48%, #041410 100%)',
      }}
    >
      {/* Subtle Background Dot Mesh */}
      <div className="hero-grid-pattern pointer-events-none absolute inset-0 opacity-40" />

      {/* Top Title Header */}
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-3 pb-1">
        <div>
          <div className="text-[11px] font-semibold text-[#8BB0A1] flex items-center gap-1.5 mb-1.5">
            <Link to="/" className="hover:text-[#E5C158] transition-colors">Home</Link>
            <span className="text-[#4F7566]">›</span>
            <span>Tools</span>
            <span className="text-[#4F7566]">›</span>
            <span className="text-[#D4ECE1]">Eligibility Checker</span>
          </div>
          <h1 className="text-3xl sm:text-[2.35rem] font-extrabold tracking-tight leading-none">
            <span className="text-white">Eligibility </span>
            <span className="bg-gradient-to-r from-[#F0D272] via-[#E1B94D] to-[#C89B34] bg-clip-text text-transparent">
              Checker
            </span>
          </h1>
          <p className="text-xs sm:text-[13px] text-[#9BBAB0] mt-2">
            Check your eligibility instantly and see live seat availability across categories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[#B5D0C5]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#E5C158]" />
            Based on {yearLabel} cutoff data
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#9BBAB0]" />
            Live cycle engine
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0C3528] border border-emerald-400/35 text-emerald-300 text-[10.5px] font-extrabold tracking-wide">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
            </span>
            LIVE SEAT DATA
          </span>
        </div>
      </div>

      {/* Main Grid: Left Scores + Center Gauge & Right Snapshot + Bottom Live Matrix */}
      <div className="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT PANEL: Your Scores */}
        <div className="xl:col-span-4 rounded-2xl bg-[#07201A]/90 border border-[#1E4A3C] p-4 sm:p-5 space-y-4 backdrop-blur-md">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#183E32]">
            <div className="flex items-center gap-2.5">
              <SlidersHorizontal className="w-4 h-4 text-[#E5C158]" />
              <div>
                <h2 className="text-sm font-extrabold text-white leading-none">Your Scores</h2>
                <p className="text-[11px] text-[#84A89A] mt-1">Enter details to calculate composite merit</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E5C158] hover:text-[#F5DF98] transition-colors shrink-0"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>

          {/* Class XII % Input + Gold-Knob Slider */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#CFE4DC]">
              Class XII % (Board)
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.01"
                min={0}
                max={100}
                value={xiiPct}
                placeholder="Enter Class XII %"
                onChange={(e) => setXiiPct(e.target.value)}
                className={`w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#041712] border text-sm font-mono font-bold text-white placeholder:text-[#577C6E] focus:outline-none focus:ring-2 focus:ring-emerald-400/25 ${
                  xiiError ? 'border-rose-400' : 'border-[#214D3F] focus:border-emerald-400/70'
                }`}
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#89AD9F]">%</span>
            </div>
            {xiiError && <p className="text-[11px] text-rose-300 font-semibold">{xiiError}</p>}
            <div className="pt-1 space-y-1">
              <input
                type="range"
                min={0}
                max={100}
                step={0.1}
                value={sliderPctXii}
                onChange={(e) => setXiiPct(e.target.value)}
                aria-label="Class XII percentage slider"
                className="elig-slider w-full"
                style={{
                  background: `linear-gradient(90deg, #10B981 0%, #D9B048 ${sliderPctXii}%, #173B30 ${sliderPctXii}%, #173B30 100%)`,
                }}
              />
              <div className="flex justify-between text-[10px] font-mono text-[#6F9687]">
                <span>0%</span>
                <span className="text-emerald-300 font-bold">
                  {validXii !== null ? `${validXii.toFixed(1)}%` : 'Drag or type'}
                </span>
                <span>100%</span>
              </div>
            </div>
          </div>

          {/* Entrance % Input + Gold-Knob Slider */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#CFE4DC]">
              Entrance % / Percentile
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.01"
                min={0}
                max={100}
                value={entrancePct}
                placeholder="Enter Entrance %ile"
                onChange={(e) => setEntrancePct(e.target.value)}
                className={`w-full px-3.5 py-2.5 pr-12 rounded-xl bg-[#041712] border text-sm font-mono font-bold text-white placeholder:text-[#577C6E] focus:outline-none focus:ring-2 focus:ring-emerald-400/25 ${
                  entError ? 'border-rose-400' : 'border-[#214D3F] focus:border-emerald-400/70'
                }`}
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#89AD9F]">%ile</span>
            </div>
            {entError && <p className="text-[11px] text-rose-300 font-semibold">{entError}</p>}
            <div className="pt-1 space-y-1">
              <input
                type="range"
                min={0}
                max={100}
                step={0.1}
                value={sliderPctEnt}
                onChange={(e) => setEntrancePct(e.target.value)}
                aria-label="Entrance percentile slider"
                className="elig-slider w-full"
                style={{
                  background: `linear-gradient(90deg, #10B981 0%, #D9B048 ${sliderPctEnt}%, #173B30 ${sliderPctEnt}%, #173B30 100%)`,
                }}
              />
              <div className="flex justify-between text-[10px] font-mono text-[#6F9687]">
                <span>0%</span>
                <span className="text-[#E5C158] font-bold">
                  {validEnt !== null ? `${validEnt.toFixed(1)}%ile` : 'Drag or type'}
                </span>
                <span>100%</span>
              </div>
            </div>
          </div>

          {/* Reservation Category Dropdown + Chips */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#CFE4DC]">Reservation Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CategoryType)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#041712] border border-[#214D3F] text-xs font-semibold text-white focus:outline-none focus:border-emerald-400/70"
            >
              {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                <option key={k} value={k} className="bg-[#061D17] text-white">
                  {lbl}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-5 gap-1.5">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`py-1.5 px-1 rounded-lg text-[10px] font-bold border transition-all truncate flex items-center justify-center gap-0.5 ${
                      active
                        ? 'bg-[#0F7657] border-emerald-300/60 text-white shadow-sm'
                        : 'bg-[#051B15] border-[#1F4A3C] text-[#9BBAB0] hover:border-emerald-400/40 hover:text-white'
                    }`}
                    title={CATEGORY_LABELS[cat]}
                  >
                    <span className="truncate">{cat === 'UNRESERVED' ? 'GEN' : cat}</span>
                    {active && <Check className="w-2.5 h-2.5 text-[#E5C158] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target Program */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#CFE4DC]">Target Program</label>
            <select
              value={targetProgram?.code ?? ''}
              onChange={(e) => setSelectedCode(e.target.value)}
              disabled={programs.length === 0}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#041712] border border-[#214D3F] text-xs font-semibold text-white focus:outline-none focus:border-emerald-400/70 disabled:opacity-50"
            >
              {programs.length === 0 ? (
                <option value="">No programs loaded</option>
              ) : (
                programs.map((p) => (
                  <option key={p.code} value={p.code} className="bg-[#061D17] text-white">
                    {p.title} ({p.code})
                  </option>
                ))
              )}
            </select>
            {programs.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {programs.map((p) => {
                  const active = p.code === targetProgram?.code;
                  return (
                    <button
                      key={p.code}
                      type="button"
                      onClick={() => setSelectedCode(p.code)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border transition-all ${
                        active
                          ? 'bg-[#2C2D1B] border-[#E5C158]/70 text-[#F3D87F]'
                          : 'bg-[#051B15] border-[#1D4437] text-[#8FB2A4] hover:text-white'
                      }`}
                    >
                      {p.code.replace('BT-', '').replace('PG-', '')}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Qualification & Subjects */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-[#9BBAB0] mb-1">Qualification</label>
              <select
                value={qualification}
                onChange={(e) => setQualification(e.target.value as 'HSC_10_2' | 'BACHELOR_CS_IT' | 'BACHELOR_ANY')}
                className="w-full px-2.5 py-2 rounded-xl bg-[#041712] border border-[#214D3F] text-[11px] text-white focus:outline-none focus:border-emerald-400/70"
              >
                <option value="HSC_10_2" className="bg-[#061D17]">10+2 / HSC</option>
                <option value="BACHELOR_CS_IT" className="bg-[#061D17]">BCA / B.Sc CS</option>
                <option value="BACHELOR_ANY" className="bg-[#061D17]">Bachelor (Any)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#9BBAB0] mb-1">Subjects</label>
              <select
                value={subjects}
                onChange={(e) => setSubjects(e.target.value as 'PCM' | 'MATHS_CS' | 'ANY')}
                className="w-full px-2.5 py-2 rounded-xl bg-[#041712] border border-[#214D3F] text-[11px] text-white focus:outline-none focus:border-emerald-400/70"
              >
                <option value="PCM" className="bg-[#061D17]">PCM</option>
                <option value="MATHS_CS" className="bg-[#061D17]">Maths / CS</option>
                <option value="ANY" className="bg-[#061D17]">Any Stream</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => matrixRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#169C6E] via-[#12845E] to-[#0D6B4B] hover:brightness-110 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-[0_10px_24px_-8px_rgba(16,185,129,0.55)] transition-all active:scale-[0.98]"
          >
            Check Eligibility <ArrowRight className="w-4 h-4" />
          </button>

          <div className="text-center text-[10.5px] text-[#789D8F] flex items-center justify-center gap-1.5">
            <Lock className="w-3 h-3 text-[#789D8F]" /> No sign-up needed • Live database rules
          </div>
        </div>

        {/* RIGHT 8 COLS: Top Bento (Center Score Gauge + Snapshot) + Bottom Vacant Matrix */}
        <div className="xl:col-span-8 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* CENTER CARD: Predicted Composite Merit Score */}
            <div className="lg:col-span-7 rounded-2xl bg-[#07201A]/90 border border-[#1E4A3C] p-4 sm:p-5 flex flex-col justify-between gap-4 backdrop-blur-md">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-base font-extrabold text-white tracking-tight">
                  Predicted Composite Merit Score
                </h2>
                <div className="text-right shrink-0">
                  {!hasAnyScore ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/8 border border-white/15 text-[10px] font-bold text-[#B5D0C5]">
                      ENTER SCORES
                    </span>
                  ) : !hasEvaluation ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/18 border border-amber-400/35 text-[10px] font-bold text-amber-200">
                      NO DATA
                    </span>
                  ) : isTargetEligible ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-extrabold text-emerald-300">
                      <Check className="w-3 h-3" /> ELIGIBLE
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-[10px] font-extrabold text-rose-300">
                      <XCircle className="w-3 h-3" /> NOT ELIGIBLE
                    </span>
                  )}
                  <div className="text-[10px] text-[#84A89A] mt-1 font-mono">
                    {targetProgram ? `${targetProgram.code} • ${yearLabel}` : yearLabel}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                {/* 240-deg Gradient Arc Gauge */}
                <div className="sm:col-span-5 flex justify-center">
                  <div className="relative w-44 h-40 flex items-center justify-center">
                    <svg viewBox="0 0 160 150" className="w-44 h-40 overflow-visible" aria-hidden="true">
                      <defs>
                        <linearGradient id="eligArcGrad" x1="0" y1="1" x2="1" y2="0">
                          <stop offset="0%" stopColor="#10B981" />
                          <stop offset="55%" stopColor="#2DD4BF" />
                          <stop offset="100%" stopColor="#E5C158" />
                        </linearGradient>
                      </defs>
                      <g transform="rotate(150 80 80)">
                        <circle
                          cx="80"
                          cy="80"
                          r={gaugeRadius}
                          fill="none"
                          stroke="#143A2E"
                          strokeWidth="13"
                          strokeLinecap="round"
                          strokeDasharray={`${arcTotal} ${gaugeCirc}`}
                        />
                        <motion.circle
                          cx="80"
                          cy="80"
                          r={gaugeRadius}
                          fill="none"
                          stroke="url(#eligArcGrad)"
                          strokeWidth="13"
                          strokeLinecap="round"
                          initial={{ strokeDasharray: `0 ${gaugeCirc}` }}
                          animate={{ strokeDasharray: `${arcFilled} ${gaugeCirc}` }}
                          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                        />
                      </g>
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pt-2 text-center">
                      <div className="flex items-baseline gap-0.5">
                        <span className="text-3xl font-extrabold font-mono text-white leading-none tabular-nums">
                          {compositeScore !== null ? compositeScore.toFixed(2) : '—'}
                        </span>
                        <span className="text-[11px] font-mono text-[#7EA394]">/100</span>
                      </div>
                      <span className="text-[10.5px] font-semibold text-[#9BBAB0] mt-1">
                        Composite Score
                      </span>
                      {margin !== null && (
                        <span
                          className={`text-[10px] font-bold mt-1 ${
                            margin >= 0 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {margin >= 0 ? `▲ +${margin.toFixed(2)}` : `▼ ${margin.toFixed(2)}`} vs cutoff
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Formula Breakdown */}
                <div className="sm:col-span-7 space-y-3">
                  <div className="rounded-xl bg-[#041712]/80 border border-[#1B4236] px-3 py-2 text-[11px]">
                    <span className="text-[#84A89A] block text-[10px]">Formula</span>
                    <span className="font-mono font-bold text-[#F0D272]">
                      {w12.toFixed(2)} × Class XII
                    </span>
                    <span className="text-[#84A89A] mx-1.5">+</span>
                    <span className="font-mono font-bold text-emerald-300">
                      {wEnt.toFixed(2)} × Entrance
                    </span>
                  </div>

                  <div className="space-y-2.5 text-[11px]">
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono">
                        <span className="text-[#B5D0C5] flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-emerald-400" />
                          {w12.toFixed(2)} × {validXii !== null ? validXii.toFixed(2) : '—'}
                        </span>
                        <span className="font-bold text-white">{partXii.toFixed(2)}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#153A2E] overflow-hidden">
                        <motion.div
                          animate={{ width: `${Math.min(100, sliderPctXii)}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#E5C158]"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between font-mono">
                        <span className="text-[#B5D0C5] flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#E5C158]" />
                          {wEnt.toFixed(2)} × {validEnt !== null ? validEnt.toFixed(2) : '—'}
                        </span>
                        <span className="font-bold text-white">{partEnt.toFixed(2)}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#153A2E] overflow-hidden">
                        <motion.div
                          animate={{ width: `${Math.min(100, sliderPctEnt)}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-[#C69F3D] to-[#F3D87F]"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#1A4235] text-xs">
                      <span className="font-bold text-[#CFE4DC]">Total</span>
                      <span className="font-mono text-[#9BBAB0]">
                        = {partXii.toFixed(2)} + {partEnt.toFixed(2)}{' '}
                        <strong className="text-sm text-[#E5C158] ml-1.5">
                          {compositeScore !== null ? compositeScore.toFixed(2) : '—'}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3 Mini Metric Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-[#041712]/80 border border-[#1B4236] p-3 flex items-center gap-2.5 min-w-0">
                  <BarChart3 className="w-4 h-4 text-[#E5C158] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] text-[#84A89A] truncate">Your Score</div>
                    <div className="text-sm font-extrabold font-mono text-white">
                      {compositeScore !== null ? compositeScore.toFixed(2) : '—'}
                    </div>
                  </div>
                </div>
                <div className="rounded-xl bg-[#041712]/80 border border-[#1B4236] p-3 flex items-center gap-2.5 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-[#E5C158] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] text-[#84A89A] truncate">
                      {category === 'UNRESERVED' ? 'GEN' : category} Cutoff
                    </div>
                    <div className="text-sm font-extrabold font-mono text-white">
                      {targetProgram ? cutoffRef.toFixed(2) : '—'}
                    </div>
                  </div>
                </div>
                <div className="rounded-xl bg-[#041712]/80 border border-[#1B4236] p-3 flex items-center gap-2.5 min-w-0">
                  <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] text-[#84A89A] truncate">Margin</div>
                    <div
                      className={`text-sm font-extrabold font-mono ${
                        margin === null
                          ? 'text-white'
                          : margin >= 0
                          ? 'text-emerald-300'
                          : 'text-rose-300'
                      }`}
                    >
                      {margin === null ? '—' : `${margin >= 0 ? '+' : ''}${margin.toFixed(2)}`}
                    </div>
                  </div>
                </div>
              </div>

              {/* Insight Banner */}
              <div className="rounded-xl bg-[#0B2D24] border border-[#225746] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-2 text-[#D5E9E0]">
                  <Lightbulb className="w-4 h-4 text-[#E5C158] shrink-0" />
                  <span>
                    {!hasAnyScore
                      ? 'Slide or enter your Class XII % and Entrance %ile to evaluate eligibility across all programs.'
                      : programs.length === 0
                      ? 'Composite score calculated! Waiting for live program seat matrix from backend.'
                      : eligiblePrograms.length > 0
                      ? `Eligible for ${eligiblePrograms.length} of ${programs.length} active programs under ${CATEGORY_LABELS[category]}.`
                      : `Below cutoff for ${programs.length} programs. Review minimum criteria or adjust category.`}
                  </span>
                </div>
                <Link
                  to="/applicant/apply"
                  className="font-bold text-[#E5C158] hover:text-[#F5DF98] inline-flex items-center gap-1 shrink-0"
                >
                  Apply Now <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {/* RIGHT CARD: Eligibility Snapshot */}
            <div className="lg:col-span-5 rounded-2xl bg-[#07201A]/90 border border-[#1E4A3C] p-4 sm:p-5 flex flex-col justify-between gap-4 backdrop-blur-md">
              <div className="space-y-3.5">
                <div className="flex items-center gap-2 pb-2.5 border-b border-[#183E32]">
                  <FileCheck2 className="w-4 h-4 text-[#E5C158]" />
                  <h2 className="text-sm font-extrabold text-white">Eligibility Snapshot</h2>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-[#CFE4DC]">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      Minimum Criteria
                    </span>
                    <span
                      className={`font-bold ${
                        !hasEvaluation
                          ? 'text-[#84A89A]'
                          : isTargetEligible
                          ? 'text-emerald-300'
                          : 'text-rose-300'
                      }`}
                    >
                      {!hasAnyScore ? 'Pending' : !hasEvaluation ? 'Awaiting Data' : isTargetEligible ? 'Passed' : 'Not Met'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-[#CFE4DC]">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      Class XII ≥ {targetProgram?.effective_cutoff_pct ?? '—'}%
                    </span>
                    <span className="font-mono font-bold text-white">
                      {validXii !== null ? `${validXii.toFixed(1)}%` : '—'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-[#CFE4DC]">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      Qualification
                    </span>
                    <span className="font-semibold text-[#D5E9E0] truncate max-w-[130px] text-right">
                      {targetProgram?.min_qualification ?? '10+2'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-[#CFE4DC]">
                      <Clock className="w-4 h-4 text-[#E5C158] shrink-0" />
                      Subjects
                    </span>
                    <span className="font-semibold text-[#E5C158] truncate max-w-[130px] text-right">
                      {targetProgram?.subject_requirement ?? 'PCM'}
                    </span>
                  </div>
                </div>

                {hasAnyScore && (targetProgram?.eligibility_reasons ?? []).length > 0 && (
                  <div className="rounded-xl bg-[#041712]/80 border border-[#1B4236] p-2.5 space-y-1">
                    {(targetProgram?.eligibility_reasons ?? []).map((r, i) => (
                      <div key={i} className="text-[10.5px] text-[#9CC1B2] leading-snug">
                        • {r}
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-[#183E32] space-y-2">
                  <div className="text-xs font-bold text-[#CFE4DC]">
                    Eligible For ({eligiblePrograms.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {!hasAnyScore ? (
                      <span className="text-[10.5px] text-[#789D8F]">
                        Enter marks to highlight matching programs.
                      </span>
                    ) : programs.length === 0 ? (
                      <span className="text-[10.5px] text-[#84A89A]">
                        Waiting for live program catalog.
                      </span>
                    ) : eligiblePrograms.length === 0 ? (
                      <span className="text-[10.5px] text-rose-300">No matches yet.</span>
                    ) : (
                      eligiblePrograms.map((ep) => (
                        <span
                          key={ep.code}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0E3B2E] border border-emerald-400/35 text-[10px] font-bold text-emerald-200"
                        >
                          <Check className="w-2.5 h-2.5" /> {ep.code}
                        </span>
                      ))
                    )}
                  </div>
                  <div className="text-[10px] text-[#789D8F]">
                    *As per institute &amp; counselling norms for {yearLabel}.
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="w-full py-2.5 px-3 rounded-xl bg-[#051A14] border border-[#C69F3D]/45 hover:border-[#E5C158] hover:bg-[#0D2C22] text-[#E5C158] text-xs font-bold flex items-center justify-center gap-2 transition-all"
              >
                <Download className="w-3.5 h-3.5" /> Download Report
              </button>
            </div>
          </div>

          {/* BOTTOM CARD: Live Vacant Seats Matrix */}
          <div
            ref={matrixRef}
            className="rounded-2xl bg-[#07201A]/90 border border-[#1E4A3C] overflow-hidden backdrop-blur-md"
          >
            <div className="p-4 sm:p-5 border-b border-[#183E32] flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <LayoutGrid className="w-4.5 h-4.5 text-[#E5C158] mt-0.5 shrink-0" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm sm:text-base font-extrabold text-white">
                      Live Vacant Seats Matrix
                    </h2>
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> LIVE
                    </span>
                  </div>
                  <p className="text-[11px] text-[#84A89A]">
                    {matrixScope === 'selected' && targetProgram
                      ? `${targetProgram.title} (${targetProgram.code}) • ${yearLabel}`
                      : `All Active Programs (${programs.length}) • ${yearLabel}`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                <div className="inline-flex rounded-lg bg-[#041712] border border-[#1F4A3C] p-0.5 text-[10.5px] font-bold shrink-0">
                  <button
                    type="button"
                    onClick={() => setMatrixScope('selected')}
                    className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                      matrixScope === 'selected'
                        ? 'bg-[#0F7657] text-white'
                        : 'text-[#89AD9F] hover:text-white'
                    }`}
                  >
                    Category Breakup
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatrixScope('all')}
                    className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                      matrixScope === 'all'
                        ? 'bg-[#0F7657] text-white'
                        : 'text-[#89AD9F] hover:text-white'
                    }`}
                  >
                    All Programs
                  </button>
                </div>

                <div className="relative shrink-0">
                  <Search className="w-3.5 h-3.5 text-[#789D8F] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={tableSearch}
                    onChange={(e) => setTableSearch(e.target.value)}
                    placeholder={matrixScope === 'selected' ? 'Filter...' : 'Search...'}
                    className="pl-8 pr-2.5 py-1.5 rounded-lg bg-[#041712] border border-[#1F4A3C] text-[11px] text-white placeholder:text-[#668B7D] focus:outline-none focus:border-emerald-400/60 w-28"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  title="Export Seat Matrix CSV"
                  className="p-1.5 rounded-lg bg-[#041712] border border-[#1F4A3C] text-[#B5D0C5] hover:text-[#E5C158] hover:border-[#C69F3D]/50 transition-colors shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {isLoading ? (
              <div className="p-8 space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-9 rounded-lg bg-white/6 animate-pulse" />
                ))}
              </div>
            ) : isError || programs.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <p className="text-xs font-semibold text-[#B5D0C5]">
                  Unable to load live seat matrix right now.
                </p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="px-4 py-1.5 rounded-lg bg-[#0F7657] hover:bg-[#128E69] text-white text-xs font-bold"
                >
                  Retry Loading
                </button>
              </div>
            ) : matrixScope === 'selected' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#183E32] text-[10px] font-bold uppercase tracking-wider text-[#7FA496]">
                      <th className="px-4 py-2.5">Category</th>
                      <th className="px-3 py-2.5 text-right">Total Seats</th>
                      <th className="px-3 py-2.5 text-right">Filled</th>
                      <th className="px-3 py-2.5 text-right">Vacant Seats</th>
                      <th className="px-4 py-2.5 min-w-[140px]">Vacancy %</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Prev Cutoff</th>
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#14352B] text-xs">
                    {singleQuotaRows.map((row) => {
                      const meta = CAT_META[row.category as CategoryType];
                      const badge = availabilityBadge(row.vacPct, row.vacant_seats);
                      return (
                        <tr
                          key={row.category}
                          className={`hover:bg-white/4 transition-colors ${
                            row.category === category ? 'bg-emerald-500/8' : ''
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: meta?.dot ?? '#10B981' }}
                              />
                              <div>
                                <div className="font-bold text-white leading-tight">{meta?.short ?? row.category}</div>
                                <div className="text-[10px] text-[#7FA496]">{meta?.full ?? ''}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-mono font-semibold text-[#D5E9E0]">
                            {row.allocated_seats.toLocaleString('en-IN')}
                          </td>
                          <td className="px-3 py-3 text-right font-mono text-[#9BBAB0]">
                            {row.filled.toLocaleString('en-IN')}
                          </td>
                          <td className="px-3 py-3 text-right font-mono font-extrabold text-white">
                            <span className="inline-flex items-center gap-1.5">
                              {row.vacant_seats.toLocaleString('en-IN')}
                              {row.vacant_seats > 0 && (
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              )}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 rounded-full bg-[#153A2E] overflow-hidden">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${Math.min(100, row.vacPct)}%` }}
                                  transition={{ duration: 0.55 }}
                                  className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#E5C158]"
                                />
                              </div>
                              <span className="font-mono text-[10.5px] font-semibold text-[#B5D0C5] w-11 text-right shrink-0">
                                {row.vacPct.toFixed(1)}%
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right font-mono text-[#E5C158] font-bold">
                            {row.cutoff_score.toFixed(1)}%
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Link
                              to="/applicant/apply"
                              className="text-[11px] font-bold text-[#B5D0C5] hover:text-[#E5C158] whitespace-nowrap"
                            >
                              Apply ›
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#183E32] text-[10px] font-bold uppercase tracking-wider text-[#7FA496]">
                      <th className="px-4 py-2.5">Program</th>
                      <th className="px-3 py-2.5 text-right">Intake</th>
                      <th className="px-3 py-2.5 text-right">Filled</th>
                      <th className="px-3 py-2.5 text-right">Vacant</th>
                      <th className="px-3 py-2.5 text-right">Min %</th>
                      <th className="px-3 py-2.5 text-right">Prev %</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#14352B] text-xs">
                    {allProgramRows.map((p) => (
                      <tr
                        key={p.code}
                        onClick={() => {
                          setSelectedCode(p.code);
                          setMatrixScope('selected');
                        }}
                        className="hover:bg-white/5 cursor-pointer transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="font-bold text-white">{p.title}</div>
                          <div className="text-[10px] text-[#7FA496] font-mono">
                            {p.code} • ₹{p.annual_fee.toLocaleString('en-IN')}/yr
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-[#D5E9E0]">{p.total}</td>
                        <td className="px-3 py-3 text-right font-mono text-[#9BBAB0]">{p.filled}</td>
                        <td className="px-3 py-3 text-right font-mono font-bold text-emerald-300">{p.vacant}</td>
                        <td className="px-3 py-3 text-right font-mono text-[#D5E9E0]">{p.effective_cutoff_pct}%</td>
                        <td className="px-3 py-3 text-right font-mono text-[#E5C158]">{p.prev_year_cutoff}%</td>
                        <td className="px-3 py-3">
                          {!hasAnyScore ? (
                            <span className="text-[10px] text-[#84A89A]">Enter %</span>
                          ) : p.eligible ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/35">
                              Eligible
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-400/35">
                              Below
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="px-4 py-3 border-t border-[#183E32] bg-[#051813]/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[#9BBAB0]">
                Total vacant across categories:{' '}
                <strong className="font-mono text-[#E5C158]">{totalVacantTarget} seats</strong>
                {targetProgram ? ` • ${targetProgram.code}` : ''}
              </span>
              <Link
                to="/applicant/apply"
                className="font-bold text-[#E5C158] hover:text-[#F5DF98] inline-flex items-center gap-1"
              >
                Start 4-Step Application <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Mandatory Docs Reference Strip */}
      <div className="relative z-10 rounded-2xl bg-[#07201A]/75 border border-[#1B4236] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-[10.5px]">
          <span className="font-bold text-[#E5C158] mr-1">Mandatory Docs (≤2 MB):</span>
          {Object.entries(DOC_TYPE_LABELS).map(([k, label]) => (
            <span
              key={k}
              className="px-2 py-0.5 rounded-md bg-[#041712] border border-[#1E4739] text-[#B5D0C5] font-semibold"
            >
              {label}
              {k === 'CATEGORY_CERTIFICATE' ? ' *' : ''}
            </span>
          ))}
        </div>
        <Link
          to="/helpdesk"
          className="text-[11px] font-bold text-[#E5C158] hover:text-[#F5DF98] inline-flex items-center gap-1 shrink-0"
        >
          Need help? Open Helpdesk <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    </motion.div>
  );
}
