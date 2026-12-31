'use client'

import { useState, useMemo } from 'react'
import {
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react'
import {
  format,
  startOfMonth,
  endOfMonth,
  addMonths,
  subMonths,
  subDays,
  startOfYear,
  endOfYear,
  parseISO,
} from 'date-fns'
import { cn, formatCurrency } from '@/lib/utils'
import {
  FALLBACK_RATES_PER_AED,
  convertAmount,
  getCrossRate,
  type RatesPerAED,
} from '@/lib/currency-rates'
import { DraggableBottomSheet } from '@/components/shared/DraggableBottomSheet'

export interface SummaryTransaction {
  amount: number
  type: string
  date: string
  currency: string
}

interface BalanceCardProps {
  totalBalance: number
  transactions: SummaryTransaction[]
  currency?: string
  ratesPerAED?: RatesPerAED
  accountCount?: number
}

type RangePreset =
  | 'this_month'
  | 'last_month'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_year'
  | 'custom'

export function BalanceCard({
  totalBalance = 0,
  transactions = [],
  currency = 'AED',
  ratesPerAED = FALLBACK_RATES_PER_AED,
  accountCount = 0,
}: BalanceCardProps) {
  const [today] = useState(() => new Date())
  const [monthCursor, setMonthCursor] = useState(() => startOfMonth(new Date()))
  const [preset, setPreset] = useState<RangePreset>('this_month')
  const [isPickerOpen, setIsPickerOpen] = useState(false)

  const defaultStart = format(startOfMonth(today), 'yyyy-MM-dd')
  const defaultEnd = format(endOfMonth(today), 'yyyy-MM-dd')

  const [startDate, setStartDate] = useState(defaultStart)
  const [endDate, setEndDate] = useState(defaultEnd)
  const [draftStart, setDraftStart] = useState(defaultStart)
  const [draftEnd, setDraftEnd] = useState(defaultEnd)

  const isCurrentDefaultMonth = startDate === defaultStart && endDate === defaultEnd

  const applyMonth = (targetMonth: Date) => {
    const start = format(startOfMonth(targetMonth), 'yyyy-MM-dd')
    const end = format(endOfMonth(targetMonth), 'yyyy-MM-dd')
    setMonthCursor(startOfMonth(targetMonth))
    setStartDate(start)
    setEndDate(end)
    setDraftStart(start)
    setDraftEnd(end)
    setPreset(start === defaultStart && end === defaultEnd ? 'this_month' : 'custom')
  }

  const handleStepMonth = (dir: -1 | 1) => {
    const next = dir === -1 ? subMonths(monthCursor, 1) : addMonths(monthCursor, 1)
    applyMonth(next)
  }

  const handleSelectPreset = (nextPreset: RangePreset) => {
    setPreset(nextPreset)
    let s = defaultStart
    let e = defaultEnd

    if (nextPreset === 'this_month') {
      s = defaultStart
      e = defaultEnd
      setMonthCursor(startOfMonth(today))
    } else if (nextPreset === 'last_month') {
      const lm = subMonths(today, 1)
      s = format(startOfMonth(lm), 'yyyy-MM-dd')
      e = format(endOfMonth(lm), 'yyyy-MM-dd')
      setMonthCursor(startOfMonth(lm))
    } else if (nextPreset === 'last_7_days') {
      s = format(subDays(today, 6), 'yyyy-MM-dd')
      e = format(today, 'yyyy-MM-dd')
    } else if (nextPreset === 'last_30_days') {
      s = format(subDays(today, 29), 'yyyy-MM-dd')
      e = format(today, 'yyyy-MM-dd')
    } else if (nextPreset === 'this_year') {
      s = format(startOfYear(today), 'yyyy-MM-dd')
      e = format(endOfYear(today), 'yyyy-MM-dd')
    } else {
      return
    }

    setStartDate(s)
    setEndDate(e)
    setDraftStart(s)
    setDraftEnd(e)
    setIsPickerOpen(false)
  }

  const handleApplyCustomRange = (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!draftStart || !draftEnd) return
    const [s, e] = draftStart <= draftEnd ? [draftStart, draftEnd] : [draftEnd, draftStart]
    setStartDate(s)
    setEndDate(e)
    setPreset(s === defaultStart && e === defaultEnd ? 'this_month' : 'custom')
    setIsPickerOpen(false)
  }

  const { income, expense } = useMemo(() => {
    let inc = 0
    let exp = 0

    for (const tx of transactions) {
      if (!tx.date || tx.date < startDate || tx.date > endDate) continue
      const amountInBase = convertAmount(tx.amount, tx.currency, currency, ratesPerAED)

      if (tx.type === 'income') inc += amountInBase
      else if (tx.type === 'expense') exp += amountInBase
    }

    return { income: inc, expense: exp }
  }, [transactions, startDate, endDate, currency, ratesPerAED])

  const periodLabel = useMemo(() => {
    try {
      const s = parseISO(startDate)
      const e = parseISO(endDate)
      const isFullSingleMonth =
        startDate === format(startOfMonth(s), 'yyyy-MM-dd') &&
        endDate === format(endOfMonth(s), 'yyyy-MM-dd')

      if (isFullSingleMonth) {
        return format(s, 'MMMM yyyy')
      }
      if (s.getFullYear() === e.getFullYear()) {
        return `${format(s, 'MMM d')} – ${format(e, 'MMM d, yyyy')}`
      }
      return `${format(s, 'MMM d, yyyy')} – ${format(e, 'MMM d, yyyy')}`
    } catch {
      return `${startDate} – ${endDate}`
    }
  }, [startDate, endDate])

  const isFullMonthView = useMemo(() => {
    try {
      const s = parseISO(startDate)
      return (
        startDate === format(startOfMonth(s), 'yyyy-MM-dd') &&
        endDate === format(endOfMonth(s), 'yyyy-MM-dd')
      )
    } catch {
      return false
    }
  }, [startDate, endDate])

  const rateSubtitle = useMemo(() => {
    const pairTarget = currency === 'INR' ? 'AED' : 'INR'
    const rate = getCrossRate(currency, pairTarget, ratesPerAED)
    const formattedRate =
      pairTarget === 'INR' ? `₹${rate.toFixed(2)}` : `${pairTarget} ${rate.toFixed(4)}`
    const walletPart =
      accountCount > 0
        ? `${accountCount} ${accountCount === 1 ? 'wallet' : 'wallets'} · `
        : ''
    return `${walletPart}1 ${currency} = ${formattedRate}`
  }, [currency, ratesPerAED, accountCount])

  return (
    <section
      aria-label="Total Balance and Period Summary"
      className="bg-card border border-border-strong rounded-3xl p-5 relative overflow-hidden"
      style={{ boxShadow: 'var(--shadow-hero)' }}
    >
      <div className="relative z-10 flex flex-col gap-4">
        {/* 1. HERO: Total Balance (Max 28px, never truncated) */}
        <div>
          <p className="text-[12px] leading-[16px] font-semibold text-secondary">
            Total Net Balance
          </p>

          <h2 className="text-[28px] leading-[34px] tracking-tight font-bold tabular-nums text-foreground mt-1 whitespace-nowrap">
            {totalBalance < 0 ? '− ' : ''}
            {formatCurrency(Math.abs(totalBalance), currency)}
          </h2>

          <p className="text-[12px] leading-[16px] text-secondary tabular-nums mt-1">
            {rateSubtitle}
          </p>
        </div>

        <div className="h-px w-full bg-border" />

        {/* 2. SECONDARY: Period Control + Non-Truncated Income / Expense Summary */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 w-full">
            {isFullMonthView && (
              <button
                type="button"
                onClick={() => handleStepMonth(-1)}
                aria-label="Previous month"
                className="w-11 h-11 rounded-xl bg-surface-raised hover:bg-surface-hover border border-border-strong text-foreground flex items-center justify-center shrink-0 active:scale-95 transition-all cursor-pointer wall-focus"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setDraftStart(startDate)
                setDraftEnd(endDate)
                setIsPickerOpen(true)
              }}
              className="flex-1 h-11 px-3.5 rounded-xl bg-surface-raised hover:bg-surface-hover border border-border-strong text-foreground inline-flex items-center justify-center gap-2 text-[13px] leading-[18px] font-semibold min-w-0 active:scale-[0.99] transition-all cursor-pointer wall-focus"
            >
              <Calendar className="w-4 h-4 text-primary-text shrink-0" />
              <span className="truncate">{periodLabel}</span>
              <ChevronDown className="w-4 h-4 text-secondary shrink-0" />
            </button>

            {isFullMonthView && (
              <button
                type="button"
                onClick={() => handleStepMonth(1)}
                aria-label="Next month"
                className="w-11 h-11 rounded-xl bg-surface-raised hover:bg-surface-hover border border-border-strong text-foreground flex items-center justify-center shrink-0 active:scale-95 transition-all cursor-pointer wall-focus"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}

            {!isCurrentDefaultMonth && (
              <button
                type="button"
                onClick={() => handleSelectPreset('this_month')}
                aria-label="Clear date range"
                title="Back to This Month"
                className="h-11 px-3 rounded-xl bg-primary-soft text-primary-text text-[12px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer hover:opacity-85 active:scale-95 transition-all wall-focus"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {/* Side-by-Side Income & Expense — Consistent Up/Down Arrows, Never Truncated */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl p-3.5 bg-surface-raised border border-border flex flex-col gap-1.5 min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-6 h-6 rounded-lg bg-success-bg text-success border border-success-border flex items-center justify-center shrink-0"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={2.5} />
                </span>
                <span className="text-[12px] leading-[16px] font-medium text-secondary">
                  Income
                </span>
              </div>
              <p className="text-[15px] sm:text-[17px] leading-[21px] font-bold tabular-nums text-success break-words">
                + {formatCurrency(income, currency)}
              </p>
            </div>

            <div className="rounded-2xl p-3.5 bg-surface-raised border border-border flex flex-col gap-1.5 min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-6 h-6 rounded-lg bg-danger-bg text-danger border border-danger-border flex items-center justify-center shrink-0"
                >
                  <ArrowDownRight className="w-3.5 h-3.5" strokeWidth={2.5} />
                </span>
                <span className="text-[12px] leading-[16px] font-medium text-secondary">
                  Expense
                </span>
              </div>
              <p className="text-[15px] sm:text-[17px] leading-[21px] font-bold tabular-nums text-danger break-words">
                − {formatCurrency(expense, currency)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <DraggableBottomSheet
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        title="Summary Date Range"
        subtitle="Filter dashboard Income & Expense by month or custom dates"
      >
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <p className="text-[12px] leading-[16px] font-semibold text-secondary">Quick Periods</p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'this_month', label: 'This Month' },
                { id: 'last_month', label: 'Last Month' },
                { id: 'last_7_days', label: 'Last 7 Days' },
                { id: 'last_30_days', label: 'Last 30 Days' },
                { id: 'this_year', label: 'This Year' },
              ].map((item) => {
                const isSelected = preset === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectPreset(item.id as RangePreset)}
                    className={cn(
                      'h-11 px-3.5 rounded-xl text-[13px] leading-[18px] font-semibold text-left cursor-pointer transition-all wall-focus',
                      isSelected
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'bg-surface-raised hover:bg-surface-hover text-foreground border border-border-strong'
                    )}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>
          </div>

          <form onSubmit={handleApplyCustomRange} className="flex flex-col gap-4">
            <p className="text-[12px] leading-[16px] font-semibold text-secondary">Custom Date Range</p>
            <div className="bg-card border border-border rounded-2xl overflow-hidden divide-y divide-border">
              <label className="px-4 h-12 flex items-center justify-between gap-4 bg-card">
                <span className="text-[13px] font-medium text-secondary shrink-0">From</span>
                <input
                  type="date"
                  required
                  value={draftStart}
                  onChange={(e) => {
                    setDraftStart(e.target.value)
                    setPreset('custom')
                  }}
                  className="text-[14px] font-semibold text-foreground outline-none bg-transparent text-right min-w-0 rounded-lg px-2 py-1"
                />
              </label>
              <label className="px-4 h-12 flex items-center justify-between gap-4 bg-card">
                <span className="text-[13px] font-medium text-secondary shrink-0">To</span>
                <input
                  type="date"
                  required
                  value={draftEnd}
                  onChange={(e) => {
                    setDraftEnd(e.target.value)
                    setPreset('custom')
                  }}
                  className="text-[14px] font-semibold text-foreground outline-none bg-transparent text-right min-w-0 rounded-lg px-2 py-1"
                />
              </label>
            </div>

            <button
              type="submit"
              className="w-full h-12 rounded-2xl wall-btn-primary wall-focus text-[15px] leading-[21px] font-semibold shadow-sm cursor-pointer"
            >
              Apply Date Range
            </button>
          </form>
        </div>
      </DraggableBottomSheet>
    </section>
  )
}
