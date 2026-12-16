import Link from 'next/link'

interface DashboardHeaderProps {
  fullName?: string | null
  avatarUrl?: string | null
  email?: string
}

export function DashboardHeader({ fullName, avatarUrl, email }: DashboardHeaderProps) {
  const displayName = fullName || email?.split('@')[0] || 'User'
  const initials = displayName
    .split(' ')
    .map((p: string) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="pt-6 px-4 pb-3">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-secondary text-sm font-medium">Welcome back,</p>
          <h1 className="text-2xl font-bold">{displayName}</h1>
        </div>
        <Link
          href="/settings"
          prefetch={true}
          className="w-11 h-11 bg-white rounded-full flex items-center justify-center border border-border shadow-sm overflow-hidden active:scale-95 transition-transform"
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt={displayName}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-xs font-black text-primary">{initials}</span>
          )}
        </Link>
      </div>
    </div>
  )
}
