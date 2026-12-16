'use client'

import { createContext, useContext, useState, useEffect, Suspense } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { DraggableBottomSheet } from '@/components/shared/DraggableBottomSheet'
import {
  AddTransactionForm,
  type TxAccountOption,
  type TxCategoryOption,
} from '@/components/transactions/AddTransactionForm'
import {
  EditTransactionForm,
  type EditableTransaction,
} from '@/components/transactions/EditTransactionForm'
import { BulkImportForm } from '@/components/transactions/BulkImportForm'
import { createClient } from '@/lib/supabase/client'
import { FALLBACK_RATES_PER_AED, type RatesPerAED } from '@/lib/currency-rates'

interface TransactionSheetContextValue {
  openAddTransaction: () => void
  openEditTransaction: (tx: EditableTransaction) => void
  openImportTransactions: () => void
  closeTransactionSheet: () => void
}

const TransactionSheetContext = createContext<TransactionSheetContextValue | null>(null)

export function useTransactionSheet() {
  const ctx = useContext(TransactionSheetContext)
  if (!ctx) {
    throw new Error('useTransactionSheet must be used inside TransactionSheetProvider')
  }
  return ctx
}

function TransactionSheetUrlWatcher({
  openAdd,
  openEditById,
  openImport,
}: {
  openAdd: () => void
  openEditById: (id: string) => void
  openImport: () => void
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  useEffect(() => {
    const addParam = searchParams.get('addTx')
    const editParam = searchParams.get('editTx')
    const importParam = searchParams.get('importTx')

    if (addParam === '1') {
      openAdd()
      const next = new URLSearchParams(searchParams.toString())
      next.delete('addTx')
      const qs = next.toString()
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    } else if (editParam) {
      openEditById(editParam)
      const next = new URLSearchParams(searchParams.toString())
      next.delete('editTx')
      const qs = next.toString()
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    } else if (importParam === '1') {
      openImport()
      const next = new URLSearchParams(searchParams.toString())
      next.delete('importTx')
      const qs = next.toString()
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    }
  }, [searchParams, pathname, router, openAdd, openEditById, openImport])

  return null
}

export function TransactionSheetProvider({
  accounts,
  categories,
  ratesPerAED = FALLBACK_RATES_PER_AED,
  rateMode = 'live',
  children,
}: {
  accounts: TxAccountOption[]
  categories: TxCategoryOption[]
  ratesPerAED?: RatesPerAED
  rateMode?: 'live' | 'manual'
  children: React.ReactNode
}) {
  const [mode, setMode] = useState<'closed' | 'add' | 'edit' | 'import'>('closed')
  const [editingTx, setEditingTx] = useState<EditableTransaction | null>(null)

  const openAddTransaction = () => {
    setEditingTx(null)
    setMode('add')
  }

  const openEditTransaction = (tx: EditableTransaction) => {
    setEditingTx(tx)
    setMode('edit')
  }

  const openImportTransactions = () => {
    setEditingTx(null)
    setMode('import')
  }

  const openEditById = async (id: string) => {
    const supabase = createClient()
    const { data } = await supabase
      .from('transactions')
      .select(
        'id, amount, type, date, note, account_id, category_id, transfer_to_account_id, transfer_amount, exchange_rate'
      )
      .eq('id', id)
      .maybeSingle()

    if (data) {
      openEditTransaction(data as EditableTransaction)
    }
  }

  const closeTransactionSheet = () => {
    setMode('closed')
    setEditingTx(null)
  }

  const sheetTitle =
    mode === 'edit'
      ? 'Edit Transaction'
      : mode === 'import'
      ? 'Bulk Import CSV'
      : 'Add Transaction'

  const sheetSubtitle =
    mode === 'edit'
      ? 'Update amount, account, category, or date'
      : mode === 'import'
      ? 'Upload CSV or download your pre-filled template'
      : 'Record an expense, income, or transfer'

  return (
    <TransactionSheetContext.Provider
      value={{
        openAddTransaction,
        openEditTransaction,
        openImportTransactions,
        closeTransactionSheet,
      }}
    >
      <Suspense fallback={null}>
        <TransactionSheetUrlWatcher
          openAdd={openAddTransaction}
          openEditById={openEditById}
          openImport={openImportTransactions}
        />
      </Suspense>

      {children}

      <DraggableBottomSheet
        isOpen={mode !== 'closed'}
        onClose={closeTransactionSheet}
        title={sheetTitle}
        subtitle={sheetSubtitle}
      >
        {mode === 'edit' && editingTx ? (
          <EditTransactionForm
            key={editingTx.id}
            transaction={editingTx}
            accounts={accounts}
            categories={categories}
            ratesPerAED={ratesPerAED}
            rateMode={rateMode}
            onSuccess={closeTransactionSheet}
            onCancel={closeTransactionSheet}
          />
        ) : mode === 'import' ? (
          <BulkImportForm
            availableAccounts={accounts.map((a) => a.name)}
            availableCategories={categories.map((c) => c.name)}
            ratesPerAED={ratesPerAED}
            onSuccess={closeTransactionSheet}
          />
        ) : (
          <AddTransactionForm
            accounts={accounts}
            categories={categories}
            ratesPerAED={ratesPerAED}
            rateMode={rateMode}
            onSuccess={closeTransactionSheet}
            onCancel={closeTransactionSheet}
          />
        )}
      </DraggableBottomSheet>
    </TransactionSheetContext.Provider>
  )
}
