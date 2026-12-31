'use client'

import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { formatCurrency } from '@/lib/utils'
import { Trash2, Edit3, MoreHorizontal } from 'lucide-react'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { SwipeableRow } from '@/components/shared/SwipeableRow'
import { AccountIconBadge } from './accountIcons'

interface Account {
  id: string
  name: string
  type: string
  balance: number
  currency: string
  color: string
  icon?: string | null
  is_default: boolean
}

export function AccountItem({
  account,
  sharePct,
  approxAed,
  onEdit,
}: {
  account: Account
  sharePct?: number
  approxAed?: number
  onEdit?: (account: Account) => void
}) {
  const router = useRouter()
  const supabase = createClient()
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
    document.addEventListener('pointerdown', handleOutside, true)
    window.addEventListener('scroll', handleClose, true)
    window.addEventListener('resize', handleClose)
    return () => {
      document.removeEventListener('pointerdown', handleOutside, true)
      window.removeEventListener('scroll', handleClose, true)
      window.removeEventListener('resize', handleClose)
    }
  }, [menuPos])

  const performDelete = async () => {
    setIsDeleting(true)
    const { error } = await supabase.from('accounts').delete().eq('id', account.id)

    if (error) {
      setErrorMsg(error.message)
      setIsDeleting(false)
    } else {
      router.refresh()
    }
  }

  const handleEdit = () => {
    setMenuPos(null)
    if (onEdit) {
      onEdit(account)
    } else {
      router.push(`/accounts?edit=${account.id}`)
    }
  }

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

  const metaItems: string[] = [account.type.replace('_', ' ')]
  if (typeof sharePct === 'number' && sharePct > 0) {
    metaItems.push(`${sharePct}% share`)
  }

  return (
    <>
      <SwipeableRow
        onRowClick={handleEdit}
        containerClassName="rounded-2xl border border-border shadow-xs"
        contentClassName="px-4 py-3.5 min-h-[68px] flex items-center justify-between gap-3 rounded-2xl"
        leftAction={{
          icon: <Edit3 className="w-5 h-5" />,
          label: 'Edit',
          onClick: handleEdit,
          bgClassName: 'bg-primary rounded-l-2xl',
        }}
        rightAction={{
          icon: <Trash2 className="w-5 h-5" />,
          label: 'Delete',
          onClick: () => setIsConfirmOpen(true),
          disabled: isDeleting,
          bgClassName: 'bg-danger rounded-r-2xl',
        }}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <AccountIconBadge
            icon={account.icon}
            type={account.type}
            color={account.color}
            name={account.name}
            containerClassName="w-10 h-10 rounded-xl"
            iconClassName="w-5 h-5"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] leading-[20px] font-bold text-foreground truncate">
                {account.name}
              </h3>
              {account.is_default && (
                <span className="px-1.5 py-0.5 rounded-md text-[11px] leading-none font-semibold bg-primary-soft text-primary-text shrink-0">
                  Default
                </span>
              )}
            </div>
            <p className="text-[12px] leading-[16px] text-secondary capitalize mt-0.5">
              {metaItems.join(' · ')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <div className="text-right">
            <p className="text-[16px] sm:text-[18px] leading-[22px] font-bold tabular-nums text-foreground whitespace-nowrap">
              {account.balance < 0 ? '− ' : ''}
              {formatCurrency(Math.abs(account.balance), account.currency)}
            </p>
            {typeof approxAed === 'number' && (
              <p className="text-[12px] leading-[16px] text-secondary tabular-nums whitespace-nowrap">
                ≈ {formatCurrency(Math.abs(approxAed), 'AED')}
              </p>
            )}
          </div>

          <button
            ref={btnRef}
            type="button"
            aria-label="Wallet options"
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
              onClick={handleEdit}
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
        title={`Delete "${account.name}"?`}
        description="This will permanently remove this wallet and all associated transactions."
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
