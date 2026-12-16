'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { cn, formatCurrency } from '@/lib/utils'
import {
  FALLBACK_RATES_PER_AED,
  getCrossRate,
  type RatesPerAED,
} from '@/lib/currency-rates'
import { Wallet, RotateCcw } from 'lucide-react'

type TransactionType = 'expense' | 'income' | 'transfer'

export interface TxAccountOption {
  id: string
  name: string
  currency: string
  balance: number
}

export interface TxCategoryOption {
  id: string
  name: string
  icon: string | null
  color: string | null
  type?: 'expense' | 'income'
}

interface AddTransactionFormProps {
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

export function AddTransactionForm({
  accounts,
  categories,
  ratesPerAED = FALLBACK_RATES_PER_AED,
  rateMode = 'live',
  onSuccess,
  onCancel,
}: AddTransactionFormProps) {
  const router = useRouter()
  const supabase = createClient()

  const [type, setType] = useState<TransactionType>('expense')
  const [amount, setAmount] = useState('')
  const [selectedAccountId, setSelectedAccountId] = useState(accounts[0]?.id || '')
  const [targetAccountId, setTargetAccountId] = useState(accounts[1]?.id || '')

  const matchingCategories = categories.filter((c) => !c.type || c.type === type)
  const [categoryId, setCategoryId] = useState(
    matchingCategories[0]?.id || categories[0]?.id || ''
  )
  const [note, setNote] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])

  // Cross-currency editable rate & target amount
  const [customRateStr, setCustomRateStr] = useState('')
  const [receivedAmountStr, setReceivedAmountStr] = useState('')
  const [isRateOverridden, setIsRateOverridden] = useState(false)

  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!selectedAccountId && accounts[0]?.id) {
      setSelectedAccountId(accounts[0].id)
    }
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

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId)
  const targetAccount = accounts.find((a) => a.id === targetAccountId)
  const isCrossCurrency =
    type === 'transfer' &&
    Boolean(selectedAccount && targetAccount && selectedAccount.currency !== targetAccount.currency)

  const defaultCrossRate =
    selectedAccount && targetAccount
      ? getCrossRate(selectedAccount.currency, targetAccount.currency, ratesPerAED)
      : 1

  // Sync rate & received amount whenever currency pair changes
  useEffect(() => {
    setIsRateOverridden(false)
    setCustomRateStr(formatRateInput(defaultCrossRate))
    const numAmt = parseFloat(amount)
    if (!isNaN(numAmt) && numAmt > 0) {
      setReceivedAmountStr((numAmt * defaultCrossRate).toFixed(2))
    } else {
      setReceivedAmountStr('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAccount?.currency, targetAccount?.currency, defaultCrossRate])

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
    setIsRateOverridden(true)
    const r = parseFloat(nextRate)
    const numAmt = parseFloat(amount)
    if (!isNaN(r) && r > 0 && !isNaN(numAmt) && numAmt > 0) {
      setReceivedAmountStr((numAmt * r).toFixed(2))
    }
  }

  const handleReceivedInputChange = (nextReceived: string) => {
    setReceivedAmountStr(nextReceived)
    setIsRateOverridden(true)
    const rec = parseFloat(nextReceived)
    const numAmt = parseFloat(amount)
    if (!isNaN(rec) && rec > 0 && !isNaN(numAmt) && numAmt > 0) {
      setCustomRateStr(formatRateInput(rec / numAmt))
    }
  }

  const handleResetToDefaultRate = () => {
    setIsRateOverridden(false)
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

    const { data: claimsData } = await supabase.auth.getClaims()
    const userId = claimsData?.claims?.sub
    if (!userId) {
      setLoading(false)
      setErrorMsg('Session expired. Please log in again.')
      return
    }

    const txData: Record<string, unknown> = {
      user_id: userId,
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

      txData.transfer_to_account_id = targetAccountId
      txData.exchange_rate = Number(effectiveRate.toFixed(6))
      txData.transfer_amount = Number(effectiveTransferAmount.toFixed(2))
    } else {
      txData.category_id = categoryId || null
    }

    const { error } = await supabase.from('transactions').insert(txData)

    if (error) {
      console.error('Add Transaction Error:', error)
      setErrorMsg(error.message)
      setLoading(false)
    } else {
      const currency = selectedAccount?.currency || 'AED'
      const formatted = formatCurrency(numAmount, currency)
      const catName = categories.find((c) => c.id === categoryId)?.name || 'Transaction'
      fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'notify_transaction',
          txType: type,
          txAmount: numAmount,
          payload: {
            title:
              type === 'expense'
                ? `Expense Logged: -${formatted}`
                : type === 'income'
                ? `Income Received: +${formatted}`
                : `Transfer Sent: ${formatted}`,
            body:
              type === 'transfer'
                ? `From ${selectedAccount?.name} to ${targetAccount?.name}${note ? ` • ${note}` : ''}`
                : `${catName} (${selectedAccount?.name})${note ? ` • ${note}` : ''}`,
            url: '/transactions',
            tag: 'wall-tx-alert',
          },
        }),
      }).catch(() => undefined)

      setAmount('')
      setNote('')
      setReceivedAmountStr('')
      setIsRateOverridden(false)
      setLoading(false)
      if (onSuccess) {
        onSuccess()
      } else {
        router.push('/dashboard')
      }
      router.refresh()
    }
  }

  if (accounts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
        <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mb-4 shadow-xs">
          <Wallet className="w-8 h-8 text-secondary" />
        </div>
        <h3 className="text-base font-bold">No Accounts Found</h3>
        <p className="text-secondary text-xs mt-1.5 mb-5 max-w-xs leading-relaxed">
          Add at least one bank or cash account before tracking transactions.
        </p>
        <button
          type="button"
          onClick={() => {
            onCancel?.()
            router.push('/accounts?add=1')
          }}
          className="bg-primary text-white px-6 py-3 rounded-xl text-sm font-bold active:scale-95 transition-transform"
        >
          Add My First Account
        </button>
      </div>
    )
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

      {/* Large Amount Card */}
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
            value={amount}
            onChange={(e) => handleAmountChange(e.target.value)}
            placeholder="0.00"
            step="0.01"
            required
            className="text-4xl sm:text-5xl font-bold w-full max-w-[200px] min-w-0 outline-none placeholder:text-gray-200 text-center bg-transparent"
          />
        </div>
      </div>

      {/* Form Fields */}
      <div className="ios-card overflow-hidden">
        {/* Account Selector */}
        <div className="px-4 py-3.5 flex items-center justify-between gap-3 border-b border-border bg-white">
          <span className="text-sm font-medium text-secondary shrink-0">
            {type === 'transfer' ? 'From Account' : 'Account'}
          </span>
          <select
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            className="text-sm font-bold outline-none bg-transparent text-right min-w-0 truncate"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.currency})
              </option>
            ))}
          </select>
        </div>

        {/* Target Account for Transfers */}
        {type === 'transfer' && (
          <div className="px-4 py-3.5 flex items-center justify-between gap-3 border-b border-border bg-white">
            <span className="text-sm font-medium text-secondary shrink-0">To Account</span>
            <select
              value={targetAccountId}
              onChange={(e) => setTargetAccountId(e.target.value)}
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

        {/* Category Selector (Hidden for transfers) */}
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

        {/* Date Picker */}
        <div className="px-4 py-3.5 flex items-center justify-between gap-3 border-b border-border bg-white">
          <span className="text-sm font-medium text-secondary shrink-0">Date</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="text-sm font-bold outline-none bg-transparent text-right min-w-0"
          />
        </div>

        {/* Note Input */}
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

      {/* Live / Manual Editable Cross-Currency Conversion Card */}
      {type === 'transfer' && isCrossCurrency && (
        <div className="ios-card p-4 bg-primary/5 border border-primary/15 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-black text-primary uppercase tracking-widest">
                {isRateOverridden
                  ? 'Custom Transfer Rate'
                  : rateMode === 'manual'
                  ? 'Configured Rate'
                  : 'Live Market Rate'}
              </span>
            </div>
            {isRateOverridden && (
              <button
                type="button"
                onClick={handleResetToDefaultRate}
                className="text-[10px] font-bold text-primary flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset ({formatRateInput(defaultCrossRate)})</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {/* Editable Exchange Rate */}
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

            {/* Editable Recipient Amount */}
            <div className="bg-white rounded-xl p-2.5 border border-primary/30">
              <p className="text-[9px] font-bold text-primary uppercase">
                {targetAccount?.name} Receives ({targetAccount?.currency})
              </p>
              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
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
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 bg-gray-200/80 text-secondary py-3.5 rounded-2xl font-bold active:scale-95 transition-all"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={loading || !amount}
          className="flex-2 w-full bg-primary text-white py-3.5 px-6 rounded-2xl font-bold shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-50"
        >
          {loading ? 'Saving...' : 'Save Transaction'}
        </button>
      </div>
    </form>
  )
}
