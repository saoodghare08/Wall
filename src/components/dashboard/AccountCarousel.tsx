'use client'

import { formatCurrency } from '@/lib/utils'
import Link from 'next/link'
import { AccountIconBadge } from '@/components/accounts/accountIcons'

interface Account {
  id: string
  name: string
  type: 'bank' | 'cash' | 'credit_card' | 'savings'
  balance: number
  currency: string
  color: string
  icon?: string | null
}

export function AccountCarousel({ accounts = [] }: { accounts: Account[] }) {
  if (accounts.length === 0) return null

  return (
    <div className="mt-5">
      <div className="flex items-center justify-between px-4 mb-2">
        <h3 className="text-sm font-bold uppercase tracking-wider text-secondary">Accounts</h3>
        <Link href="/accounts" prefetch={true} className="text-primary text-[11px] font-bold uppercase tracking-wide">
          See All
        </Link>
      </div>

      <div className="flex space-x-2 overflow-x-auto px-4 pb-2 no-scrollbar">
        {accounts.map((account) => (
          <div
            key={account.id}
            className="shrink-0 w-[150px] ios-card p-3 relative overflow-hidden group active:scale-95 transition-transform bg-white border border-border/40"
          >
            <div className="flex items-center gap-2 mb-2">
              <AccountIconBadge
                icon={account.icon}
                type={account.type}
                color={account.color}
                name={account.name}
                containerClassName="w-6 h-6 rounded-md"
                iconClassName="w-3.5 h-3.5"
              />
              <p className="text-[10px] font-bold truncate text-secondary uppercase tracking-tight">
                {account.name}
              </p>
            </div>

            <div className="flex items-baseline justify-between">
              <p className="text-sm font-bold tracking-tight">
                {formatCurrency(account.balance, account.currency)}
              </p>
              <span className="text-[8px] font-black text-secondary/40 uppercase">
                {account.currency}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
