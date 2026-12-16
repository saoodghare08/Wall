'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { formatCurrency } from '@/lib/utils'
import { Trash2, Edit3 } from 'lucide-react'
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
  onEdit,
}: {
  account: Account
  onEdit?: (account: Account) => void
}) {
  const router = useRouter()
  const supabase = createClient()
  const [isDeleting, setIsDeleting] = useState(false)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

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
    if (onEdit) {
      onEdit(account)
    } else {
      router.push(`/accounts?edit=${account.id}`)
    }
  }

  return (
    <>
      <SwipeableRow
        containerClassName="rounded-2xl"
        contentClassName="p-3.5 sm:p-4 flex items-center justify-between gap-2 shadow-sm rounded-2xl"
        leftAction={{
          icon: <Edit3 className="w-5 h-5" />,
          label: 'Edit',
          onClick: handleEdit,
          bgClassName: 'bg-blue-500 rounded-l-2xl',
        }}
        rightAction={{
          icon: <Trash2 className="w-5 h-5" />,
          label: 'Delete',
          onClick: () => setIsConfirmOpen(true),
          disabled: isDeleting,
          bgClassName: 'bg-danger rounded-r-2xl',
        }}
      >
        <div className="flex items-center space-x-3 min-w-0">
          <AccountIconBadge
            icon={account.icon}
            type={account.type}
            color={account.color}
            name={account.name}
            containerClassName="w-10 h-10 sm:w-11 sm:h-11 rounded-xl shadow-sm"
            iconClassName="w-5 h-5"
          />
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-foreground truncate">{account.name}</h3>
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className="text-[10px] font-bold text-secondary uppercase tracking-widest">
                {account.type} • {account.currency}
              </p>
              {account.is_default && (
                <span className="text-[8px] font-black bg-primary/10 text-primary px-1 py-0.5 rounded uppercase tracking-tighter">
                  Default
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-sm sm:text-base font-bold">
            {formatCurrency(account.balance, account.currency)}
          </p>
        </div>
      </SwipeableRow>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={performDelete}
        title={`Delete "${account.name}"?`}
        description="This will permanently remove this account and all associated transactions."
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
