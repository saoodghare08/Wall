'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, List, Plus, Wallet, BarChart3 } from 'lucide-react'
import { cn } from '@/lib/utils'

const tabs = [
  { name: 'Home', href: '/dashboard', icon: Home },
  { name: 'Transactions', href: '/transactions', icon: List },
  { name: 'Add', href: '/add', icon: Plus, isFab: true },
  { name: 'Accounts', href: '/accounts', icon: Wallet },
  { name: 'Stats', href: '/stats', icon: BarChart3 },
]

export function BottomTabBar() {
  const pathname = usePathname()

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-md border-t border-border pb-safe pt-2 z-50">
      <div className="flex justify-around items-center px-2 relative">
        {tabs.map((tab) => {
          const isActive = pathname === tab.href
          const Icon = tab.icon

          if (tab.isFab) {
            return (
              <Link
                key={tab.name}
                href={tab.href}
                className="flex flex-col items-center -mt-8"
              >
                <div className="w-14 h-14 bg-primary rounded-full flex items-center justify-center shadow-lg shadow-primary/30 active:scale-95 transition-transform">
                  <Plus className="w-8 h-8 text-white" />
                </div>
                <span className="text-[10px] mt-1 font-medium text-primary">
                  {tab.name}
                </span>
              </Link>
            )
          }

          return (
            <Link
              key={tab.name}
              href={tab.href}
              className={cn(
                "flex flex-col items-center py-1 transition-colors",
                isActive ? "text-primary" : "text-secondary"
              )}
            >
              <Icon className="w-6 h-6" />
              <span className="text-[10px] mt-1 font-medium">{tab.name}</span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
