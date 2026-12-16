export default function TransactionsLoading() {
  return (
    <div className="flex flex-col min-h-screen animate-pulse">
      <div className="pt-8 px-4 pb-4 bg-white/80 border-b border-border">
        <div className="h-8 w-44 bg-gray-300/80 rounded-lg mb-4" />
        <div className="flex items-center space-x-2">
          <div className="flex-1 h-10 bg-gray-100 rounded-xl" />
          <div className="w-10 h-10 bg-gray-100 rounded-xl" />
        </div>
      </div>

      <div className="px-4 mt-6 space-y-6">
        {[0, 1].map((g) => (
          <div key={g}>
            <div className="h-3 w-24 bg-gray-200 rounded mb-3 ml-1" />
            <div className="ios-card bg-white divide-y divide-border/40 overflow-hidden">
              {[0, 1, 2].map((i) => (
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
        ))}
      </div>
    </div>
  )
}
