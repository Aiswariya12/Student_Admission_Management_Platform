import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Layers,
  Sparkles,
  ChevronRight,
  Users,
  Armchair,
  FileText,
  Lock,
  Shield,
  Award,
  CalendarDays,
  QrCode,
  X,
  BarChart3,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { pageVariants, scrollReveal, springDrawer, staggerContainer, staggerItem } from '../lib/motion.ts';
import {
  paginateList,
  type EligibilityMatrixResponseModel,
  type ProgramEligibilityModel,
} from '../common/models.ts';
import { SkeletonBox } from '../common/components/Skeleton.tsx';
import { Pagination } from '../common/components/Pagination.tsx';
import { AnimatedNumber, ErrorRetryCard, FilterChips } from '../common/components/UiPrimitives.tsx';

export function PublicPortalPage() {
  const [search, setSearch] = useState('');
  const [degreeFilter, setDegreeFilter] = useState<'ALL' | 'UG' | 'PG'>('ALL');
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(3);
  const [inspectProg, setInspectProg] = useState<ProgramEligibilityModel | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['public-programs'],
    queryFn: () => apiFetch<EligibilityMatrixResponseModel>('/api/v1/programs/eligibility'),
  });

  const filtered = (data?.programs ?? []).filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.code.toLowerCase().includes(search.toLowerCase()) ||
      p.department.toLowerCase().includes(search.toLowerCase());
    const matchesLevel =
      degreeFilter === 'ALL' || p.degree_level.toUpperCase().startsWith(degreeFilter);
    return matchesSearch && matchesLevel;
  });

  const paged = paginateList(filtered, pageIndex, pageSize);

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-5 max-w-[1440px] mx-auto"
    >
      {/* Forest Emerald & Burnished Gold Hero */}
      <div
        className="rounded-[1.6rem] text-white p-5 sm:p-8 lg:p-10 relative overflow-hidden border border-[#174A3A] shadow-[0_24px_56px_-22px_rgba(3,20,16,0.52)]"
        style={{
          background:
            'radial-gradient(ellipse 68% 58% at 15% 15%, rgba(16,185,129,0.22) 0%, transparent 65%), radial-gradient(ellipse 52% 46% at 88% 85%, rgba(229,193,88,0.18) 0%, transparent 62%), linear-gradient(145deg, #041A14 0%, #072A20 52%, #0B3A2C 100%)',
        }}
      >
        <div className="hero-grid-pattern pointer-events-none absolute inset-0 opacity-60" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center relative z-10">
          <div className="lg:col-span-7 space-y-4 sm:space-y-5">
            <motion.span
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/8 border border-[#E5C158]/40 backdrop-blur-md text-[#F0D47E] text-[11px] sm:text-xs font-bold tracking-wide"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#E5C158]" />
              ADMISSIONS OPEN • {data?.cycle.year_label ?? 'AY 2027-28'}
              {data?.cycle.open_date && data?.cycle.close_date
                ? ` • ${data.cycle.open_date} to ${data.cycle.close_date}`
                : ''}
            </motion.span>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.05 }}
              className="text-2xl sm:text-4xl lg:text-[2.7rem] font-bold tracking-tight leading-[1.12] text-white"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Unified Paperless Admission,{' '}
              <span className="italic text-[#E5C158]">
                Merit Ranking &amp; Seat Allocation
              </span>
            </motion.h1>

            <p className="text-[#B7D0C5] text-sm sm:text-[14.5px] max-w-2xl leading-relaxed">
              Apply to UG &amp; PG degree programs through one ACID-compliant MySQL profile, upload
              SHA-256 verified documents, track real-time merit ranks, and confirm your seat with
              signed receipts and QR Digital Student IDs.
            </p>

            <div className="flex flex-col sm:flex-row gap-2.5 max-w-xl pt-1">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#9DC3B4] absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPageIndex(0);
                  }}
                  placeholder="Search B.Tech, MCA, MBA programs..."
                  className="w-full h-[42px] pl-10 pr-4 rounded-xl bg-white/10 border border-white/20 backdrop-blur-md text-sm text-white placeholder:text-[#9DC3B4]/75 focus:outline-none focus:bg-white/15 focus:border-[#E5C158] transition-all"
                />
              </div>
              <Link
                to="/eligibility"
                className="inline-flex items-center justify-center gap-2 px-5 h-[42px] rounded-xl bg-gradient-to-b from-[#F2D678] via-[#E4BC49] to-[#D1A026] hover:brightness-105 text-[#06211A] border border-[#C39522]/60 text-sm font-extrabold shrink-0 shadow-[0_10px_24px_-10px_rgba(229,193,88,0.6)] transition-all"
              >
                Check Eligibility
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Interactive Quick Navigation Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Link
                to="/schedule"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/8 hover:bg-white/14 border border-white/15 text-[11px] font-semibold text-[#D6E7DF] transition-colors"
              >
                <CalendarDays className="w-3 h-3 text-[#E5C158]" /> Admission Schedule
              </Link>
              <Link
                to="/verify-letter"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/8 hover:bg-white/14 border border-white/15 text-[11px] font-semibold text-[#D6E7DF] transition-colors"
              >
                <QrCode className="w-3 h-3 text-[#6EE7B7]" /> Verify Offer QR
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/8 hover:bg-white/14 border border-white/15 text-[11px] font-semibold text-[#D6E7DF] transition-colors"
              >
                <FileText className="w-3 h-3 text-[#E5C158]" /> Contact Us
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/8 hover:bg-white/14 border border-white/15 text-[11px] font-semibold text-[#D6E7DF] transition-colors"
              >
                <Shield className="w-3 h-3 text-[#E5C158]" /> Create Applicant Account
              </Link>
            </div>
          </div>

          {/* Live Telemetry Card */}
          <div className="lg:col-span-5 rounded-2xl bg-white/[0.07] border border-white/15 backdrop-blur-xl p-4 sm:p-5 space-y-3.5 shadow-[0_20px_44px_-20px_rgba(0,0,0,0.45)]">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#E5C158]">
                Live Admission Telemetry
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-400/18 text-emerald-200 text-[10px] font-bold border border-emerald-300/25">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-80" />
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-300" />
                </span>
                LIVE
              </span>
            </div>
            {isLoading ? (
              <div className="grid grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-20 rounded-xl bg-white/10 animate-pulse" />
                ))}
              </div>
            ) : (
              <motion.div
                variants={staggerContainer}
                initial="initial"
                animate="animate"
                className="grid grid-cols-2 gap-3"
              >
                <motion.div
                  variants={staggerItem}
                  whileHover={{ y: -3 }}
                  className="rounded-xl bg-white/[0.08] border border-white/12 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-8 h-8 rounded-lg bg-[#0E543F] border border-emerald-400/30 text-[#6EE7B7] flex items-center justify-center">
                      <Users className="w-4 h-4" />
                    </div>
                    <span className="text-2xl font-extrabold font-mono text-white tabular-nums">
                      <AnimatedNumber value={data?.telemetry.total_programs ?? 0} />
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-[#B7D0C5] mt-2">Active Programs</div>
                </motion.div>

                <motion.div
                  variants={staggerItem}
                  whileHover={{ y: -3 }}
                  className="rounded-xl bg-white/[0.08] border border-white/12 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-8 h-8 rounded-lg bg-[#0E543F] border border-emerald-400/30 text-emerald-300 flex items-center justify-center">
                      <Armchair className="w-4 h-4" />
                    </div>
                    <span className="text-2xl font-extrabold font-mono text-emerald-300 tabular-nums">
                      <AnimatedNumber value={data?.telemetry.total_seats ?? 0} />
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-[#B7D0C5] mt-2">Sanctioned Seats</div>
                </motion.div>

                <motion.div
                  variants={staggerItem}
                  whileHover={{ y: -3 }}
                  className="rounded-xl bg-white/[0.08] border border-white/12 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-8 h-8 rounded-lg bg-[#0E543F] border border-emerald-400/30 text-[#9FE5C7] flex items-center justify-center">
                      <FileText className="w-4 h-4" />
                    </div>
                    <span className="text-2xl font-extrabold font-mono text-white tabular-nums">
                      <AnimatedNumber value={data?.telemetry.total_applications ?? 0} />
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-[#B7D0C5] mt-2">Applications</div>
                </motion.div>

                <motion.div
                  variants={staggerItem}
                  whileHover={{ y: -3 }}
                  className="rounded-xl bg-white/[0.08] border border-[#E5C158]/30 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#F0D47E] to-[#B88D22] text-[#051D17] flex items-center justify-center shrink-0">
                      <Lock className="w-4 h-4" />
                    </div>
                    <span className="text-lg sm:text-xl font-extrabold font-mono text-[#E5C158] whitespace-nowrap">
                      72 hrs
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-[#B7D0C5] mt-2">Seat Lock SLA</div>
                </motion.div>
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {/* 4-Step Interactive Admission Journey Strip */}
      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="rounded-2xl bg-white border border-[#DFEAE4] p-3.5 sm:p-4 shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)]"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { step: '1', title: 'Register & Verify OTP', desc: 'BCrypt + JWT role identity', to: '/register', badge: 'bg-[#063B2C] text-[#E5C158]' },
            { step: '2', title: 'Fill Form & Upload Docs', desc: '4-step pre-validated intake', to: '/login', badge: 'bg-[#0B7A57] text-white' },
            { step: '3', title: 'Track Merit & Allotment', desc: '40/60 weighted ranking', to: '/eligibility', badge: 'bg-[#F0EBFA] text-[#6D3FBF] border border-[#DACCF5]' },
            { step: '4', title: 'Pay Fee & Download Offer', desc: 'Signed receipt + QR ID card', to: '/verify-letter', badge: 'bg-[#FAF0CE] text-[#9A7214] border border-[#E7CE82]' },
          ].map((item, idx) => (
            <Link
              key={item.step}
              to={item.to}
              className="group flex items-center justify-between gap-2 p-3 rounded-xl bg-[#F6FAF7] hover:bg-[#EDF6F1] border border-[#E2ECE6] hover:border-[#0B6B4F]/35 transition-all"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl font-extrabold text-sm flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${item.badge}`}
                >
                  {item.step}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#08211A] truncate">{item.title}</div>
                  <div className="text-[11px] text-[#647E74] truncate">{item.desc}</div>
                </div>
              </div>
              {idx < 3 && <ChevronRight className="w-4 h-4 text-[#0B6B4F] opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />}
            </Link>
          ))}
        </div>
      </motion.div>

      {/* Featured Degree Programs & Paginated Matrix */}
      {isError ? (
        <ErrorRetryCard
          title="Unable to load degree programs"
          message="Could not fetch the live seat matrix right now. Ensure the backend server is reachable."
          onRetry={() => refetch()}
        />
      ) : (
        <div className="rounded-2xl bg-white border border-[#DFEAE4] shadow-[0_10px_28px_-20px_rgba(5,29,23,0.14)] overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#E7EFEA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2
                className="text-lg sm:text-xl font-bold text-[#08211A] tracking-tight"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Featured Degree Programs &amp; Intake Matrix
              </h2>
              <p className="text-xs text-[#647E74] mt-0.5">
                Live category-wise seats across UNRESERVED, OBC, SC, ST, and EWS quotas
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <FilterChips
                value={degreeFilter}
                onChange={(v) => {
                  setDegreeFilter(v);
                  setPageIndex(0);
                }}
                options={[
                  { value: 'ALL', label: 'All Programs' },
                  { value: 'UG', label: 'UG (B.Tech)' },
                  { value: 'PG', label: 'PG (MCA / MBA)' },
                ]}
              />
              <Link
                to="/eligibility"
                className="text-xs font-bold text-[#0B6B4F] hover:underline inline-flex items-center gap-1"
              >
                Full Matrix <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="p-4 sm:p-5">
            {isLoading ? (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="rounded-2xl border border-[#DFEAE4] p-5 space-y-3">
                    <SkeletonBox className="h-5 w-24" />
                    <SkeletonBox className="h-6 w-48" />
                    <SkeletonBox className="h-4 w-36" />
                    <SkeletonBox className="h-20 w-full" />
                    <SkeletonBox className="h-9 w-full" />
                  </div>
                ))}
              </div>
            ) : paged.items.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <div className="w-11 h-11 mx-auto rounded-2xl bg-[#F1F6F3] text-[#7D968C] flex items-center justify-center">
                  <Search className="w-5 h-5" />
                </div>
                <p className="text-xs font-semibold text-[#5E786E]">
                  No programs match your filter. Try clearing the search box or switching to All Programs.
                </p>
              </div>
            ) : (
              <motion.div
                key={`${degreeFilter}-${paged.pageIndex}`}
                variants={staggerContainer}
                initial="initial"
                animate="animate"
                className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4"
              >
                {paged.items.map((prog) => {
                  const totalVacant = prog.quotas.reduce((acc, q) => acc + q.vacant_seats, 0);
                  const filled = Math.max(0, prog.total_intake - totalVacant);
                  const fillPct = prog.total_intake > 0 ? Math.round((filled / prog.total_intake) * 100) : 0;
                  return (
                    <motion.div
                      key={prog.program_id}
                      variants={staggerItem}
                      whileHover={{ y: -4 }}
                      className="group rounded-2xl bg-white border border-[#DFEAE4] hover:border-[#0B6B4F]/40 hover:shadow-[0_16px_32px_-20px_rgba(5,29,23,0.22)] p-5 flex flex-col justify-between relative overflow-hidden transition-all"
                    >
                      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#063B2C] via-[#0B7A57] to-[#D4A429] scale-x-[0.3] origin-left group-hover:scale-x-100 transition-transform duration-300" />
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E5F4EC] text-[#0B6B4F] border border-[#BBE2D0]">
                            {prog.degree_level}
                          </span>
                          <span className="font-mono text-xs font-bold text-[#647E74]">{prog.code}</span>
                        </div>
                        <h3 className="text-base font-extrabold text-[#08211A] leading-snug group-hover:text-[#0B6B4F] transition-colors">
                          {prog.title}
                        </h3>
                        <p className="text-xs text-[#647E74] mt-1">
                          {prog.department} • {prog.duration_years} Years
                        </p>

                        <div className="mt-4 pt-3 border-t border-[#EDF3EF] space-y-2 text-xs">
                          <div className="flex justify-between">
                            <span className="text-[#647E74]">Total Intake / Vacant</span>
                            <span className="font-semibold font-mono text-[#08211A]">
                              {prog.total_intake} / <span className="text-[#0B7A57]">{totalVacant} open</span>
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[#E6EFEA] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#0B7A57] to-[#C89920] transition-all duration-500"
                              style={{ width: `${Math.max(4, fillPct)}%` }}
                            />
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#647E74]">Min. Eligibility</span>
                            <span className="font-semibold text-[#08211A]">{prog.min_cutoff_pct}% Qualifying</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#647E74]">Prev. Round Cutoff</span>
                            <span className="font-mono font-bold text-[#9A7214]">{prog.prev_year_cutoff}%</span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 grid grid-cols-5 gap-2">
                        <button
                          type="button"
                          onClick={() => setInspectProg(prog)}
                          className="col-span-2 inline-flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-[#F4F9F6] hover:bg-[#E7F2EC] border border-[#CEE0D6] text-xs font-bold text-[#0B5A42] transition-colors"
                        >
                          <BarChart3 className="w-3.5 h-3.5" /> Quotas
                        </button>
                        <Link
                          to="/login"
                          className="col-span-3 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#0B3D2E] to-[#11634A] hover:brightness-110 text-white text-xs font-bold shadow-sm transition-all"
                        >
                          ₹{prog.annual_fee.toLocaleString('en-IN')}/yr
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </motion.div>
                  );
                })}
              </motion.div>
            )}
          </div>

          <Pagination
            pageIndex={paged.pageIndex}
            pageSize={paged.pageSize}
            totalItems={paged.totalItems}
            onPageChange={setPageIndex}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[3, 6, 9]}
          />
        </div>
      )}

      {/* Key Architectural Guarantees */}
      <motion.div
        variants={scrollReveal}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.15 }}
        className="grid md:grid-cols-3 gap-4"
      >
        {[
          {
            icon: Layers,
            title: '3NF ACID MySQL Workspace',
            desc: '11 normalized InnoDB tables unify profiles, documents, merit ranks, allocations, fees, and immutable audit trails.',
            iconBg: 'bg-[#063B2C] text-[#E5C158]',
          },
          {
            icon: ShieldCheck,
            title: 'Optimistic @Version Seat Locking',
            desc: 'Prevents seat overselling during simultaneous confirmations with atomic version checks and waitlist promotion.',
            iconBg: 'bg-[#E5F4EC] text-[#0B7A57] border border-[#BBE2D0]',
          },
          {
            icon: Award,
            title: 'Cryptographic Reconciliation',
            desc: 'SHA-256 document integrity hashes and HMAC-SHA256 Razorpay webhook verification with QR verification seals.',
            iconBg: 'bg-[#FAF0CE] text-[#9A7214] border border-[#E7CE82]',
          },
        ].map((g) => {
          const Icon = g.icon;
          return (
            <motion.div
              key={g.title}
              whileHover={{ y: -3 }}
              className="rounded-2xl bg-white border border-[#DFEAE4] shadow-[0_8px_24px_-18px_rgba(5,29,23,0.14)] p-4.5 flex gap-3.5"
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${g.iconBg}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-[#08211A]">{g.title}</h4>
                <p className="text-xs text-[#647E74] mt-1 leading-relaxed">{g.desc}</p>
              </div>
            </motion.div>
          );
        })}
      </motion.div>

      {/* Interactive Program Quota Quick-Preview Modal */}
      <AnimatePresence>
        {inspectProg && (
          <div className="fixed inset-0 z-50 bg-[#031410]/65 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              variants={springDrawer}
              initial="initial"
              animate="animate"
              exit="exit"
              className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-[#DCE7E1] space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#E5F4EC] text-[#0B6B4F] border border-[#BBE2D0]">
                    {inspectProg.code} • {inspectProg.degree_level}
                  </span>
                  <h3
                    className="text-lg font-bold text-[#08211A] mt-1.5"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    {inspectProg.title}
                  </h3>
                  <p className="text-xs text-[#647E74]">
                    {inspectProg.department} • ₹{inspectProg.annual_fee.toLocaleString('en-IN')}/yr
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectProg(null)}
                  aria-label="Close quota preview"
                  className="w-8 h-8 rounded-full bg-[#F1F6F3] hover:bg-[#E1ECE6] flex items-center justify-center text-[#3D5E51]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 border-t border-b border-[#E7EFEA] py-3.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#647E74]">
                  Live Statutory Category Quotas
                </div>
                {inspectProg.quotas.map((q) => {
                  const pct = q.allocated_seats > 0 ? Math.round((q.filled_seats / q.allocated_seats) * 100) : 0;
                  return (
                    <div key={q.category} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-bold text-[#08211A]">{q.category}</span>
                        <span className="font-mono text-[#48685B]">
                          {q.vacant_seats} vacant • {q.filled_seats}/{q.allocated_seats} filled
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#E6EFEA] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#0B7A57] to-[#C89920]"
                          style={{ width: `${Math.max(q.filled_seats > 0 ? 6 : 0, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E786E]">
                <span>Min Qualifying: <strong className="text-[#08211A]">{inspectProg.min_cutoff_pct}%</strong></span>
                <span>Prev Cutoff: <strong className="text-[#9A7214]">{inspectProg.prev_year_cutoff}%</strong></span>
              </div>

              <div className="flex gap-2.5">
                <Link
                  to="/eligibility"
                  className="flex-1 py-2.5 rounded-xl bg-[#F4F9F6] border border-[#CEE0D6] text-xs font-bold text-[#0B5A42] text-center hover:bg-[#E7F2EC]"
                >
                  Test My Eligibility
                </Link>
                <Link
                  to="/register"
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-b from-[#F2D678] via-[#E4BC49] to-[#D1A026] text-[#06211A] text-xs font-extrabold text-center hover:brightness-105"
                >
                  Apply Now →
                </Link>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
