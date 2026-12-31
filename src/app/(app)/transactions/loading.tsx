export default function TransactionsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading activity" className="flex flex-col">
      <div className="bg-background/90 border-b border-border">
        <div className="max-w-4xl mx-auto px-4 lg:px-8 pt-5 pb-3.5 space-y-3">
          <div className="h-6 w-24 rounded-lg wall-shimmer" />
          <div className="flex items-center gap-2">
            <div className="flex-1 h-11 rounded-xl wall-shimmer" />
            <div className="w-24 h-11 rounded-xl wall-shimmer" />
          </div>
          <div className="flex items-center gap-1.5 overflow-hidden">
            <div className="h-9 w-16 rounded-full wall-shimmer shrink-0" />
            <div className="h-9 w-20 rounded-full wall-shimmer shrink-0" />
            <div className="h-9 w-20 rounded-full wall-shimmer shrink-0" />
            <div className="h-9 w-24 rounded-full wall-shimmer shrink-0" />
          </div>
        </div>
      </div>

      <div className="max-w-4xl w-full mx-auto px-4 lg:px-8 pt-5 pb-6 space-y-5">
        {[0, 1].map((g) => (
          <div key={g} className="space-y-1.5">
            <div className="h-3.5 w-24 rounded wall-shimmer ml-1" />
            <div className="wall-card rounded-2xl divide-y divide-border overflow-hidden">
              {[0, 1, 2].map((i) => (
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
        ))}
      </div>
    </div>
  )
}
