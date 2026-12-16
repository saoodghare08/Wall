export default function AccountsLoading() {
  return (
    <div className="pb-20 animate-pulse">
      <div className="pt-6 sm:pt-8 px-4 sm:px-6 pb-6 flex items-center justify-between">
        <div className="h-8 w-36 bg-gray-300/80 rounded-lg" />
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-white rounded-full border border-border/50" />
          <div className="w-10 h-10 bg-white rounded-full border border-border/50" />
        </div>
      </div>

      <div className="px-4 sm:px-6 space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="p-4 bg-white rounded-2xl shadow-xs flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-11 h-11 rounded-xl bg-gray-200" />
              <div className="space-y-2">
                <div className="h-3.5 w-28 bg-gray-200 rounded" />
                <div className="h-2.5 w-16 bg-gray-100 rounded" />
              </div>
            </div>
            <div className="h-4 w-20 bg-gray-200 rounded" />
          </div>
        ))}
      </div>
    </div>
  )
}
