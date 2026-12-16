'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Home,
  ArrowLeftRight,
  Plus,
  Wallet,
  PieChart,
  CircleUserRound,
} from 'lucide-react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { useTransactionSheet } from '@/components/transactions/TransactionSheetProvider'

interface BottomTabBarProps {
  avatarUrl?: string | null
}

const navTabs = [
  { name: 'Home', shortName: 'Home', href: '/dashboard', icon: Home },
  { name: 'Transactions', shortName: 'Activity', href: '/transactions', icon: ArrowLeftRight },
  { name: 'Accounts', shortName: 'Accounts', href: '/accounts', icon: Wallet },
  { name: 'Stats', shortName: 'Stats', href: '/stats', icon: PieChart },
  { name: 'You', shortName: 'You', href: '/settings', icon: CircleUserRound, isProfile: true },
]

export function BottomTabBar({ avatarUrl }: BottomTabBarProps) {
  const pathname = usePathname()
  const { openAddTransaction } = useTransactionSheet()

  return (
    <>
      {/* Subtle bottom scroll fade so content melts cleanly under the floating glass bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-24 bg-linear-to-t from-background/90 via-background/40 to-transparent z-40"
      />

      {/* iOS 26 WhatsApp-style Floating Liquid Glass Capsule + Detached Action Button */}
      <nav
        aria-label="Primary Navigation"
        className="fixed inset-x-0 bottom-safe-float z-50 px-3 sm:px-5 pointer-events-none"
      >
        <div className="max-w-md mx-auto flex items-center gap-2 sm:gap-2.5">
          {/* Main Floating Frosted Glass Pill Capsule */}
          <div className="flex-1 min-w-0 liquid-glass-bar rounded-full p-1 sm:p-1.5 grid grid-cols-5 items-center pointer-events-auto">
            {navTabs.map((tab) => {
              const isActive =
                pathname === tab.href || pathname.startsWith(`${tab.href}/`)
              const Icon = tab.icon

              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  prefetch={true}
                  className={cn(
                    'relative flex flex-col items-center justify-center py-1.5 px-1 rounded-full min-w-0 select-none transition-colors active:scale-95',
                    isActive ? 'text-primary' : 'text-foreground/65 hover:text-foreground'
                  )}
                >
                  {/* Sliding Liquid Glass Active Indicator Pill */}
                  {isActive && (
                    <motion.span
                      layoutId="whatsapp-liquid-active-pill"
                      transition={{
                        type: 'spring',
                        stiffness: 440,
                        damping: 34,
                        mass: 0.8,
                      }}
                      className="absolute inset-0 rounded-full liquid-glass-pill-active"
                    />
                  )}

                  {/* Icon or WhatsApp "You" Avatar */}
                  <span className="relative z-10 flex items-center justify-center h-[22px]">
                    {tab.isProfile && avatarUrl ? (
                      <span
                        className={cn(
                          'w-[22px] h-[22px] rounded-full overflow-hidden block transition-all',
                          isActive
                            ? 'ring-2 ring-primary ring-offset-1 ring-offset-white/60'
                            : 'ring-1 ring-black/15 opacity-90'
                        )}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={avatarUrl}
                          alt="You"
                          className="w-full h-full object-cover"
                        />
                      </span>
                    ) : (
                      <Icon
                        className="w-[20px] h-[20px] sm:w-[21px] sm:h-[21px] shrink-0 transition-transform"
                        strokeWidth={isActive ? 2.4 : 1.85}
                      />
                    )}
                  </span>

                  {/* Crisp iOS SF-style Micro Label */}
                  <span
                    className={cn(
                      'relative z-10 text-[9.5px] sm:text-[10px] leading-tight mt-0.5 truncate max-w-full px-0.5 tracking-tight',
                      isActive ? 'font-bold text-primary' : 'font-medium'
                    )}
                  >
                    <span className="hidden min-[380px]:inline">{tab.name}</span>
                    <span className="min-[380px]:hidden">{tab.shortName}</span>
                  </span>
                </Link>
              )
            })}
          </div>

          {/* Detached Floating Circular Liquid Glass '+' Action Button */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={openAddTransaction}
            aria-label="Add Transaction"
            className="w-[54px] h-[54px] sm:w-[58px] sm:h-[58px] rounded-full liquid-glass-fab flex items-center justify-center text-white shrink-0 pointer-events-auto cursor-pointer"
          >
            <Plus className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2.5} />
          </motion.button>
        </div>
      </nav>
    </>
  )
}
