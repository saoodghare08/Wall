'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { cn, formatCurrency } from '@/lib/utils'
import { ArrowUpRight, ArrowDownLeft, ArrowLeftRight, Trash2, Edit3 } from 'lucide-react'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { SwipeableRow } from '@/components/shared/SwipeableRow'
import { useTransactionSheet } from '@/components/transactions/TransactionSheetProvider'

interface TransactionItemProps {
  tx: {
    id: string
    amount: number
    type: string
    date: string
    note?: string
    account_id: string
    category_id?: string | null
    transfer_to_account_id?: string | null
    transfer_amount?: number | null
    exchange_rate?: number | null
    account: { name: string; currency: string }
    to_account?: { name: string; currency: string }
    category?: { name: string; color: string }
  }
  isLast: boolean
}

export function TransactionItem({ tx, isLast }: TransactionItemProps) {
  const router = useRouter()
  const supabase = createClient()
  const { openEditTransaction } = useTransactionSheet()
  const [isDeleting, setIsDeleting] = useState(false)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const performDelete = async () => {
    setIsDeleting(true)
    const { error } = await supabase.from('transactions').delete().eq('id', tx.id)

    if (error) {
      setErrorMsg(error.message)
      setIsDeleting(false)
    } else {
      router.refresh()
    }
  }

  return (
    <>
      <SwipeableRow
        contentClassName={cn(
          'p-3 flex items-center justify-between gap-2 shadow-sm',
          !isLast && 'border-b border-border/50'
        )}
        leftAction={{
          icon: <Edit3 className="w-5 h-5" />,
          label: 'Edit',
          onClick: () =>
            openEditTransaction({
              id: tx.id,
              amount: tx.amount,
              type: tx.type,
              date: tx.date,
              note: tx.note,
              account_id: tx.account_id,
              category_id: tx.category_id,
              transfer_to_account_id: tx.transfer_to_account_id,
              transfer_amount: tx.transfer_amount,
              exchange_rate: tx.exchange_rate,
            }),
          bgClassName: 'bg-blue-500',
        }}
        rightAction={{
          icon: <Trash2 className="w-5 h-5" />,
          label: 'Delete',
          onClick: () => setIsConfirmOpen(true),
          disabled: isDeleting,
          bgClassName: 'bg-danger',
        }}
      >
        <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center text-lg shadow-sm shrink-0"
            style={{
              backgroundColor: tx.type === 'transfer' ? '#F2F2F7' : `${tx.category?.color}15`,
              color: tx.type === 'transfer' ? '#000000' : tx.category?.color,
            }}
          >
            {tx.type === 'income' ? (
              <ArrowDownLeft className="w-4 h-4" />
            ) : tx.type === 'expense' ? (
              <ArrowUpRight className="w-4 h-4" />
            ) : (
              <ArrowLeftRight className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold truncate">
              {tx.type === 'transfer' ? `Transfer to ${tx.to_account?.name}` : tx.category?.name}
            </p>
            <p className="text-[10px] text-secondary font-medium uppercase tracking-tighter truncate">
              {tx.account?.name} {tx.note && `• ${tx.note}`}
            </p>
          </div>
        </div>

        <div className="flex items-center shrink-0">
          <div className="text-right">
            <p
              className={cn(
                'text-sm font-bold',
                tx.type === 'income'
                  ? 'text-success'
                  : tx.type === 'expense'
                  ? 'text-danger'
                  : 'text-foreground'
              )}
            >
              {tx.type === 'expense' ? '-' : tx.type === 'income' ? '+' : ''}
              {formatCurrency(tx.amount, tx.account?.currency)}
            </p>
            {tx.type === 'transfer' && tx.transfer_amount && tx.to_account && (
              <p className="text-[9px] text-secondary font-bold">
                {formatCurrency(tx.transfer_amount, tx.to_account.currency)}
              </p>
            )}
          </div>
        </div>
      </SwipeableRow>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={performDelete}
        title="Delete Transaction?"
        description={`This will permanently remove the ${tx.type} of ${formatCurrency(tx.amount, tx.account.currency)} from your records.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
      />

      {/* Error Dialog */}
      <ConfirmDialog
        isOpen={!!errorMsg}
        onClose={() => setErrorMsg(null)}
        onConfirm={() => setErrorMsg(null)}
        title="Error"
        description={errorMsg || ''}
        confirmText="Okay"
        cancelText="Close"
      />
    </>
  )
}
