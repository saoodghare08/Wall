export default function SettingsLoading() {
  return (
    <div className="pb-24 animate-pulse">
      <div className="pt-6 sm:pt-8 px-4 sm:px-6 pb-4">
        <div className="h-8 w-32 bg-gray-300/80 rounded-lg" />
      </div>
      <div className="px-4 sm:px-6 mb-6">
        <div className="ios-card p-4 bg-white h-22" />
      </div>
      <div className="px-4 sm:px-6 space-y-6">
        <div className="ios-card bg-white h-56" />
        <div className="ios-card bg-white h-28" />
      </div>
    </div>
  )
}
