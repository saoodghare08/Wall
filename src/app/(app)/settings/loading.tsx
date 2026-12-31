export default function SettingsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading settings" className="max-w-3xl mx-auto pb-6">
      <div className="pt-5 px-4 sm:px-6 pb-4">
        <div className="h-6 w-24 rounded-lg wall-shimmer" />
      </div>
      <div className="px-4 sm:px-6 mb-6">
        <div className="wall-card p-4 h-[88px] flex items-center gap-4">
          <div className="w-14 h-14 rounded-full wall-shimmer shrink-0" />
          <div className="space-y-2 flex-1">
            <div className="h-4 w-36 rounded wall-shimmer" />
            <div className="h-3.5 w-44 rounded wall-shimmer" />
          </div>
        </div>
      </div>
      <div className="px-4 sm:px-6 space-y-6">
        <div className="space-y-2">
          <div className="h-3.5 w-24 rounded wall-shimmer ml-1" />
          <div className="wall-card p-2 h-16 grid grid-cols-3 gap-2">
            <div className="rounded-xl wall-shimmer" />
            <div className="rounded-xl wall-shimmer" />
            <div className="rounded-xl wall-shimmer" />
          </div>
        </div>
        <div className="wall-card h-56 wall-shimmer" />
        <div className="wall-card h-28 wall-shimmer" />
      </div>
    </div>
  )
}
