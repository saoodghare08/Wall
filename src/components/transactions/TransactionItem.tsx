'use client'

import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { format, isToday, isYesterday, parseISO } from 'date-fns'
import { cn, formatCurrency } from '@/lib/utils'
import {
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeftRight,
  Trash2,
  Edit3,
  MoreHorizontal,
} from 'lucide-react'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { SwipeableRow } from '@/components/shared/SwipeableRow'
import { useTransactionSheet } from '@/components/transactions/TransactionSheetProvider'

export interface TransactionItemData {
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

interface TransactionItemProps {
  tx: TransactionItemData
  isLast: boolean
  showDate?: boolean
}

function formatCompactDate(dateStr: string): string {
  try {
    const parsed = parseISO(dateStr)
    if (isToday(parsed)) return 'Today'
    if (isYesterday(parsed)) return 'Yesterday'
    return format(parsed, 'd MMM')
  } catch {
    return dateStr
  }
}

export function TransactionItem({ tx, isLast, showDate = false }: TransactionItemProps) {
  const router = useRouter()
  const supabase = createClient()
  const { openEditTransaction } = useTransactionSheet()
  const [isDeleting, setIsDeleting] = useState(false)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuPos) return
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as Node
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        btnRef.current &&
        !btnRef.current.contains(target)
      ) {
        setMenuPos(null)
      }
    }
    const handleClose = () => setMenuPos(null)
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuPos(null)
    }
    document.addEventListener('pointerdown', handleOutside, true)
    document.addEventListener('keydown', handleKey)
    window.addEventListener('scroll', handleClose, true)
    window.addEventListener('resize', handleClose)
    return () => {
      document.removeEventListener('pointerdown', handleOutside, true)
      document.removeEventListener('keydown', handleKey)
      window.removeEventListener('scroll', handleClose, true)
      window.removeEventListener('resize', handleClose)
    }
  }, [menuPos])

  const toggleMenu = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (menuPos) {
      setMenuPos(null)
      return
    }
    const rect = btnRef.current?.getBoundingClientRect()
    if (!rect) return
    const spaceBelow = window.innerHeight - rect.bottom
    const top = spaceBelow < 120 ? Math.max(8, rect.top - 96) : rect.bottom + 4
    const right = Math.max(12, window.innerWidth - rect.right)
    setMenuPos({ top, right })
  }

  const handleOpenEdit = () => {
    setMenuPos(null)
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
    })
  }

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

  const hasNote = Boolean(tx.note && tx.note.trim())
  const primaryTitle =
    tx.type === 'transfer'
      ? `Transfer to ${tx.to_account?.name || 'Wallet'}`
      : hasNote
      ? tx.note!.trim()
      : tx.category?.name || 'Transaction'

  // Meta format: "Account · Category · Date" (currency already shown in amount)
  const metaParts: string[] = []
  if (tx.account?.name) metaParts.push(tx.account.name)
  if (tx.type !== 'transfer' && hasNote && tx.category?.name) {
    metaParts.push(tx.category.name)
  } else if (tx.type === 'transfer' && hasNote) {
    metaParts.push(tx.note!.trim())
  }
  if (showDate && tx.date) {
    metaParts.push(formatCompactDate(tx.date))
  }

  // Strictly preserve DB-configurable category color
  const catColor = tx.category?.color || '#3B82F6'

  return (
    <>
      <SwipeableRow
        onRowClick={handleOpenEdit}
        contentClassName={cn(
          'px-3.5 py-3 min-h-[64px] flex items-center justify-between gap-2.5',
          !isLast && 'border-b border-border'
        )}
        leftAction={{
          icon: <Edit3 className="w-5 h-5" />,
          label: 'Edit',
          onClick: handleOpenEdit,
          bgClassName: 'bg-primary',
        }}
        rightAction={{
          icon: <Trash2 className="w-5 h-5" />,
          label: 'Delete',
          onClick: () => setIsConfirmOpen(true),
          disabled: isDeleting,
          bgClassName: 'bg-danger',
        }}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
            style={
              tx.type === 'transfer'
                ? {
                    backgroundColor: 'var(--surface-raised)',
                    color: 'var(--foreground)',
                    borderColor: 'var(--border)',
                  }
                : tx.category?.color
                ? {
                    backgroundColor: `${catColor}1A`,
                    color: catColor,
                    borderColor: `${catColor}35`,
                  }
                : tx.type === 'income'
                ? {
                    backgroundColor: 'var(--success-bg)',
                    color: 'var(--success)',
                    borderColor: 'var(--success-border)',
                  }
                : {
                    backgroundColor: 'var(--danger-bg)',
                    color: 'var(--danger)',
                    borderColor: 'var(--danger-border)',
                  }
            }
          >
            {tx.type === 'income' ? (
              <ArrowUpRight className="w-4 h-4" strokeWidth={2.3} />
            ) : tx.type === 'expense' ? (
              <ArrowDownRight className="w-4 h-4" strokeWidth={2.3} />
            ) : (
              <ArrowLeftRight className="w-4 h-4" strokeWidth={2.3} />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[14px] sm:text-[15px] leading-[19px] font-semibold text-foreground line-clamp-2 break-words">
              {primaryTitle}
            </p>
            {metaParts.length > 0 && (
              <p className="text-[12px] leading-[16px] text-secondary truncate mt-0.5">
                {metaParts.join(' · ')}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <div className="text-right">
            <p
              className={cn(
                'text-[14px] sm:text-[15px] leading-[20px] font-bold tabular-nums whitespace-nowrap',
                tx.type === 'income'
                  ? 'text-success'
                  : tx.type === 'expense'
                  ? 'text-danger'
                  : 'text-foreground'
              )}
            >
              {tx.type === 'expense' ? '− ' : tx.type === 'income' ? '+ ' : ''}
              {formatCurrency(tx.amount, tx.account?.currency)}
            </p>
            {tx.type === 'transfer' && tx.transfer_amount && tx.to_account && (
              <p className="text-[12px] leading-[16px] text-secondary tabular-nums whitespace-nowrap">
                → {formatCurrency(tx.transfer_amount, tx.to_account.currency)}
              </p>
            )}
          </div>

          <button
            ref={btnRef}
            type="button"
            aria-label="Transaction options"
            aria-expanded={Boolean(menuPos)}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={toggleMenu}
            className="w-9 h-10 -mr-1.5 rounded-xl flex items-center justify-center text-secondary hover:text-foreground hover:bg-surface-hover active:scale-95 transition-colors cursor-pointer wall-focus"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>
      </SwipeableRow>

      {menuPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ top: menuPos.top, right: menuPos.right }}
            className="fixed z-120 w-36 rounded-2xl bg-card border border-border-strong shadow-2xl overflow-hidden py-1"
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleOpenEdit}
              className="w-full min-h-[44px] px-3.5 flex items-center gap-2.5 text-[13px] font-semibold text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <Edit3 className="w-4 h-4 text-primary-text" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={isDeleting}
              onClick={() => {
                setMenuPos(null)
                setIsConfirmOpen(true)
              }}
              className="w-full min-h-[44px] px-3.5 flex items-center gap-2.5 text-[13px] font-semibold text-danger hover:bg-danger-bg transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}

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
