import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Search, ArrowRight, CheckCircle2, ShieldCheck, Layers, Sparkles } from 'lucide-react';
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
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#061E24] via-[#0B2E36] to-[#083842] text-white p-5 sm:p-8 lg:p-10 shadow-xl border border-teal-900/60">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-8 space-y-5">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/15 border border-teal-400/30 text-teal-200 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              ADMISSIONS OPEN • {data?.cycle.year_label ?? 'AY 2026-27'}
              {data?.cycle.open_date && data?.cycle.close_date
                ? ` • ${data.cycle.open_date} to ${data.cycle.close_date}`
                : ''}
            </span>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight">
              Unified Paperless Admission, Merit Ranking &amp; Seat Allocation
            </h1>
            <p className="text-teal-100/80 text-sm sm:text-base max-w-2xl leading-relaxed">
              Apply to multiple UG &amp; PG degree programs through a single ACID-compliant MySQL
              profile, upload verified academic credentials, track real-time merit ranks, and confirm
              your seat with cryptographic Razorpay receipts and QR Digital Student IDs.
            </p>

            <div className="flex flex-col sm:flex-row gap-2.5 max-w-xl pt-1">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-teal-300/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPageIndex(0);
                  }}
                  placeholder="Search Degree Program (e.g., B.Tech Computer Science, MCA, MBA)..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/10 border border-white/15 text-sm text-white placeholder:text-teal-200/50 focus:outline-none focus:ring-2 focus:ring-teal-400"
                />
              </div>
              <Link
                to="/eligibility"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-sm font-bold transition-colors shadow-lg shadow-teal-950/50 shrink-0"
              >
                Check Eligibility
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-4 bg-white/5 backdrop-blur-md rounded-2xl border border-teal-400/15 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-200/75">
                Live Admission Telemetry
              </span>
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            </div>
            {isLoading ? (
              <div className="grid grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <SkeletonBox key={i} className="h-16 bg-teal-950/70" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[#061E24]/80 rounded-xl p-3 border border-white/10">
                  <div className="text-2xl font-extrabold text-white">
                    {data?.telemetry.total_programs ?? 0}
                  </div>
                  <div className="text-[11px] text-teal-200/70">Active Programs</div>
                </div>
                <div className="bg-[#061E24]/80 rounded-xl p-3 border border-white/10">
                  <div className="text-2xl font-extrabold text-emerald-400">
                    {data?.telemetry.total_seats ?? 0}
                  </div>
                  <div className="text-[11px] text-teal-200/70">Sanctioned Seats</div>
                </div>
                <div className="bg-[#061E24]/80 rounded-xl p-3 border border-white/10">
                  <div className="text-2xl font-extrabold text-teal-300">
                    {data?.telemetry.total_applications ?? 0}
                  </div>
                  <div className="text-[11px] text-teal-200/70">Active Applications</div>
                </div>
                <div className="bg-[#061E24]/80 rounded-xl p-3 border border-white/10">
                  <div className="text-2xl font-extrabold text-amber-300">72 hrs</div>
                  <div className="text-[11px] text-teal-200/70">Seat Lock Window</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4-Step Digital Admission Workflow Strip */}
      <div className="bg-white rounded-2xl border border-teal-900/10 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shadow-sm">
        {[
          { step: '1', title: 'Register & Verify OTP', desc: 'BCrypt + JWT role identity' },
          { step: '2', title: 'Fill Form & Upload Docs', desc: '4-step pre-validated intake' },
          { step: '3', title: 'Track Merit & Allotment', desc: '40/60 weighted + tie-breaker' },
          { step: '4', title: 'Pay Fee & Download Offer', desc: 'HMAC webhook + QR ID card' },
        ].map((item) => (
          <div key={item.step} className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="w-8 h-8 rounded-lg bg-teal-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
              {item.step}
            </span>
            <div>
              <div className="text-xs font-bold text-slate-800">{item.title}</div>
              <div className="text-[11px] text-slate-500">{item.desc}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Featured Degree Programs & Paginated Matrix */}
      <div className="bg-white rounded-2xl border border-teal-900/10 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1"
            >
              Full Matrix <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="p-5">
          {isLoading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="rounded-2xl border border-slate-200 p-5 space-y-3">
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
                    whileHover={{ y: -3 }}
                    className="bg-slate-50/70 rounded-2xl border border-slate-200 p-5 hover:bg-white hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
                          {prog.degree_level}
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-500">{prog.code}</span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 leading-snug">{prog.title}</h3>
                      <p className="text-xs text-slate-500 mt-1">
                        {prog.department} • {prog.duration_years} Years
                      </p>

                      <div className="mt-4 pt-3 border-t border-slate-200/70 space-y-1.5 text-xs">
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
                          <span className="font-mono font-semibold text-teal-700">{prog.prev_year_cutoff}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5">
                      <Link
                        to="/login"
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#061E24] hover:bg-teal-600 text-white text-xs font-semibold transition-colors"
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
      <div className="grid md:grid-cols-3 gap-4">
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
            <div key={g.title} className="bg-white rounded-2xl border border-teal-900/10 p-4 flex gap-3.5 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">{g.title}</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{g.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
