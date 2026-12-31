'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Home,
  ArrowLeftRight,
  Plus,
  Wallet,
  PieChart,
  Settings,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTransactionSheet } from '@/components/transactions/TransactionSheetProvider'

interface BottomTabBarProps {
  avatarUrl?: string | null
}

const navTabs = [
  { name: 'Home', href: '/dashboard', icon: Home },
  { name: 'Activity', href: '/transactions', icon: ArrowLeftRight },
  { name: 'Wallets', href: '/accounts', icon: Wallet },
  { name: 'Stats', href: '/stats', icon: PieChart },
  { name: 'Settings', href: '/settings', icon: Settings, isProfile: true },
]

export function BottomTabBar({ avatarUrl }: BottomTabBarProps) {
  const pathname = usePathname()
  const { openAddTransaction } = useTransactionSheet()

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-20 bg-linear-to-t from-background/95 via-background/50 to-transparent z-40"
      />

      <nav
        aria-label="Primary Navigation"
        className="fixed inset-x-0 bottom-safe-float z-50 px-3 sm:px-4 pointer-events-none"
      >
        <div className="max-w-md mx-auto flex items-center gap-2">
          {/* High-opacity blurred navigation pill — single instant active state, zero label clipping */}
          <div className="flex-1 min-w-0 liquid-glass-bar rounded-full p-1.5 grid grid-cols-5 gap-0.5 items-center pointer-events-auto">
            {navTabs.map((tab) => {
              const isActive =
                pathname === tab.href || pathname.startsWith(`${tab.href}/`)
              const Icon = tab.icon

              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  prefetch={true}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'relative min-h-[46px] flex flex-col items-center justify-center px-1 rounded-full min-w-0 select-none transition-colors active:scale-95 wall-focus',
                    isActive
                      ? 'bg-primary-soft text-primary-text'
                      : 'text-secondary hover:text-foreground'
                  )}
                >
                  <span className="flex items-center justify-center h-5">
                    {tab.isProfile && avatarUrl ? (
                      <span
                        className={cn(
                          'w-5 h-5 rounded-full overflow-hidden block',
                          isActive
                            ? 'ring-2 ring-primary-text ring-offset-1 ring-offset-card'
                            : 'ring-1 ring-border-strong opacity-90'
                        )}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={avatarUrl}
                          alt="Settings"
                          className="w-full h-full object-cover"
                        />
                      </span>
                    ) : (
                      <Icon
                        className="w-[19px] h-[19px] shrink-0"
                        strokeWidth={isActive ? 2.4 : 1.9}
                      />
                    )}
                  </span>
                  <span
                    className={cn(
                      'text-[10.5px] leading-none mt-1 whitespace-nowrap tracking-tight',
                      isActive ? 'font-bold text-primary-text' : 'font-medium'
                    )}
                  >
                    {tab.name}
                  </span>
                </Link>
              )
            })}
          </div>

          {/* Single Primary Add Transaction Action (Compact 48x48px FAB) */}
          <button
            type="button"
            onClick={openAddTransaction}
            aria-label="Add Transaction"
            className="w-12 h-12 rounded-full liquid-glass-fab wall-focus flex items-center justify-center shrink-0 pointer-events-auto cursor-pointer active:scale-92 transition-transform"
          >
            <Plus className="w-5 h-5" strokeWidth={2.6} />
          </button>
        </div>
      </nav>
    </>
  )
}
