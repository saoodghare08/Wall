'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Upload } from 'lucide-react'
import { AccountItem } from '@/components/accounts/AccountItem'
import { AddAccountForm } from '@/components/accounts/AddAccountForm'
import { EditAccountForm } from '@/components/accounts/EditAccountForm'
import { DraggableBottomSheet } from '@/components/shared/DraggableBottomSheet'
import { useTransactionSheet } from '@/components/transactions/TransactionSheetProvider'
import { FALLBACK_RATES_PER_AED, convertAmount } from '@/lib/currency-rates'

export interface Account {
  id: string
  name: string
  type: string
  balance: number
  currency: string
  color: string
  icon?: string | null
  is_default: boolean
}

interface AccountsClientProps {
  accounts: Account[]
  initialOpenAdd?: boolean
  initialEditId?: string
}

export function AccountsClient({
  accounts,
  initialOpenAdd = false,
  initialEditId,
}: AccountsClientProps) {
  const router = useRouter()
  const { openImportTransactions } = useTransactionSheet()
  const [isAddOpen, setIsAddOpen] = useState(initialOpenAdd)
  const [editingAccount, setEditingAccount] = useState<Account | null>(
    () => (initialEditId ? accounts.find((a) => a.id === initialEditId) || null : null)
  )

  useEffect(() => {
    if (initialOpenAdd) {
      setEditingAccount(null)
      setIsAddOpen(true)
      router.replace('/accounts', { scroll: false })
    } else if (initialEditId) {
      const target = accounts.find((a) => a.id === initialEditId) || null
      setIsAddOpen(false)
      setEditingAccount(target)
      router.replace('/accounts', { scroll: false })
    }
  }, [initialOpenAdd, initialEditId, accounts, router])

  const positiveAedTotal = useMemo(() => {
    return accounts.reduce((sum, acc) => {
      const inAed = convertAmount(
        Number(acc.balance) || 0,
        acc.currency || 'AED',
        'AED',
        FALLBACK_RATES_PER_AED
      )
      return inAed > 0 ? sum + inAed : sum
    }, 0)
  }, [accounts])

  const closeSheet = () => {
    setIsAddOpen(false)
    setEditingAccount(null)
  }

  const isSheetOpen = isAddOpen || editingAccount !== null

  return (
    <div className="max-w-4xl mx-auto px-4 lg:px-8 pt-5 pb-6">
      <div className="pb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] leading-[26px] font-bold text-foreground">Wallets</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openImportTransactions}
            aria-label="Bulk Import CSV"
            title="Bulk Import CSV"
            className="w-11 h-11 rounded-xl wall-btn-surface wall-focus flex items-center justify-center cursor-pointer"
          >
            <Upload className="w-4 h-4 text-secondary" />
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingAccount(null)
              setIsAddOpen(true)
            }}
            className="h-11 px-4 rounded-xl wall-btn-primary wall-focus inline-flex items-center gap-1.5 text-[14px] font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.4} />
            <span>Add Wallet</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {accounts.map((account) => {
          const inAed = convertAmount(
            Number(account.balance) || 0,
            account.currency || 'AED',
            'AED',
            FALLBACK_RATES_PER_AED
          )
          const sharePct =
            positiveAedTotal > 0 && inAed > 0
              ? Math.round((inAed / positiveAedTotal) * 100)
              : undefined

          return (
            <AccountItem
              key={account.id}
              account={account}
              sharePct={sharePct}
              approxAed={account.currency !== 'AED' ? inAed : undefined}
              onEdit={(acc) => {
                setIsAddOpen(false)
                setEditingAccount(acc)
              }}
            />
          )
        })}

        {accounts.length === 0 && (
          <div className="wall-card p-8 text-center border-2 border-dashed border-border-strong">
            <p className="text-[16px] font-bold text-foreground">No wallets found</p>
            <p className="text-[12px] text-secondary mt-1.5">
              Add DIB, Ajman Bank, E&amp; Money, SBI, or Cash wallets to begin tracking.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingAccount(null)
                setIsAddOpen(true)
              }}
              className="mt-4 h-11 px-5 rounded-xl wall-btn-primary wall-focus text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add your first wallet</span>
            </button>
          </div>
        )}
      </div>

      <div className="mt-6">
        <div className="wall-card p-4 bg-surface-raised border border-border">
          <h4 className="text-[14px] font-bold text-foreground mb-1">Multi-Currency Ready</h4>
          <p className="text-[12px] text-secondary">
            Your balances are automatically tracked across AED, INR, and USD using live or custom exchange rates.
          </p>
        </div>
      </div>

      <DraggableBottomSheet
        isOpen={isSheetOpen}
        onClose={closeSheet}
        title={editingAccount ? 'Edit Wallet' : 'Add Wallet'}
        subtitle={
          editingAccount
            ? `Modify "${editingAccount.name}" details`
            : 'Setup a new bank or cash wallet'
        }
      >
        {editingAccount ? (
          <EditAccountForm
            key={editingAccount.id}
            account={editingAccount}
            onSuccess={closeSheet}
            onCancel={closeSheet}
          />
        ) : (
          <AddAccountForm onSuccess={closeSheet} />
        )}
      </DraggableBottomSheet>
    </div>
  )
}
