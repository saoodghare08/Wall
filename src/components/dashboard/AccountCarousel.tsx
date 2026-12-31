'use client'

import Link from 'next/link'
import { ChevronRight, Plus } from 'lucide-react'
import { formatCurrency } from '@/lib/utils'
import { AccountIconBadge } from '@/components/accounts/accountIcons'
import {
  FALLBACK_RATES_PER_AED,
  convertAmount,
  type RatesPerAED,
} from '@/lib/currency-rates'

interface Account {
  id: string
  name: string
  type: 'bank' | 'cash' | 'credit_card' | 'savings' | string
  balance: number
  currency: string
  color: string
  icon?: string | null
  is_default?: boolean
}

const TYPE_LABELS: Record<string, string> = {
  bank: 'Bank',
  cash: 'Cash',
  credit_card: 'Card',
  savings: 'Savings',
}

export function AccountCarousel({
  accounts = [],
  baseCurrency = 'AED',
  ratesPerAED = FALLBACK_RATES_PER_AED,
}: {
  accounts: Account[]
  baseCurrency?: string
  ratesPerAED?: RatesPerAED
}) {
  const positiveBaseTotal = accounts.reduce((sum, acc) => {
    const inBase = convertAmount(Number(acc.balance) || 0, acc.currency || baseCurrency, baseCurrency, ratesPerAED)
    return inBase > 0 ? sum + inBase : sum
  }, 0)

  return (
    <section aria-label="Wallets" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-[16px] leading-[22px] font-bold text-foreground">Wallets</h2>
        <Link
          href="/accounts"
          prefetch={true}
          className="min-h-[44px] px-3 -mr-3 rounded-xl inline-flex items-center gap-1 text-[13px] leading-[18px] font-semibold text-primary-text hover:opacity-80 transition-opacity wall-focus"
        >
          <span>See All{accounts.length > 0 ? ` (${accounts.length})` : ''}</span>
          <ChevronRight className="w-4 h-4 shrink-0" />
        </Link>
      </div>

      {accounts.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[15px] leading-[21px] font-semibold text-foreground">
              No wallets connected yet
            </p>
            <p className="text-[12px] leading-[16px] text-secondary mt-1">
              Add DIB, Ajman Bank, E&amp; Money, SBI, or Cash wallets in AED or INR.
            </p>
          </div>
          <Link
            href="/accounts?add=1"
            className="h-11 px-4 rounded-xl wall-btn-surface wall-focus inline-flex items-center gap-2 text-[13px] font-semibold shrink-0"
          >
            <Plus className="w-4 h-4 text-primary-text" />
            <span>Add Wallet</span>
          </Link>
        </div>
      ) : (
        <div className="flex sm:grid sm:grid-cols-2 xl:grid-cols-3 gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0">
          {accounts.map((account) => {
            const bal = Number(account.balance) || 0
            const inBase = convertAmount(bal, account.currency || baseCurrency, baseCurrency, ratesPerAED)
            const sharePct =
              positiveBaseTotal > 0 && inBase > 0
                ? Math.round((inBase / positiveBaseTotal) * 100)
                : 0
            const isForeign = account.currency !== baseCurrency
            const typeLabel = TYPE_LABELS[account.type] || 'Wallet'

            return (
              <Link
                key={account.id}
                href={`/accounts?edit=${encodeURIComponent(account.id)}`}
                prefetch={true}
                style={{ boxShadow: 'var(--shadow-card)' }}
                className="snap-start shrink-0 min-w-[164px] sm:min-w-0 bg-card border border-border rounded-2xl p-3.5 text-left transition-all hover:-translate-y-0.5 hover:bg-surface-hover/50 active:scale-[0.98] flex flex-col justify-between gap-2.5 wall-focus"
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <AccountIconBadge
                    icon={account.icon}
                    type={account.type}
                    color={account.color}
                    name={account.name}
                    containerClassName="w-9 h-9 rounded-xl"
                    iconClassName="w-4 h-4"
                  />
                  <span className="px-2 py-0.5 rounded-md text-[12px] leading-[16px] font-semibold tabular-nums bg-surface-raised border border-border text-secondary shrink-0">
                    {sharePct > 0 ? `${sharePct}%` : typeLabel}
                  </span>
                </div>

                <div className="min-w-0 w-full">
                  <p className="text-[12px] leading-[16px] font-medium text-secondary truncate">
                    {account.name}
                  </p>
                  <p className="text-[15px] sm:text-[17px] leading-[21px] font-bold tabular-nums text-foreground whitespace-nowrap mt-0.5">
                    {bal < 0 ? '− ' : ''}
                    {formatCurrency(Math.abs(bal), account.currency)}
                  </p>
                  <p className="text-[12px] leading-[16px] text-secondary tabular-nums mt-0.5 whitespace-nowrap">
                    {isForeign
                      ? `≈ ${formatCurrency(Math.abs(inBase), baseCurrency)}`
                      : `${typeLabel}${account.is_default ? ' · Default' : ''}`}
                  </p>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )
}
