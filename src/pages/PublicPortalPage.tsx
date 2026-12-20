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
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { pageVariants, staggerContainer, staggerItem } from '../lib/motion.ts';
import { paginateList, type EligibilityMatrixResponseModel } from '../common/models.ts';
import { SkeletonBox } from '../common/components/Skeleton.tsx';
import { Pagination } from '../common/components/Pagination.tsx';
import { FilterChips } from '../common/components/UiPrimitives.tsx';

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
      {/* Hero Crystal Glass Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#F4F9FF]/95 via-[#E4F0FF]/90 to-[#C8E0FF]/90 backdrop-blur-2xl text-slate-900 p-5 sm:p-8 lg:p-10 shadow-[0_18px_48px_-14px_rgba(37,99,235,0.22)] border border-white/95">
        <div className="pointer-events-none absolute -top-24 right-10 w-80 h-80 rounded-full bg-sky-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-10 w-72 h-72 rounded-full bg-indigo-400/20 blur-3xl" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center relative z-10">
          <div className="lg:col-span-7 space-y-4 sm:space-y-5">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-pill text-blue-700 text-[11px] sm:text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              ADMISSIONS OPEN • {data?.cycle.year_label ?? 'AY 2027-28'}
              {data?.cycle.open_date && data?.cycle.close_date
                ? ` • ${data.cycle.open_date} to ${data.cycle.close_date}`
                : ''}
            </span>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight text-slate-900">
              Unified Paperless Admission,{' '}
              <span className="bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-600 bg-clip-text text-transparent">
                Merit Ranking &amp; Seat Allocation
              </span>
            </h1>
            <p className="text-slate-600 text-sm sm:text-base max-w-2xl leading-relaxed">
              Apply to multiple UG &amp; PG degree programs through a single ACID-compliant MySQL
              profile, upload verified academic credentials, track real-time merit ranks, and confirm
              your seat with cryptographic Razorpay receipts and QR Digital Student IDs.
            </p>

            <div className="flex flex-col sm:flex-row gap-2.5 max-w-xl pt-1">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-blue-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPageIndex(0);
                  }}
                  placeholder="Search Degree Program (e.g., B.Tech Computer Science, MCA, MBA)..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-input text-sm text-slate-800 placeholder:text-slate-400"
                />
              </div>
              <Link
                to="/eligibility"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl glass-btn-primary text-sm font-bold transition-transform active:scale-95 shrink-0"
              >
                Check Eligibility
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 glass-card rounded-2xl p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                Live Admission Telemetry
              </span>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
            </div>
            {isLoading ? (
              <div className="grid grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <SkeletonBox key={i} className="h-20" />
                ))}
              </div>
            ) : (
              <motion.div
                variants={staggerContainer}
                initial="initial"
                animate="animate"
                className="grid grid-cols-2 gap-3"
              >
                <motion.div variants={staggerItem} className="glass-pill rounded-xl p-3 border-blue-200/70">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-sky-500 text-white flex items-center justify-center shadow-sm">
                      <Users className="w-4 h-4" />
                    </div>
                    <span className="text-2xl font-extrabold font-mono text-slate-900">
                      {data?.telemetry.total_programs ?? 0}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-600 mt-2">Active Programs</div>
                </motion.div>

                <motion.div variants={staggerItem} className="glass-pill rounded-xl p-3 border-emerald-200/70">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-sm">
                      <Armchair className="w-4 h-4" />
                    </div>
                    <span className="text-2xl font-extrabold font-mono text-emerald-700">
                      {data?.telemetry.total_seats ?? 0}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-600 mt-2">Sanctioned Seats</div>
                </motion.div>

                <motion.div variants={staggerItem} className="glass-pill rounded-xl p-3 border-violet-200/70">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 text-white flex items-center justify-center shadow-sm">
                      <FileText className="w-4 h-4" />
                    </div>
                    <span className="text-2xl font-extrabold font-mono text-violet-700">
                      {data?.telemetry.total_applications ?? 0}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-600 mt-2">Active Applications</div>
                </motion.div>

                <motion.div variants={staggerItem} className="glass-pill rounded-xl p-3 border-amber-200/70">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-sm">
                      <Lock className="w-4 h-4" />
                    </div>
                    <span className="text-xl sm:text-2xl font-extrabold font-mono text-amber-700">72 hrs</span>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-600 mt-2">Seat Lock Window</div>
                </motion.div>
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {/* 4-Step Frosted Glass Workflow Strip */}
      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="glass-panel rounded-2xl p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {[
          { step: '1', title: 'Register & Verify OTP', desc: 'BCrypt + JWT role identity', color: 'from-blue-600 to-sky-500' },
          { step: '2', title: 'Fill Form & Upload Docs', desc: '4-step pre-validated intake', color: 'from-sky-500 to-cyan-500' },
          { step: '3', title: 'Track Merit & Allotment', desc: '40/60 weighted + tie-breaker', color: 'from-emerald-500 to-teal-500' },
          { step: '4', title: 'Pay Fee & Download Offer', desc: 'HMAC webhook + QR ID card', color: 'from-indigo-600 to-violet-500' },
        ].map((item, idx) => (
          <motion.div
            key={item.step}
            variants={staggerItem}
            whileHover={{ y: -2 }}
            className="flex items-center justify-between gap-2 p-2.5 rounded-xl glass-pill"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`w-8 h-8 rounded-full bg-gradient-to-br ${item.color} text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-sm`}
              >
                {item.step}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-800 truncate">{item.title}</div>
                <div className="text-[11px] text-slate-500 truncate">{item.desc}</div>
              </div>
            </div>
            {idx < 3 && <ChevronRight className="hidden lg:block w-4 h-4 text-blue-400 shrink-0" />}
          </motion.div>
        ))}
      </motion.div>

      {/* Featured Degree Programs & Paginated Matrix */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-blue-100/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Featured Degree Programs &amp; Intake Matrix</h2>
            <p className="text-xs text-slate-500">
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
              className="text-xs font-bold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1"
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
            <div className="py-10 text-center text-xs text-slate-500">
              No programs match your filter. Try clearing the search box or switching to All Programs.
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
                    whileHover={{ y: -4, scale: 1.01 }}
                    className="glass-card rounded-2xl p-5 hover:shadow-xl transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50/90 text-blue-700 border border-blue-200/80">
                          {prog.degree_level}
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-500">{prog.code}</span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 leading-snug">{prog.title}</h3>
                      <p className="text-xs text-slate-500 mt-1">
                        {prog.department} • {prog.duration_years} Years
                      </p>

                      <div className="mt-4 pt-3 border-t border-blue-100/80 space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Total Intake / Vacant:</span>
                          <span className="font-semibold text-slate-800">
                            {prog.total_intake} / <span className="text-emerald-600">{totalVacant} open</span>
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Min. Eligibility:</span>
                          <span className="font-semibold text-slate-800">{prog.min_cutoff_pct}% Qualifying</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Prev. Round Cutoff:</span>
                          <span className="font-mono font-bold text-blue-700">{prog.prev_year_cutoff}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5">
                      <Link
                        to="/login"
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl glass-btn-primary text-xs font-bold transition-transform active:scale-95"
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

      {/* Key Architectural Guarantees */}
      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="grid md:grid-cols-3 gap-4"
      >
        {[
          {
            icon: Layers,
            title: '3NF ACID MySQL Workspace',
            desc: '11 normalized InnoDB tables unify profiles, documents, merit ranks, allocations, fees, and immutable audit trails.',
          },
          {
            icon: ShieldCheck,
            title: 'Optimistic @Version Seat Locking',
            desc: 'Prevents seat overselling during simultaneous confirmations with atomic version checks and waitlist promotion.',
          },
          {
            icon: CheckCircle2,
            title: 'Cryptographic Reconciliation',
            desc: 'SHA-256 document integrity hashes and HMAC-SHA256 Razorpay webhook verification.',
          },
        ].map((g) => {
          const Icon = g.icon;
          return (
            <motion.div
              key={g.title}
              variants={staggerItem}
              whileHover={{ y: -2 }}
              className="glass-card rounded-2xl p-4 flex gap-3.5"
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white flex items-center justify-center shrink-0 shadow-sm">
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
