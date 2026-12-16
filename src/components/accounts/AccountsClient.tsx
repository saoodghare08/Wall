'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { AccountItem } from '@/components/accounts/AccountItem'
import { AddAccountForm } from '@/components/accounts/AddAccountForm'
import { EditAccountForm } from '@/components/accounts/EditAccountForm'
import { DraggableBottomSheet } from '@/components/shared/DraggableBottomSheet'
import { useTransactionSheet } from '@/components/transactions/TransactionSheetProvider'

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

  const closeSheet = () => {
    setIsAddOpen(false)
    setEditingAccount(null)
  }

  const isSheetOpen = isAddOpen || editingAccount !== null

  return (
    <div className="pb-20">
      <div className="pt-6 sm:pt-8 px-4 sm:px-6 pb-6 flex items-center justify-between">
        <h1 className="text-2xl sm:text-3xl font-bold">Accounts</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openImportTransactions}
            aria-label="Bulk Import Transactions"
            className="w-10 h-10 bg-white rounded-full flex items-center justify-center border border-border shadow-sm active:scale-90 transition-transform cursor-pointer"
          >
            <svg
              className="w-5 h-5 text-secondary"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingAccount(null)
              setIsAddOpen(true)
            }}
            aria-label="Add Account"
            className="w-10 h-10 bg-white rounded-full flex items-center justify-center border border-border shadow-sm active:scale-90 transition-transform cursor-pointer"
          >
            <Plus className="w-6 h-6 text-primary" />
          </button>
        </div>
      </div>

      <div className="px-4 sm:px-6 space-y-3">
        {accounts.map((account) => (
          <AccountItem
            key={account.id}
            account={account}
            onEdit={(acc) => {
              setIsAddOpen(false)
              setEditingAccount(acc)
            }}
          />
        ))}

        {accounts.length === 0 && (
          <div className="ios-card p-10 sm:p-12 text-center border-2 border-dashed border-border bg-transparent">
            <p className="text-secondary font-medium">No accounts found.</p>
            <button
              type="button"
              onClick={() => {
                setEditingAccount(null)
                setIsAddOpen(true)
              }}
              className="mt-4 inline-block text-primary font-bold active:scale-95 transition-transform"
            >
              Add your first account
            </button>
          </div>
        )}
      </div>

      <div className="mt-10 px-4 sm:px-6">
        <div className="ios-card p-6 bg-linear-to-br from-primary to-blue-600 text-white">
          <h4 className="font-bold mb-1">Multi-Currency Ready</h4>
          <p className="text-xs text-white/80 leading-relaxed">
            Your balances are automatically tracked in AED, INR, and other currencies using live
            exchange rates.
          </p>
        </div>
      </div>

      {/* Shared Draggable iOS Slide-Up Sheet for Add & Edit Account */}
      <DraggableBottomSheet
        isOpen={isSheetOpen}
        onClose={closeSheet}
        title={editingAccount ? 'Edit Account' : 'Add Account'}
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
