import { format } from 'date-fns'

interface DashboardHeaderProps {
  fullName?: string | null
  email?: string
}

export function DashboardHeader({ fullName, email }: DashboardHeaderProps) {
  const displayName = fullName || email?.split('@')[0] || 'User'
  const firstName = displayName.split(' ')[0] || displayName
  const todayLabel = format(new Date(), 'EEEE, d MMM')

  return (
    <header className="flex items-center justify-between gap-4 pb-4">
      <div className="min-w-0">
        <p className="text-[12px] leading-[16px] font-medium text-secondary">{todayLabel}</p>
        <h1 className="text-[20px] leading-[26px] tracking-tight font-bold text-foreground truncate mt-0.5">
          Hi, {firstName}
        </h1>
      </div>
    </header>
  )
}
