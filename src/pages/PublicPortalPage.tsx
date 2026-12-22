import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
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
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { pageVariants, scrollReveal, staggerContainer, staggerItem } from '../lib/motion.ts';
import { paginateList, type EligibilityMatrixResponseModel } from '../common/models.ts';
import { SkeletonBox } from '../common/components/Skeleton.tsx';
import { Pagination } from '../common/components/Pagination.tsx';
import { AnimatedNumber, FilterChips } from '../common/components/UiPrimitives.tsx';

export function PublicPortalPage() {
  const [search, setSearch] = useState('');
  const [degreeFilter, setDegreeFilter] = useState<'ALL' | 'UG' | 'PG'>('ALL');
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(3);

  const { data, isLoading } = useQuery({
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
      className="space-y-6"
    >
      {/* Showstopper Dark Obsidian Forest-Teal & Gold Hero */}
      <div className="hero-obsidian rounded-[1.75rem] text-white p-5 sm:p-8 lg:p-10">
        {/* Subtle Architectural Dot Grid & Drifting Aurora Orbs */}
        <div className="hero-grid-pattern pointer-events-none absolute inset-0 opacity-75" />
        <div className="aurora-orb-teal pointer-events-none absolute -top-24 right-8 w-80 h-80 rounded-full bg-teal-400/28 blur-3xl" />
        <div className="aurora-orb-gold pointer-events-none absolute -bottom-24 left-12 w-72 h-72 rounded-full bg-amber-400/20 blur-3xl" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center relative z-10">
          <div className="lg:col-span-7 space-y-4 sm:space-y-5">
            <motion.span
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-amber-300/35 backdrop-blur-md text-amber-200 text-[11px] sm:text-xs font-bold tracking-wide"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              ADMISSIONS OPEN • {data?.cycle.year_label ?? 'AY 2027-28'}
              {data?.cycle.open_date && data?.cycle.close_date
                ? ` • ${data.cycle.open_date} to ${data.cycle.close_date}`
                : ''}
            </motion.span>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
              className="text-2xl sm:text-3xl lg:text-[2.6rem] font-extrabold tracking-tight leading-[1.12] text-white"
            >
              Unified Paperless Admission,{' '}
              <span className="bg-gradient-to-r from-teal-300 via-emerald-200 to-amber-300 bg-clip-text text-transparent">
                Merit Ranking &amp; Seat Allocation
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.12 }}
              className="text-teal-50/80 text-sm sm:text-[15px] max-w-2xl leading-relaxed"
            >
              Apply to multiple UG &amp; PG degree programs through a single ACID-compliant MySQL
              profile, upload verified academic credentials, track real-time merit ranks, and confirm
              your seat with cryptographic Razorpay receipts and QR Digital Student IDs.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.18 }}
              className="flex flex-col sm:flex-row gap-2.5 max-w-xl pt-1"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-teal-200 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPageIndex(0);
                  }}
                  placeholder="Search B.Tech, MCA, MBA programs..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/10 border border-white/20 backdrop-blur-md text-sm text-white placeholder:text-teal-100/65 focus:outline-none focus:bg-white/16 focus:border-amber-300/70 focus:ring-2 focus:ring-amber-300/25 transition-all"
                />
              </div>
              <Link
                to="/eligibility"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl glass-btn-gold text-sm font-extrabold shrink-0"
              >
                Check Eligibility
                <ArrowRight className="w-4 h-4" />
              </Link>
            </motion.div>

            {/* Trust Micro-Bar */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.28 }}
              className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-[11px] font-semibold text-teal-100/75"
            >
              <span className="inline-flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-teal-300" /> BCrypt + JWT RBAC
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" /> SHA-256 Verified Docs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-300" /> QR Digital Student ID
              </span>
            </motion.div>
          </div>

          {/* Frosted Dark Live Admission Telemetry Card */}
          <div className="lg:col-span-5 rounded-2xl bg-white/8 border border-white/14 backdrop-blur-xl p-4 sm:p-5 space-y-3.5 shadow-[0_20px_44px_-20px_rgba(0,0,0,0.45)]">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-teal-200">
                Live Admission Telemetry
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-400/18 text-emerald-200 text-[10px] font-bold border border-emerald-300/25">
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
                  whileHover={{ y: -3, backgroundColor: 'rgba(255,255,255,0.14)' }}
                  className="rounded-xl bg-white/9 border border-white/12 p-3.5 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-400 to-teal-700 text-white flex items-center justify-center shadow-md">
                      <Users className="w-4 h-4" />
                    </div>
                    <span className="text-2xl font-extrabold font-mono text-white">
                      <AnimatedNumber value={data?.telemetry.total_programs ?? 0} />
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-teal-100/80 mt-2">Active Programs</div>
                </motion.div>

                <motion.div
                  variants={staggerItem}
                  whileHover={{ y: -3, backgroundColor: 'rgba(255,255,255,0.14)' }}
                  className="rounded-xl bg-white/9 border border-white/12 p-3.5 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-700 text-white flex items-center justify-center shadow-md">
                      <Armchair className="w-4 h-4" />
                    </div>
                    <span className="text-2xl font-extrabold font-mono text-emerald-300">
                      <AnimatedNumber value={data?.telemetry.total_seats ?? 0} />
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-teal-100/80 mt-2">Sanctioned Seats</div>
                </motion.div>

                <motion.div
                  variants={staggerItem}
                  whileHover={{ y: -3, backgroundColor: 'rgba(255,255,255,0.14)' }}
                  className="rounded-xl bg-white/9 border border-white/12 p-3.5 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-teal-700 text-white flex items-center justify-center shadow-md">
                      <FileText className="w-4 h-4" />
                    </div>
                    <span className="text-2xl font-extrabold font-mono text-cyan-200">
                      <AnimatedNumber value={data?.telemetry.total_applications ?? 0} />
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-teal-100/80 mt-2">Active Applications</div>
                </motion.div>

                <motion.div
                  variants={staggerItem}
                  whileHover={{ y: -3, backgroundColor: 'rgba(255,255,255,0.14)' }}
                  className="rounded-xl bg-white/9 border border-amber-300/20 p-3 sm:p-3.5 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-300 to-amber-600 text-[#071A1F] flex items-center justify-center shadow-md shrink-0">
                      <Lock className="w-4 h-4" />
                    </div>
                    <span className="text-lg sm:text-2xl font-extrabold font-mono text-amber-300 whitespace-nowrap">
                      72 hrs
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-teal-100/80 mt-2">Seat Lock Window</div>
                </motion.div>
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {/* Animated 4-Step Admission Journey Strip */}
      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="glass-panel rounded-2xl p-3.5 sm:p-4 relative overflow-hidden"
      >
        <div className="pointer-events-none hidden lg:block absolute top-1/2 left-10 right-10 h-[2px] -translate-y-1/2 bg-gradient-to-r from-teal-200 via-emerald-300 to-amber-200 opacity-55" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 relative z-10">
          {[
            { step: '1', title: 'Register & Verify OTP', desc: 'BCrypt + JWT role identity', color: 'from-[#071A1F] to-teal-700' },
            { step: '2', title: 'Fill Form & Upload Docs', desc: '4-step pre-validated intake', color: 'from-teal-600 to-emerald-600' },
            { step: '3', title: 'Track Merit & Allotment', desc: '40/60 weighted + tie-breaker', color: 'from-emerald-600 to-teal-700' },
            { step: '4', title: 'Pay Fee & Download Offer', desc: 'HMAC webhook + QR ID card', color: 'from-amber-500 to-amber-700' },
          ].map((item, idx) => (
            <motion.div
              key={item.step}
              variants={staggerItem}
              whileHover={{ y: -3 }}
              className="flex items-center justify-between gap-2 p-3 interactive-tile cursor-default"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl bg-gradient-to-br ${item.color} text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-md`}
                >
                  {item.step}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{item.title}</div>
                  <div className="text-[11px] text-slate-500 truncate">{item.desc}</div>
                </div>
              </div>
              {idx < 3 && <ChevronRight className="hidden lg:block w-4 h-4 text-teal-500 shrink-0" />}
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Featured Degree Programs & Paginated Matrix */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">
              Featured Degree Programs &amp; Intake Matrix
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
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
              className="text-xs font-bold text-teal-700 hover:text-teal-900 inline-flex items-center gap-1 transition-colors"
            >
              Full Matrix <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {isLoading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="glass-card rounded-2xl p-5 space-y-3">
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
              <div className="w-11 h-11 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                <Search className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-slate-600">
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
                return (
                  <motion.div
                    key={prog.program_id}
                    variants={staggerItem}
                    whileHover={{ y: -5 }}
                    className="group glass-card rounded-2xl p-5 flex flex-col justify-between"
                  >
                    {/* Animated expanding top accent bar on hover */}
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-teal-600 via-emerald-500 to-amber-400 scale-x-[0.28] origin-left group-hover:scale-x-100 transition-transform duration-300" />
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200/80">
                          {prog.degree_level}
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-500">{prog.code}</span>
                      </div>
                      <h3 className="text-base font-extrabold text-slate-900 leading-snug group-hover:text-teal-800 transition-colors">
                        {prog.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        {prog.department} • {prog.duration_years} Years
                      </p>

                      <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Total Intake / Vacant:</span>
                          <span className="font-semibold font-mono text-slate-800">
                            {prog.total_intake} / <span className="text-emerald-700">{totalVacant} open</span>
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Min. Eligibility:</span>
                          <span className="font-semibold text-slate-800">{prog.min_cutoff_pct}% Qualifying</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Prev. Round Cutoff:</span>
                          <span className="font-mono font-bold text-amber-700">{prog.prev_year_cutoff}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5">
                      <Link
                        to="/login"
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl glass-btn-primary text-xs font-bold"
                      >
                        Apply • ₹{prog.annual_fee.toLocaleString('en-IN')}/yr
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

      {/* Scroll-Reveal Key Architectural Guarantees */}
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
            iconBg: 'from-[#071A1F] to-teal-700 text-teal-200',
          },
          {
            icon: ShieldCheck,
            title: 'Optimistic @Version Seat Locking',
            desc: 'Prevents seat overselling during simultaneous confirmations with atomic version checks and waitlist promotion.',
            iconBg: 'from-teal-600 to-emerald-700 text-white',
          },
          {
            icon: CheckCircle2,
            title: 'Cryptographic Reconciliation',
            desc: 'SHA-256 document integrity hashes and HMAC-SHA256 Razorpay webhook verification.',
            iconBg: 'from-amber-400 to-amber-600 text-[#071A1F]',
          },
        ].map((g) => {
          const Icon = g.icon;
          return (
            <motion.div
              key={g.title}
              whileHover={{ y: -4 }}
              className="glass-card rounded-2xl p-4.5 flex gap-3.5"
            >
              <div
                className={`w-10 h-10 rounded-xl bg-gradient-to-br ${g.iconBg} flex items-center justify-center shrink-0 shadow-md`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">{g.title}</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{g.desc}</p>
              </div>
            </motion.div>
          );
        })}
      </motion.div>
    </motion.div>
  );
}
