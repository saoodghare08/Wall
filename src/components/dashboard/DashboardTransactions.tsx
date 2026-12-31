'use client'

import { useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, ChevronRight, Plus, RotateCw, Wallet } from 'lucide-react'
import { TransactionItem, type TransactionItemData } from '@/components/transactions/TransactionItem'
import { useTransactionSheet } from '@/components/transactions/TransactionSheetProvider'
import { cn } from '@/lib/utils'

interface DashboardTransactionsProps {
  transactions: TransactionItemData[]
  hasError?: boolean
}

export function DashboardTransactions({
  transactions,
  hasError = false,
}: DashboardTransactionsProps) {
  const router = useRouter()
  const { openAddTransaction } = useTransactionSheet()
  const [isPending, startTransition] = useTransition()

  const handleRetry = () => {
    startTransition(() => {
      router.refresh()
    })
  }

  return (
    <section aria-label="Recent Activity" className="flex flex-col gap-2 min-w-0">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-[16px] leading-[22px] font-bold text-foreground">
          Recent Activity
        </h2>
        <Link
          href="/transactions"
          prefetch={true}
          className="min-h-[44px] px-3 -mr-3 rounded-xl inline-flex items-center gap-1 text-[13px] leading-[18px] font-semibold text-primary-text hover:opacity-80 transition-opacity wall-focus"
        >
          <span>View All</span>
          <ChevronRight className="w-4 h-4 shrink-0" />
        </Link>
      </div>

      {hasError ? (
        <div
          role="alert"
          style={{ boxShadow: 'var(--shadow-card)' }}
          className="bg-card border border-border rounded-2xl p-6 text-center flex flex-col items-center gap-3"
        >
          <div className="w-12 h-12 rounded-2xl bg-danger-bg text-danger border border-danger-border flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="flex flex-col gap-1 max-w-xs mx-auto">
            <h3 className="text-[17px] leading-[22px] font-bold text-foreground">
              Couldn’t load activity
            </h3>
            <p className="text-[12px] leading-[16px] text-secondary">
              Your wallet balances are safe, but recent activity didn’t respond in time.
            </p>
          </div>
          <button
            type="button"
            disabled={isPending}
            onClick={handleRetry}
            className="mt-1 h-11 px-5 rounded-xl wall-btn-surface wall-focus text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCw className={cn('w-4 h-4 shrink-0', isPending && 'animate-spin')} />
            <span>{isPending ? 'Retrying...' : 'Retry'}</span>
          </button>
        </div>
      ) : transactions.length === 0 ? (
        <div
          style={{ boxShadow: 'var(--shadow-card)' }}
          className="bg-card border border-border rounded-2xl p-6 text-center flex flex-col items-center gap-3"
        >
          <div className="w-12 h-12 rounded-2xl bg-primary-soft text-primary-text flex items-center justify-center mx-auto">
            <Wallet className="w-6 h-6" />
          </div>
          <div className="flex flex-col gap-1 max-w-xs mx-auto">
            <h3 className="text-[17px] leading-[22px] font-bold text-foreground">
              Squeaky clean ledger
            </h3>
            <p className="text-[12px] leading-[16px] text-secondary">
              Tap the + button below to log your first karak, grocery run, or salary credit.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddTransaction}
            className="mt-1 h-11 px-5 rounded-xl wall-btn-primary wall-focus text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4 shrink-0" strokeWidth={2.4} />
            <span>Add First Transaction</span>
          </button>
        </div>
      ) : (
        <div
          style={{ boxShadow: 'var(--shadow-card)' }}
          className="bg-card border border-border rounded-2xl overflow-hidden divide-y divide-border"
        >
          {transactions.map((tx, index) => (
            <TransactionItem
              key={tx.id}
              tx={tx}
              isLast={index === transactions.length - 1}
              showDate={true}
            />
          ))}
        </div>
      )}
    </section>
  )
}
