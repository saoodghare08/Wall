export default function StatsLoading() {
  return (
    <div className="pb-20 animate-pulse">
      <div className="pt-8 px-4 pb-6 space-y-2">
        <div className="h-8 w-36 bg-gray-300/80 rounded-lg" />
        <div className="h-3.5 w-32 bg-gray-200 rounded" />
      </div>
      <div className="px-4 space-y-8">
        <div className="ios-card p-6 bg-white h-80" />
        <div className="ios-card p-6 bg-white h-80" />
      </div>
    </div>
  )
}
