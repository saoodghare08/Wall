'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import {
  FALLBACK_RATES_PER_AED,
  getCrossRate,
  type RatesPerAED,
} from '@/lib/currency-rates'
import { RotateCcw } from 'lucide-react'
import type { TxAccountOption, TxCategoryOption } from './AddTransactionForm'

type TransactionType = 'expense' | 'income' | 'transfer'

export interface EditableTransaction {
  id: string
  amount: number
  type: string
  date: string
  note?: string | null
  account_id: string
  category_id?: string | null
  transfer_to_account_id?: string | null
  transfer_amount?: number | null
  exchange_rate?: number | null
}

interface EditTransactionFormProps {
  transaction: EditableTransaction
  accounts: TxAccountOption[]
  categories: TxCategoryOption[]
  ratesPerAED?: RatesPerAED
  rateMode?: 'live' | 'manual'
  onSuccess?: () => void
  onCancel?: () => void
}

function formatRateInput(rate: number): string {
  if (!Number.isFinite(rate) || rate <= 0) return '1'
  return rate >= 1 ? rate.toFixed(4).replace(/\.?0+$/, '') : rate.toFixed(6).replace(/\.?0+$/, '')
}

export function EditTransactionForm({
  transaction,
  accounts,
  categories,
  ratesPerAED = FALLBACK_RATES_PER_AED,
  rateMode = 'live',
  onSuccess,
  onCancel,
}: EditTransactionFormProps) {
  const router = useRouter()
  const supabase = createClient()

  const [type, setType] = useState<TransactionType>(
    (transaction.type as TransactionType) || 'expense'
  )
  const [amount, setAmount] = useState(transaction.amount.toString())
  const [selectedAccountId, setSelectedAccountId] = useState(transaction.account_id)
  const [targetAccountId, setTargetAccountId] = useState(
    transaction.transfer_to_account_id ||
      accounts.find((a) => a.id !== transaction.account_id)?.id ||
      ''
  )

  const matchingCategories = categories.filter((c) => !c.type || c.type === type)
  const [categoryId, setCategoryId] = useState(
    transaction.category_id || matchingCategories[0]?.id || categories[0]?.id || ''
  )
  const [note, setNote] = useState(transaction.note || '')
  const [date, setDate] = useState(transaction.date)

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId)
  const targetAccount = accounts.find((a) => a.id === targetAccountId)
  const isCrossCurrency =
    type === 'transfer' &&
    Boolean(selectedAccount && targetAccount && selectedAccount.currency !== targetAccount.currency)

  const defaultCrossRate =
    selectedAccount && targetAccount
      ? getCrossRate(selectedAccount.currency, targetAccount.currency, ratesPerAED)
      : 1

  const initialSavedRate =
    transaction.exchange_rate && transaction.exchange_rate > 0
      ? Number(transaction.exchange_rate)
      : defaultCrossRate

  const [customRateStr, setCustomRateStr] = useState(() => formatRateInput(initialSavedRate))
  const [receivedAmountStr, setReceivedAmountStr] = useState(() =>
    transaction.transfer_amount && transaction.transfer_amount > 0
      ? Number(transaction.transfer_amount).toFixed(2)
      : (Number(transaction.amount) * initialSavedRate).toFixed(2)
  )

  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    const validTargets = accounts.filter((a) => a.id !== selectedAccountId)
    if (validTargets.length > 0 && !validTargets.some((a) => a.id === targetAccountId)) {
      setTargetAccountId(validTargets[0].id)
    }
  }, [accounts, selectedAccountId, targetAccountId])

  useEffect(() => {
    if (type === 'transfer') return
    const filtered = categories.filter((c) => !c.type || c.type === type)
    if (filtered.length > 0 && !filtered.some((c) => c.id === categoryId)) {
      setCategoryId(filtered[0].id)
    }
  }, [type, categories, categoryId])

  // If user switches source or destination currency away from the original transaction's pair, load fresh rate
  const handleSourceAccountChange = (newAccId: string) => {
    const prevAcc = accounts.find((a) => a.id === selectedAccountId)
    const nextAcc = accounts.find((a) => a.id === newAccId)
    setSelectedAccountId(newAccId)
    if (nextAcc && targetAccount && prevAcc?.currency !== nextAcc.currency) {
      const nextRate = getCrossRate(nextAcc.currency, targetAccount.currency, ratesPerAED)
      setCustomRateStr(formatRateInput(nextRate))
      const numAmt = parseFloat(amount)
      if (!isNaN(numAmt) && numAmt > 0) {
        setReceivedAmountStr((numAmt * nextRate).toFixed(2))
      }
    }
  }

  const handleTargetAccountChange = (newTargetId: string) => {
    const prevTarget = accounts.find((a) => a.id === targetAccountId)
    const nextTarget = accounts.find((a) => a.id === newTargetId)
    setTargetAccountId(newTargetId)
    if (selectedAccount && nextTarget && prevTarget?.currency !== nextTarget.currency) {
      const nextRate = getCrossRate(selectedAccount.currency, nextTarget.currency, ratesPerAED)
      setCustomRateStr(formatRateInput(nextRate))
      const numAmt = parseFloat(amount)
      if (!isNaN(numAmt) && numAmt > 0) {
        setReceivedAmountStr((numAmt * nextRate).toFixed(2))
      }
    }
  }

  const handleAmountChange = (nextAmt: string) => {
    setAmount(nextAmt)
    const num = parseFloat(nextAmt)
    const activeRate = parseFloat(customRateStr) || defaultCrossRate
    if (!isNaN(num) && num > 0) {
      setReceivedAmountStr((num * activeRate).toFixed(2))
    } else {
      setReceivedAmountStr('')
    }
  }

  const handleRateInputChange = (nextRate: string) => {
    setCustomRateStr(nextRate)
    const r = parseFloat(nextRate)
    const numAmt = parseFloat(amount)
    if (!isNaN(r) && r > 0 && !isNaN(numAmt) && numAmt > 0) {
      setReceivedAmountStr((numAmt * r).toFixed(2))
    }
  }

  const handleReceivedInputChange = (nextReceived: string) => {
    setReceivedAmountStr(nextReceived)
    const rec = parseFloat(nextReceived)
    const numAmt = parseFloat(amount)
    if (!isNaN(rec) && rec > 0 && !isNaN(numAmt) && numAmt > 0) {
      setCustomRateStr(formatRateInput(rec / numAmt))
    }
  }

  const handleUseCurrentRate = () => {
    setCustomRateStr(formatRateInput(defaultCrossRate))
    const numAmt = parseFloat(amount)
    if (!isNaN(numAmt) && numAmt > 0) {
      setReceivedAmountStr((numAmt * defaultCrossRate).toFixed(2))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    const numAmount = parseFloat(amount)
    if (isNaN(numAmount) || numAmount <= 0) {
      setErrorMsg('Please enter a valid amount greater than 0.')
      return
    }

    if (type === 'transfer' && (!targetAccountId || targetAccountId === selectedAccountId)) {
      setErrorMsg('Please select a different destination account for transfers.')
      return
    }

    setLoading(true)

    const updateData: Record<string, unknown> = {
      type,
      amount: numAmount,
      account_id: selectedAccountId,
      note: note.trim(),
      date,
    }

    if (type === 'transfer') {
      const effectiveRate = isCrossCurrency
        ? parseFloat(customRateStr) || defaultCrossRate
        : 1
      const effectiveTransferAmount = isCrossCurrency
        ? parseFloat(receivedAmountStr) || Number((numAmount * effectiveRate).toFixed(2))
        : numAmount

      if (effectiveRate <= 0 || effectiveTransferAmount <= 0) {
        setLoading(false)
        setErrorMsg('Exchange rate and received amount must be greater than 0.')
        return
      }

      updateData.transfer_to_account_id = targetAccountId
      updateData.exchange_rate = Number(effectiveRate.toFixed(6))
      updateData.transfer_amount = Number(effectiveTransferAmount.toFixed(2))
      updateData.category_id = null
    } else {
      updateData.category_id = categoryId || null
      updateData.transfer_to_account_id = null
      updateData.transfer_amount = null
      updateData.exchange_rate = null
    }

    const { error } = await supabase
      .from('transactions')
      .update(updateData)
      .eq('id', transaction.id)

    if (error) {
      console.error('Update Error:', error)
      setErrorMsg(error.message)
      setLoading(false)
    } else {
      setLoading(false)
      if (onSuccess) {
        onSuccess()
      } else {
        router.push('/transactions')
      }
      router.refresh()
    }
  }

  const parsedRate = parseFloat(customRateStr) || defaultCrossRate

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Segmented Type Selector */}
      <div className="grid grid-cols-3 bg-white p-1 rounded-xl shadow-xs border border-border/40">
        {(['expense', 'income', 'transfer'] as TransactionType[]).map((t) => (
          <button
            key={t}
            type="button"
            disabled={t === 'transfer' && accounts.length < 2}
            onClick={() => setType(t)}
            className={cn(
              'py-2 rounded-lg text-xs font-bold capitalize transition-all active:scale-95 disabled:opacity-40',
              type === t ? 'bg-primary text-white shadow-xs' : 'text-secondary'
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Amount Input */}
      <div className="ios-card py-5 px-4 text-center bg-white">
        <p className="text-secondary text-[10px] font-bold uppercase tracking-widest mb-1">
          {type === 'transfer' ? 'You Send' : 'Amount'}
        </p>
        <div className="flex items-center justify-center space-x-1.5">
          <span className="text-lg sm:text-xl font-bold text-secondary shrink-0">
            {selectedAccount?.currency}
          </span>
          <input
            type="number"
            step="0.01"
            required
            value={amount}
            onChange={(e) => handleAmountChange(e.target.value)}
            className="text-4xl sm:text-5xl font-bold w-full max-w-[200px] min-w-0 outline-none text-center bg-transparent"
          />
        </div>
      </div>

      <div className="ios-card overflow-hidden">
        <div className="px-4 py-3.5 flex items-center justify-between gap-3 border-b border-border bg-white">
          <span className="text-sm font-medium text-secondary shrink-0">
            {type === 'transfer' ? 'From Account' : 'Account'}
          </span>
          <select
            value={selectedAccountId}
            onChange={(e) => handleSourceAccountChange(e.target.value)}
            className="text-sm font-bold outline-none bg-transparent text-right min-w-0 truncate"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.currency})
              </option>
            ))}
          </select>
        </div>

        {type === 'transfer' && (
          <div className="px-4 py-3.5 flex items-center justify-between gap-3 border-b border-border bg-white">
            <span className="text-sm font-medium text-secondary shrink-0">To Account</span>
            <select
              value={targetAccountId}
              onChange={(e) => handleTargetAccountChange(e.target.value)}
              className="text-sm font-bold outline-none bg-transparent text-primary text-right min-w-0 truncate"
            >
              {accounts
                .filter((a) => a.id !== selectedAccountId)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.currency})
                  </option>
                ))}
            </select>
          </div>
        )}

        {type !== 'transfer' && (
          <div className="px-4 py-3.5 flex items-center justify-between gap-3 border-b border-border bg-white">
            <span className="text-sm font-medium text-secondary shrink-0">Category</span>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="text-sm font-bold outline-none bg-transparent text-right min-w-0 truncate"
            >
              {matchingCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="px-4 py-3.5 flex items-center justify-between gap-3 border-b border-border bg-white">
          <span className="text-sm font-medium text-secondary shrink-0">Date</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="text-sm font-bold outline-none bg-transparent text-right min-w-0"
          />
        </div>

        <div className="px-4 py-3.5 flex items-center justify-between gap-3 bg-white">
          <span className="text-sm font-medium text-secondary shrink-0">Note</span>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a description..."
            className="text-sm min-w-0 flex-1 outline-none bg-transparent text-right"
          />
        </div>
      </div>

      {/* Editable Cross-Currency Conversion Card */}
      {type === 'transfer' && isCrossCurrency && (
        <div className="ios-card p-4 bg-primary/5 border border-primary/15 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black text-primary uppercase tracking-widest">
              Transfer Exchange Rate
            </span>
            <button
              type="button"
              onClick={handleUseCurrentRate}
              className="text-[10px] font-bold text-primary flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>
                Use {rateMode === 'manual' ? 'Configured' : 'Live'} (
                {formatRateInput(defaultCrossRate)})
              </span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white rounded-xl p-2.5 border border-border/60">
              <p className="text-[9px] font-bold text-secondary uppercase">
                1 {selectedAccount?.currency} = ({targetAccount?.currency})
              </p>
              <input
                type="number"
                step="any"
                min="0.000001"
                value={customRateStr}
                onChange={(e) => handleRateInputChange(e.target.value)}
                className="text-sm font-black text-foreground w-full outline-none bg-transparent mt-0.5"
              />
              {parsedRate > 0 && parsedRate < 1 && (
                <p className="text-[9px] text-secondary mt-0.5 truncate">
                  (1 {targetAccount?.currency} ≈ {(1 / parsedRate).toFixed(2)}{' '}
                  {selectedAccount?.currency})
                </p>
              )}
            </div>

            <div className="bg-white rounded-xl p-2.5 border border-primary/30">
              <p className="text-[9px] font-bold text-primary uppercase">
                {targetAccount?.name} Receives ({targetAccount?.currency})
              </p>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={receivedAmountStr}
                onChange={(e) => handleReceivedInputChange(e.target.value)}
                className="text-sm font-black text-primary w-full outline-none bg-transparent mt-0.5"
              />
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <p className="text-xs font-bold text-danger text-center px-2">{errorMsg}</p>
      )}

      <div className="flex gap-3 pt-1">
        <button
          type="button"
          onClick={() => (onCancel ? onCancel() : router.back())}
          className="flex-1 bg-gray-200/80 text-secondary py-3.5 rounded-2xl font-bold active:scale-95 transition-all"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading || !amount}
          className="flex-2 bg-primary text-white py-3.5 px-6 rounded-2xl font-bold shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-50"
        >
          {loading ? 'Updating...' : 'Save Changes'}
        </button>
      </div>
    </form>
  )
}
