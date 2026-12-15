export function SkeletonBox({ className = '' }: { className?: string }) {
  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-slate-200/80 ${className}`}
      aria-hidden="true"
    >
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-white/60 to-transparent" />
    </div>
  );
}

export function SkeletonKpiGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <SkeletonBox className="h-3.5 w-28" />
            <SkeletonBox className="h-7 w-7 rounded-lg" />
          </div>
          <SkeletonBox className="h-8 w-24" />
          <SkeletonBox className="h-3 w-36" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 6, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-4">
        <SkeletonBox className="h-5 w-48" />
        <SkeletonBox className="h-8 w-56" />
      </div>
      <div className="p-4 space-y-3">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {Array.from({ length: cols }).map((__, c) => (
              <SkeletonBox key={c} className="h-4 w-full" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonDashboard() {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4">
        <div className="space-y-2">
          <SkeletonBox className="h-6 w-64" />
          <SkeletonBox className="h-3.5 w-44" />
        </div>
        <SkeletonBox className="h-9 w-48" />
      </div>
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <SkeletonBox className="h-4 w-52" />
        <div className="grid grid-cols-2 sm:grid-cols-7 gap-3">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="flex flex-col items-center gap-2">
              <SkeletonBox className="h-8 w-8 rounded-full" />
              <SkeletonBox className="h-3 w-16" />
            </div>
          ))}
        </div>
      </div>
      <SkeletonKpiGrid count={4} />
      <SkeletonTable rows={4} cols={4} />
    </div>
  );
}

export function SkeletonWorkbench() {
  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4">
        <div className="space-y-2">
          <SkeletonBox className="h-6 w-72" />
          <SkeletonBox className="h-3.5 w-56" />
        </div>
        <SkeletonBox className="h-9 w-64" />
      </div>
      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-3 space-y-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonBox key={i} className="h-16 w-full" />
          ))}
        </div>
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <SkeletonBox className="h-8 w-full" />
          <SkeletonBox className="h-96 w-full" />
        </div>
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <SkeletonBox className="h-6 w-44" />
          <SkeletonBox className="h-10 w-full" />
          <SkeletonBox className="h-10 w-full" />
          <SkeletonBox className="h-36 w-full" />
        </div>
      </div>
    </div>
  );
}
