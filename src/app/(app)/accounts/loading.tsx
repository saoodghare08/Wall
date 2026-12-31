export default function AccountsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading wallets" className="max-w-4xl mx-auto px-4 lg:px-8 pt-5 pb-6">
      <div className="pb-5 flex items-center justify-between gap-3">
        <div className="h-6 w-24 rounded-lg wall-shimmer" />
        <div className="flex items-center gap-2">
          <div className="w-11 h-11 rounded-xl wall-shimmer" />
          <div className="h-11 w-32 rounded-xl wall-shimmer" />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="px-4 py-3.5 min-h-[68px] wall-card rounded-2xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl wall-shimmer shrink-0" />
              <div className="space-y-1.5">
                <div className="h-4 w-28 rounded wall-shimmer" />
                <div className="h-3 w-20 rounded wall-shimmer" />
              </div>
            </div>
            <div className="h-5 w-24 rounded wall-shimmer" />
          </div>
        ))}
      </div>
    </div>
  )
}
