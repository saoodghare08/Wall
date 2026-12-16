'use client'

import { useState, useMemo } from 'react'
import {
  ArrowUpCircle,
  ArrowDownCircle,
  Calendar,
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
}

type RangePreset = 'this_month' | 'last_month' | 'last_7_days' | 'last_30_days' | 'this_year' | 'custom'

export function BalanceCard({
  totalBalance = 0,
  transactions = [],
  currency = 'AED',
  ratesPerAED = FALLBACK_RATES_PER_AED,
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
    setPreset(
      start === defaultStart && end === defaultEnd ? 'this_month' : 'custom'
    )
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

  // Strictly filter transactions within [startDate, endDate] inclusive using live/manual rates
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

  // Human-readable active period label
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

  return (
    <div className="px-4 space-y-3">
      {/* Main Live Wallet Balance */}
      <div className="ios-card p-5 bg-primary shadow-md shadow-primary/20">
        <p className="text-black/80 text-[10px] font-bold uppercase tracking-widest mb-1">
          Total Balance
        </p>
        <h2 className="text-3xl font-bold tracking-tight text-black">
          {formatCurrency(totalBalance, currency)}
        </h2>
      </div>

      {/* Period / Date Range Control Bar (Defaults to Current Month) */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center bg-white rounded-full border border-border/60 shadow-2xs p-0.5 min-w-0">
          {isFullMonthView && (
            <button
              type="button"
              onClick={() => handleStepMonth(-1)}
              aria-label="Previous month"
              className="w-7 h-7 rounded-full flex items-center justify-center text-secondary active:bg-gray-100 transition-colors shrink-0 cursor-pointer"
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
            className="px-2.5 py-1 flex items-center gap-1.5 text-xs font-bold text-foreground active:opacity-70 transition-opacity min-w-0 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="truncate">{periodLabel}</span>
          </button>

          {isFullMonthView && (
            <button
              type="button"
              onClick={() => handleStepMonth(1)}
              aria-label="Next month"
              className="w-7 h-7 rounded-full flex items-center justify-center text-secondary active:bg-gray-100 transition-colors shrink-0 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {!isCurrentDefaultMonth ? (
          <button
            type="button"
            onClick={() => handleSelectPreset('this_month')}
            className="text-[11px] font-bold text-primary flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/10 active:scale-95 transition-transform shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>This Month</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraftStart(startDate)
              setDraftEnd(endDate)
              setIsPickerOpen(true)
            }}
            className="text-[11px] font-bold text-primary px-2 py-1 active:opacity-70 shrink-0 cursor-pointer"
          >
            Date Range
          </button>
        )}
      </div>

      {/* Period Summary Pills (Strictly Filtered to Selected Month / Date Range) */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        <div className="ios-card p-2.5 sm:p-3 flex items-center space-x-2 min-w-0">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-success/10 flex items-center justify-center shrink-0">
            <ArrowUpCircle className="w-4 h-4 sm:w-5 sm:h-5 text-success" />
          </div>
          <div className="min-w-0">
            <p className="text-[9px] uppercase font-bold text-secondary tracking-wider leading-none mb-1">
              Income
            </p>
            <p className="text-xs sm:text-sm font-bold text-success leading-none truncate">
              {formatCurrency(income, currency)}
            </p>
          </div>
        </div>

        <div className="ios-card p-2.5 sm:p-3 flex items-center space-x-2 min-w-0">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-danger/10 flex items-center justify-center shrink-0">
            <ArrowDownCircle className="w-4 h-4 sm:w-5 sm:h-5 text-danger" />
          </div>
          <div className="min-w-0">
            <p className="text-[9px] uppercase font-bold text-secondary tracking-wider leading-none mb-1">
              Expense
            </p>
            <p className="text-xs sm:text-sm font-bold text-danger leading-none truncate">
              {formatCurrency(expense, currency)}
            </p>
          </div>
        </div>
      </div>

      {/* Draggable iOS Date Range Bottom Sheet */}
      <DraggableBottomSheet
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        title="Summary Date Range"
        subtitle="Filter dashboard Income & Expense by month or custom dates"
      >
        <div className="space-y-5">
          {/* Quick Presets */}
          <div className="space-y-2">
            <p className="text-[10px] font-bold text-secondary uppercase tracking-widest ml-1">
              Quick Periods
            </p>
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
                      'px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-all active:scale-95 text-left',
                      isSelected
                        ? 'bg-primary text-white border-primary shadow-sm shadow-primary/20'
                        : 'bg-white text-foreground border-border/60'
                    )}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Custom Start & End Date Form */}
          <form onSubmit={handleApplyCustomRange} className="space-y-4">
            <p className="text-[10px] font-bold text-secondary uppercase tracking-widest ml-1">
              Custom Date Range
            </p>
            <div className="ios-card overflow-hidden">
              <div className="px-4 py-3.5 flex items-center justify-between gap-3 border-b border-border bg-white">
                <span className="text-sm font-medium text-secondary shrink-0">From</span>
                <input
                  type="date"
                  required
                  value={draftStart}
                  onChange={(e) => {
                    setDraftStart(e.target.value)
                    setPreset('custom')
                  }}
                  className="text-sm font-bold outline-none bg-transparent text-right min-w-0"
                />
              </div>
              <div className="px-4 py-3.5 flex items-center justify-between gap-3 bg-white">
                <span className="text-sm font-medium text-secondary shrink-0">To</span>
                <input
                  type="date"
                  required
                  value={draftEnd}
                  onChange={(e) => {
                    setDraftEnd(e.target.value)
                    setPreset('custom')
                  }}
                  className="text-sm font-bold outline-none bg-transparent text-right min-w-0"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-primary text-white py-3.5 rounded-2xl font-bold shadow-lg shadow-primary/20 active:scale-95 transition-all"
            >
              Apply Date Range
            </button>
          </form>
        </div>
      </DraggableBottomSheet>
    </div>
  )
}
