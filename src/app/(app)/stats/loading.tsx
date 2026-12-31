export default function StatsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading stats" className="pb-6">
      {/* Sticky Header Skeleton (Matches 2-row Month + Wallet Chips header) */}
      <div className="border-b border-border bg-background/90">
        <div className="max-w-[1200px] mx-auto px-4 lg:px-8 pt-5 pb-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1.5">
              <div className="h-6 w-20 rounded-lg wall-shimmer" />
              <div className="h-3.5 w-40 rounded wall-shimmer" />
            </div>
            <div className="flex items-center gap-2">
              <div className="w-11 h-11 rounded-xl wall-shimmer" />
              <div className="h-11 w-24 rounded-xl wall-shimmer" />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl wall-shimmer" />
            <div className="h-10 w-44 rounded-xl wall-shimmer" />
            <div className="w-10 h-10 rounded-xl wall-shimmer" />
          </div>

          <div className="flex items-center gap-1.5 overflow-hidden">
            <div className="h-[34px] w-24 rounded-full wall-shimmer shrink-0" />
            <div className="h-[34px] w-20 rounded-full wall-shimmer shrink-0" />
            <div className="h-[34px] w-24 rounded-full wall-shimmer shrink-0" />
            <div className="h-[34px] w-16 rounded-full wall-shimmer shrink-0" />
          </div>
        </div>
      </div>

      {/* Body Skeleton Matching Final Card Heights */}
      <div className="max-w-[1200px] mx-auto px-4 lg:px-8 mt-5 space-y-5">
        <div className="wall-hero-card p-5 space-y-4">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <div className="h-3.5 w-24 rounded wall-shimmer" />
              <div className="h-7 w-40 rounded-lg wall-shimmer" />
            </div>
            <div className="h-7 w-24 rounded-full wall-shimmer" />
          </div>
          <div className="space-y-1.5">
            <div className="h-2.5 w-full rounded-full wall-shimmer" />
            <div className="flex justify-between">
              <div className="h-3.5 w-28 rounded wall-shimmer" />
              <div className="h-3.5 w-28 rounded wall-shimmer" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="wall-card p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="h-3.5 w-20 rounded wall-shimmer" />
                <div className="w-7 h-7 rounded-lg wall-shimmer" />
              </div>
              <div className="h-6 w-24 rounded wall-shimmer" />
              <div className="h-3.5 w-16 rounded wall-shimmer" />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="wall-card p-5 space-y-4">
            <div className="space-y-1.5">
              <div className="h-5 w-40 rounded wall-shimmer" />
              <div className="h-3.5 w-48 rounded wall-shimmer" />
            </div>
            <div className="h-60 w-full rounded-2xl wall-shimmer" />
          </div>

          <div className="wall-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="h-5 w-28 rounded wall-shimmer" />
              <div className="h-8 w-36 rounded-xl wall-shimmer" />
            </div>
            <div className="h-52 w-52 mx-auto rounded-full wall-shimmer" />
            <div className="space-y-2.5">
              <div className="h-4 w-full rounded wall-shimmer" />
              <div className="h-4 w-full rounded wall-shimmer" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
