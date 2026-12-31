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
import { Wallet, RotateCcw, ChevronRight } from 'lucide-react'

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

function pickSmartDefaultCategory(
  available: TxCategoryOption[],
  txType: TransactionType
): string {
  if (available.length === 0) return ''

  if (typeof window !== 'undefined') {
    try {
      const lastId = window.localStorage.getItem(`wall-last-category-${txType}`)
      if (lastId && available.some((c) => c.id === lastId)) {
        return lastId
      }
    } catch {
      // ignore storage access issues
    }
  }

  const preferredKeywords =
    txType === 'income'
      ? ['salary', 'income', 'freelance', 'pay', 'other']
      : ['food', 'grocer', 'dining', 'coffee', 'transport', 'shopping', 'other']

  for (const kw of preferredKeywords) {
    const found = available.find((c) => c.name.toLowerCase().includes(kw))
    if (found) return found.id
  }

  const nonAdjustment = available.find(
    (c) => !c.name.toLowerCase().includes('adjust')
  )
  return nonAdjustment?.id || available[0].id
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
  const [categoryId, setCategoryId] = useState(() =>
    pickSmartDefaultCategory(matchingCategories, 'expense')
  )
  const [note, setNote] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])

  const [customRateStr, setCustomRateStr] = useState('')
  const [receivedAmountStr, setReceivedAmountStr] = useState('')
  const [isRateOverridden, setIsRateOverridden] = useState(false)

  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const rememberCategory = (txType: TransactionType, id: string) => {
    if (!id || typeof window === 'undefined') return
    try {
      window.localStorage.setItem(`wall-last-category-${txType}`, id)
    } catch {
      // ignore storage errors
    }
  }

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType)
    if (nextType !== 'transfer') {
      const nextFiltered = categories.filter((c) => !c.type || c.type === nextType)
      setCategoryId(pickSmartDefaultCategory(nextFiltered, nextType))
    }
  }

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
      setCategoryId(pickSmartDefaultCategory(filtered, type))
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

  const handleSelectCategory = (nextCatId: string) => {
    setCategoryId(nextCatId)
    rememberCategory(type, nextCatId)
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
      setErrorMsg('Please select a different destination wallet for transfers.')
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
      if (categoryId) rememberCategory(type, categoryId)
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
      <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
        <div className="w-14 h-14 bg-surface-raised border border-border rounded-2xl flex items-center justify-center mb-3">
          <Wallet className="w-7 h-7 text-secondary" />
        </div>
        <h3 className="text-[18px] leading-[24px] font-bold text-foreground">No Wallets Found</h3>
        <p className="text-secondary text-[13px] leading-[18px] mt-1.5 mb-5 max-w-xs">
          Add at least one bank or cash wallet before tracking transactions.
        </p>
        <button
          type="button"
          onClick={() => {
            onCancel?.()
            router.push('/accounts?add=1')
          }}
          className="h-11 px-5 rounded-xl wall-btn-primary wall-focus text-[14px] font-semibold cursor-pointer"
        >
          Add My First Wallet
        </button>
      </div>
    )
  }

  const parsedRate = parseFloat(customRateStr) || defaultCrossRate
  const parsedAmt = parseFloat(amount)
  const isAmountValid = !isNaN(parsedAmt) && parsedAmt > 0
  const isTransferInvalid =
    type === 'transfer' && (!targetAccountId || targetAccountId === selectedAccountId)
  const isSubmitDisabled = loading || !isAmountValid || isTransferInvalid

  const disabledHint = !isAmountValid
    ? 'Enter an amount above 0 to enable Save'
    : isTransferInvalid
    ? 'Select two different wallets for transfer'
    : null

  const amountCharWidth = Math.min(12, Math.max(4, (amount || '0.00').length + 0.6))

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Segmented Type Selector */}
      <div className="grid grid-cols-3 bg-surface-raised p-1 rounded-2xl border border-border">
        {(['expense', 'income', 'transfer'] as TransactionType[]).map((t) => (
          <button
            key={t}
            type="button"
            disabled={t === 'transfer' && accounts.length < 2}
            onClick={() => handleTypeChange(t)}
            className={cn(
              'min-h-[42px] rounded-xl text-[13px] leading-[18px] font-semibold capitalize transition-all active:scale-95 disabled:opacity-40 wall-focus cursor-pointer',
              type === t
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-secondary hover:text-foreground'
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Centered Amount Unit (Currency + Number together, capped at 28px) */}
      <label className="wall-card py-4 px-4 text-center bg-card block cursor-text">
        <p className="text-secondary text-[12px] leading-[16px] font-semibold mb-1">
          {type === 'transfer' ? 'You Send' : 'Amount'}
        </p>
        <div className="inline-flex items-baseline justify-center gap-1.5 max-w-full mx-auto">
          <span className="text-[18px] leading-[24px] font-bold text-secondary shrink-0">
            {selectedAccount?.currency}
          </span>
          <input
            type="number"
            inputMode="decimal"
            value={amount}
            onChange={(e) => handleAmountChange(e.target.value)}
            placeholder="0.00"
            step="0.01"
            required
            style={{ width: `${amountCharWidth}ch` }}
            className="text-[28px] leading-[34px] tabular-nums font-bold min-w-[4ch] max-w-[190px] outline-none placeholder:text-secondary/45 text-left bg-transparent text-foreground"
          />
        </div>
      </label>

      {/* Quick Category Chips (Preserving DB category colors, 1-tap selection) */}
      {type !== 'transfer' && matchingCategories.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[12px] leading-[16px] font-semibold text-secondary px-1">
            Category
          </p>
          <div className="relative">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pr-8 pb-0.5">
              {matchingCategories.map((c) => {
                const isSelected = c.id === categoryId
                const dotColor = c.color || '#3B82F6'
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectCategory(c.id)}
                    className={cn(
                      'min-h-[38px] px-3 rounded-xl text-[13px] leading-[18px] font-semibold border inline-flex items-center gap-2 shrink-0 transition-all active:scale-95 cursor-pointer wall-focus',
                      isSelected
                        ? 'bg-primary-soft text-primary-text border-primary'
                        : 'bg-card text-foreground border-border hover:bg-surface-hover'
                    )}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: dotColor }}
                    />
                    <span>{c.name}</span>
                  </button>
                )
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-linear-to-l from-background to-transparent"
            />
          </div>
        </div>
      )}

      {/* Form Fields */}
      <div className="wall-card overflow-hidden divide-y divide-border">
        {/* Wallet Selector */}
        <div className="px-4 min-h-[48px] flex items-center justify-between gap-4 bg-card">
          <span className="text-[13px] font-medium text-secondary shrink-0">
            {type === 'transfer' ? 'From Wallet' : 'Wallet'}
          </span>
          <select
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            className="text-[14px] font-semibold text-foreground outline-none bg-transparent text-right min-w-0 truncate wall-focus rounded-lg px-1 py-1 cursor-pointer"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.currency})
              </option>
            ))}
          </select>
        </div>

        {/* Target Wallet for Transfers */}
        {type === 'transfer' && (
          <div className="px-4 min-h-[48px] flex items-center justify-between gap-4 bg-card">
            <span className="text-[13px] font-medium text-secondary shrink-0">To Wallet</span>
            <select
              value={targetAccountId}
              onChange={(e) => setTargetAccountId(e.target.value)}
              className="text-[14px] font-semibold outline-none bg-transparent text-primary-text text-right min-w-0 truncate wall-focus rounded-lg px-1 py-1 cursor-pointer"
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

        {/* Date Picker with Clear Chevron Affordance */}
        <label className="px-4 min-h-[48px] flex items-center justify-between gap-4 bg-card cursor-pointer">
          <span className="text-[13px] font-medium text-secondary shrink-0">Date</span>
          <div className="flex items-center gap-1 min-w-0">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="text-[14px] font-semibold text-foreground outline-none bg-transparent text-right min-w-0 wall-focus rounded-lg px-1 cursor-pointer"
            />
            <ChevronRight className="w-4 h-4 text-secondary shrink-0" />
          </div>
        </label>

        {/* Left-Aligned Note Input */}
        <label className="px-4 min-h-[48px] flex items-center gap-3 bg-card">
          <span className="text-[13px] font-medium text-secondary w-14 shrink-0">Note</span>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Carrefour, Karak, monthly bill..."
            className="text-[14px] text-foreground placeholder:text-secondary/65 min-w-0 flex-1 outline-none bg-transparent text-left"
          />
        </label>
      </div>

      {/* Cross-Currency Conversion Card */}
      {type === 'transfer' && isCrossCurrency && (
        <div className="wall-card p-3.5 bg-primary-soft border border-border-strong space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-primary-text">
              {isRateOverridden
                ? 'Custom Transfer Rate'
                : rateMode === 'manual'
                ? 'Configured Rate'
                : 'Live Market Rate'}
            </span>
            {isRateOverridden && (
              <button
                type="button"
                onClick={handleResetToDefaultRate}
                className="min-h-[36px] px-2.5 rounded-lg wall-focus text-[12px] font-semibold text-primary-text flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear ({formatRateInput(defaultCrossRate)})</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="bg-card rounded-xl p-2.5 border border-border">
              <p className="text-[12px] font-medium text-secondary">
                1 {selectedAccount?.currency} → {targetAccount?.currency}
              </p>
              <input
                type="number"
                step="any"
                min="0.000001"
                value={customRateStr}
                onChange={(e) => handleRateInputChange(e.target.value)}
                className="text-[15px] tabular-nums font-bold text-foreground w-full outline-none bg-transparent mt-0.5"
              />
              {parsedRate > 0 && parsedRate < 1 && (
                <p className="text-[12px] text-secondary mt-0.5">
                  1 {targetAccount?.currency} ≈ {(1 / parsedRate).toFixed(2)}{' '}
                  {selectedAccount?.currency}
                </p>
              )}
            </div>

            <div className="bg-card rounded-xl p-2.5 border border-border-strong">
              <p className="text-[12px] font-medium text-primary-text truncate">
                {targetAccount?.name} Receives ({targetAccount?.currency})
              </p>
              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={receivedAmountStr}
                onChange={(e) => handleReceivedInputChange(e.target.value)}
                className="text-[15px] tabular-nums font-bold text-primary-text w-full outline-none bg-transparent mt-0.5"
              />
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <p role="alert" className="text-[12px] font-semibold text-danger text-center px-2">
          {errorMsg}
        </p>
      )}

      {/* Single Primary Submit Action (Sheet header already provides X close) + Readable Disabled Hint */}
      <div className="pt-1 space-y-1.5">
        {disabledHint && !loading && (
          <p className="text-[12px] leading-[16px] text-secondary text-center">
            {disabledHint}
          </p>
        )}
        <button
          type="submit"
          disabled={isSubmitDisabled}
          className="w-full h-12 px-6 rounded-2xl wall-btn-primary wall-focus text-[15px] leading-[21px] font-semibold shadow-sm cursor-pointer"
        >
          {loading ? 'Saving...' : 'Save Transaction'}
        </button>
      </div>
    </form>
  )
}
