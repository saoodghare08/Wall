export default function DashboardLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading dashboard"
      className="max-w-[1200px] mx-auto px-4 lg:px-8 pt-5"
    >
      {/* Header Skeleton */}
      <div className="pb-4 space-y-1.5">
        <div className="h-3.5 w-28 rounded wall-shimmer" />
        <div className="h-6 w-36 rounded-lg wall-shimmer" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Hero Balance Card Skeleton (Matches p-5 compact BalanceCard height) */}
          <div className="wall-hero-card p-5 flex flex-col gap-4">
            <div className="space-y-1.5">
              <div className="h-3.5 w-28 rounded wall-shimmer" />
              <div className="h-8 w-44 rounded-lg wall-shimmer" />
              <div className="h-3.5 w-36 rounded wall-shimmer" />
            </div>

            <div className="h-px w-full bg-border" />

            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <div className="w-11 h-11 rounded-xl wall-shimmer shrink-0" />
                <div className="flex-1 h-11 rounded-xl wall-shimmer" />
                <div className="w-11 h-11 rounded-xl wall-shimmer shrink-0" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl p-3.5 bg-surface-raised border border-border space-y-2">
                  <div className="h-5 w-20 rounded wall-shimmer" />
                  <div className="h-5 w-28 rounded wall-shimmer" />
                </div>
                <div className="rounded-2xl p-3.5 bg-surface-raised border border-border space-y-2">
                  <div className="h-5 w-20 rounded wall-shimmer" />
                  <div className="h-5 w-28 rounded wall-shimmer" />
                </div>
              </div>
            </div>
          </div>

          {/* Wallets Skeleton (Matches compact AccountCarousel card height) */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between min-h-[44px]">
              <div className="h-5 w-20 rounded wall-shimmer" />
              <div className="h-4 w-20 rounded wall-shimmer" />
            </div>
            <div className="flex sm:grid sm:grid-cols-2 xl:grid-cols-3 gap-3 overflow-hidden">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="shrink-0 min-w-[164px] sm:min-w-0 wall-card rounded-2xl p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-xl wall-shimmer" />
                    <div className="h-5 w-10 rounded-md wall-shimmer" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-16 rounded wall-shimmer" />
                    <div className="h-5 w-28 rounded wall-shimmer" />
                    <div className="h-3.5 w-20 rounded wall-shimmer" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Activity Skeleton */}
        <div className="lg:col-span-5 flex flex-col gap-2">
          <div className="flex items-center justify-between min-h-[44px]">
            <div className="h-5 w-32 rounded wall-shimmer" />
            <div className="h-4 w-16 rounded wall-shimmer" />
          </div>
          <div className="wall-card rounded-2xl overflow-hidden divide-y divide-border">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="px-3.5 py-3 min-h-[64px] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl wall-shimmer shrink-0" />
                  <div className="space-y-1.5">
                    <div className="h-4 w-32 rounded wall-shimmer" />
                    <div className="h-3 w-24 rounded wall-shimmer" />
                  </div>
                </div>
                <div className="h-4 w-20 rounded wall-shimmer" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
