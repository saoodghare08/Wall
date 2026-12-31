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
import { RotateCcw, ChevronRight } from 'lucide-react'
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
    transaction.category_id ||
      matchingCategories.find((c) => !c.name.toLowerCase().includes('adjust'))?.id ||
      matchingCategories[0]?.id ||
      categories[0]?.id ||
      ''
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
      const nonAdjust = filtered.find((c) => !c.name.toLowerCase().includes('adjust'))
      setCategoryId(nonAdjust?.id || filtered[0].id)
    }
  }, [type, categories, categoryId])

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
      setErrorMsg('Please select a different destination wallet for transfers.')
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
      <div className="grid grid-cols-3 bg-surface-raised p-1 rounded-2xl border border-border">
        {(['expense', 'income', 'transfer'] as TransactionType[]).map((t) => (
          <button
            key={t}
            type="button"
            disabled={t === 'transfer' && accounts.length < 2}
            onClick={() => setType(t)}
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

      {/* Centered Amount Unit (Capped at 28px) */}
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
            step="0.01"
            required
            value={amount}
            onChange={(e) => handleAmountChange(e.target.value)}
            style={{ width: `${amountCharWidth}ch` }}
            className="text-[28px] leading-[34px] tabular-nums font-bold min-w-[4ch] max-w-[190px] outline-none placeholder:text-secondary/45 text-left bg-transparent text-foreground"
          />
        </div>
      </label>

      {/* Quick Category Chips (Preserving DB category colors) */}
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
                    onClick={() => setCategoryId(c.id)}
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

      <div className="wall-card overflow-hidden divide-y divide-border">
        <div className="px-4 min-h-[48px] flex items-center justify-between gap-4 bg-card">
          <span className="text-[13px] font-medium text-secondary shrink-0">
            {type === 'transfer' ? 'From Wallet' : 'Wallet'}
          </span>
          <select
            value={selectedAccountId}
            onChange={(e) => handleSourceAccountChange(e.target.value)}
            className="text-[14px] font-semibold text-foreground outline-none bg-transparent text-right min-w-0 truncate wall-focus rounded-lg px-1 py-1 cursor-pointer"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.currency})
              </option>
            ))}
          </select>
        </div>

        {type === 'transfer' && (
          <div className="px-4 min-h-[48px] flex items-center justify-between gap-4 bg-card">
            <span className="text-[13px] font-medium text-secondary shrink-0">To Wallet</span>
            <select
              value={targetAccountId}
              onChange={(e) => handleTargetAccountChange(e.target.value)}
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

      {type === 'transfer' && isCrossCurrency && (
        <div className="wall-card p-3.5 bg-primary-soft border border-border-strong space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-primary-text">
              Transfer Exchange Rate
            </span>
            <button
              type="button"
              onClick={handleUseCurrentRate}
              className="min-h-[36px] px-2.5 rounded-lg wall-focus text-[12px] font-semibold text-primary-text flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                Use {rateMode === 'manual' ? 'Configured' : 'Live'} (
                {formatRateInput(defaultCrossRate)})
              </span>
            </button>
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
          {loading ? 'Updating...' : 'Save Changes'}
        </button>
      </div>
    </form>
  )
}
