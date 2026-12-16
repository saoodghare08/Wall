export default function DashboardLoading() {
  return (
    <div className="flex flex-col min-h-screen animate-pulse">
      {/* Header Skeleton */}
      <div className="pt-6 px-4 pb-3">
        <div className="flex items-center justify-between mb-4">
          <div className="space-y-2">
            <div className="h-3.5 w-24 bg-gray-200 rounded-md" />
            <div className="h-7 w-36 bg-gray-300/80 rounded-lg" />
          </div>
          <div className="w-11 h-11 bg-white rounded-full border border-border/50" />
        </div>
      </div>

      {/* Balance Card Skeleton */}
      <div className="px-4 space-y-3">
        <div className="ios-card p-5 bg-primary/20 h-24" />
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          <div className="ios-card p-3 bg-white h-14" />
          <div className="ios-card p-3 bg-white h-14" />
        </div>
      </div>

      {/* Account Carousel Skeleton */}
      <div className="mt-5 px-4">
        <div className="flex items-center justify-between mb-2">
          <div className="h-3.5 w-20 bg-gray-200 rounded" />
          <div className="h-3 w-12 bg-gray-200 rounded" />
        </div>
        <div className="flex space-x-2 overflow-hidden">
          <div className="shrink-0 w-[150px] h-[72px] ios-card bg-white" />
          <div className="shrink-0 w-[150px] h-[72px] ios-card bg-white" />
          <div className="shrink-0 w-[150px] h-[72px] ios-card bg-white" />
        </div>
      </div>

      {/* Recent Transactions Skeleton */}
      <div className="px-4 mt-5">
        <div className="flex items-center justify-between mb-2">
          <div className="h-5 w-40 bg-gray-300/80 rounded-md" />
          <div className="h-4 w-14 bg-gray-200 rounded" />
        </div>
        <div className="ios-card bg-white divide-y divide-border/40 overflow-hidden">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="p-3.5 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-full bg-gray-200" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-28 bg-gray-200 rounded" />
                  <div className="h-2.5 w-20 bg-gray-100 rounded" />
                </div>
              </div>
              <div className="h-4 w-16 bg-gray-200 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
