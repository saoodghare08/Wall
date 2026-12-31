'use client'

import { useState, useMemo, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Search,
  SlidersHorizontal,
  X,
  RotateCcw,
  RotateCw,
  ArrowUpDown,
  Calendar,
  Wallet,
  Tag,
  Check,
  Plus,
  AlertCircle,
} from 'lucide-react'
import {
  format,
  isToday,
  isYesterday,
  parseISO,
  startOfMonth,
  endOfMonth,
  subMonths,
  subDays,
  startOfYear,
  endOfYear,
} from 'date-fns'
import { TransactionItem } from '@/components/transactions/TransactionItem'
import { DraggableBottomSheet } from '@/components/shared/DraggableBottomSheet'
import { useTransactionSheet } from '@/components/transactions/TransactionSheetProvider'
import { cn, formatCurrency } from '@/lib/utils'
import {
  FALLBACK_RATES_PER_AED,
  convertAmount,
  type RatesPerAED,
} from '@/lib/currency-rates'

interface Transaction {
  id: string
  amount: number
  type: string
  date: string
  created_at?: string
  note?: string
  account_id: string
  category_id?: string | null
  transfer_to_account_id?: string | null
  transfer_amount?: number | null
  exchange_rate?: number | null
  category?: { id?: string; name: string; icon?: string; color: string; type?: string }
  account: { id?: string; name: string; currency: string; color?: string }
  to_account?: { id?: string; name: string; currency: string }
}

interface AccountFilterOption {
  id: string
  name: string
  currency: string
  color?: string | null
}

interface CategoryFilterOption {
  id: string
  name: string
  color?: string | null
  type?: string
}

interface TransactionListProps {
  initialTransactions: Transaction[]
  accounts?: AccountFilterOption[]
  categories?: CategoryFilterOption[]
  baseCurrency?: string
  ratesPerAED?: RatesPerAED
  hasError?: boolean
}

type TxTypeFilter = 'all' | 'expense' | 'income' | 'transfer'
type DatePreset =
  | 'all_time'
  | 'today'
  | 'last_7_days'
  | 'this_month'
  | 'last_month'
  | 'this_year'
  | 'custom'
type SortOption = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'

const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: 'all_time', label: 'All Time' },
  { id: 'today', label: 'Today' },
  { id: 'last_7_days', label: 'Last 7 Days' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'this_year', label: 'This Year' },
  { id: 'custom', label: 'Custom Dates' },
]

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'date_desc', label: 'Newest First' },
  { id: 'date_asc', label: 'Oldest First' },
  { id: 'amount_desc', label: 'Highest Amount' },
  { id: 'amount_asc', label: 'Lowest Amount' },
]

export function TransactionList({
  initialTransactions,
  accounts = [],
  categories = [],
  baseCurrency = 'AED',
  ratesPerAED = FALLBACK_RATES_PER_AED,
  hasError = false,
}: TransactionListProps) {
  const router = useRouter()
  const { openAddTransaction } = useTransactionSheet()
  const [isRetrying, startRetry] = useTransition()
  const [today] = useState(() => new Date())
  const [isSheetOpen, setIsSheetOpen] = useState(false)

  // Filter & Sort State
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState<TxTypeFilter>('all')
  const [selectedAccounts, setSelectedAccounts] = useState<string[]>([])
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [datePreset, setDatePreset] = useState<DatePreset>('all_time')
  const [customStart, setCustomStart] = useState(() =>
    format(startOfMonth(new Date()), 'yyyy-MM-dd')
  )
  const [customEnd, setCustomEnd] = useState(() => format(endOfMonth(new Date()), 'yyyy-MM-dd'))
  const [minAmount, setMinAmount] = useState('')
  const [maxAmount, setMaxAmount] = useState('')
  const [sortBy, setSortBy] = useState<SortOption>('date_desc')

  // Compute effective [startDate, endDate] bounds from preset
  const effectiveDateRange = useMemo((): { start: string | null; end: string | null } => {
    if (datePreset === 'all_time') return { start: null, end: null }
    if (datePreset === 'today') {
      const d = format(today, 'yyyy-MM-dd')
      return { start: d, end: d }
    }
    if (datePreset === 'last_7_days') {
      return {
        start: format(subDays(today, 6), 'yyyy-MM-dd'),
        end: format(today, 'yyyy-MM-dd'),
      }
    }
    if (datePreset === 'this_month') {
      return {
        start: format(startOfMonth(today), 'yyyy-MM-dd'),
        end: format(endOfMonth(today), 'yyyy-MM-dd'),
      }
    }
    if (datePreset === 'last_month') {
      const lm = subMonths(today, 1)
      return {
        start: format(startOfMonth(lm), 'yyyy-MM-dd'),
        end: format(endOfMonth(lm), 'yyyy-MM-dd'),
      }
    }
    if (datePreset === 'this_year') {
      return {
        start: format(startOfYear(today), 'yyyy-MM-dd'),
        end: format(endOfYear(today), 'yyyy-MM-dd'),
      }
    }
    // custom
    const s = customStart || null
    const e = customEnd || null
    if (s && e && s > e) return { start: e, end: s }
    return { start: s, end: e }
  }, [datePreset, customStart, customEnd, today])

  const toggleAccount = (id: string) => {
    setSelectedAccounts((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const toggleCategory = (id: string) => {
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const resetAllFilters = () => {
    setSearch('')
    setFilterType('all')
    setSelectedAccounts([])
    setSelectedCategories([])
    setDatePreset('all_time')
    setMinAmount('')
    setMaxAmount('')
    setSortBy('date_desc')
  }

  // Count active non-default filters (excluding text search)
  const activeFilterCount = useMemo(() => {
    let count = 0
    if (filterType !== 'all') count += 1
    if (selectedAccounts.length > 0) count += 1
    if (selectedCategories.length > 0) count += 1
    if (datePreset !== 'all_time') count += 1
    if (minAmount.trim() !== '' || maxAmount.trim() !== '') count += 1
    if (sortBy !== 'date_desc') count += 1
    return count
  }, [filterType, selectedAccounts, selectedCategories, datePreset, minAmount, maxAmount, sortBy])

  const hasAnyFilter = activeFilterCount > 0 || search.trim() !== ''

  // Filter & Sort Transactions
  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase()
    const minVal = minAmount.trim() !== '' ? parseFloat(minAmount) : null
    const maxVal = maxAmount.trim() !== '' ? parseFloat(maxAmount) : null

    const matches = initialTransactions.filter((tx) => {
      // 1. Search text (note, category, source account, destination account, amount)
      if (q) {
        const inNote = tx.note?.toLowerCase().includes(q)
        const inCat = tx.category?.name?.toLowerCase().includes(q)
        const inAcc = tx.account?.name?.toLowerCase().includes(q)
        const inToAcc = tx.to_account?.name?.toLowerCase().includes(q)
        const inAmt = String(tx.amount).includes(q)
        if (!inNote && !inCat && !inAcc && !inToAcc && !inAmt) return false
      }

      // 2. Type
      if (filterType !== 'all' && tx.type !== filterType) return false

      // 3. Accounts (matches source OR transfer destination account)
      if (selectedAccounts.length > 0) {
        const matchesSource = selectedAccounts.includes(tx.account_id)
        const matchesDest =
          Boolean(tx.transfer_to_account_id) &&
          selectedAccounts.includes(tx.transfer_to_account_id!)
        if (!matchesSource && !matchesDest) return false
      }

      // 4. Categories
      if (selectedCategories.length > 0) {
        if (!tx.category_id || !selectedCategories.includes(tx.category_id)) return false
      }

      // 5. Date range
      if (effectiveDateRange.start && tx.date < effectiveDateRange.start) return false
      if (effectiveDateRange.end && tx.date > effectiveDateRange.end) return false

      // 6. Amount range
      const numAmt = Number(tx.amount) || 0
      if (minVal !== null && !isNaN(minVal) && numAmt < minVal) return false
      if (maxVal !== null && !isNaN(maxVal) && numAmt > maxVal) return false

      return true
    })

    // 7. Sort
    return [...matches].sort((a, b) => {
      if (sortBy === 'amount_desc') return Number(b.amount) - Number(a.amount)
      if (sortBy === 'amount_asc') return Number(a.amount) - Number(b.amount)
      if (sortBy === 'date_asc') {
        return a.date.localeCompare(b.date)
      }
      return b.date.localeCompare(a.date)
    })
  }, [
    initialTransactions,
    search,
    filterType,
    selectedAccounts,
    selectedCategories,
    effectiveDateRange,
    minAmount,
    maxAmount,
    sortBy,
  ])

  // Summary totals for the currently filtered result set (normalized to user's baseCurrency)
  const filteredSummary = useMemo(() => {
    let income = 0
    let expense = 0
    for (const tx of filteredTransactions) {
      const inBase = convertAmount(
        tx.amount,
        tx.account?.currency || 'AED',
        baseCurrency,
        ratesPerAED
      )
      if (tx.type === 'income') income += inBase
      else if (tx.type === 'expense') expense += inBase
    }
    return { income, expense }
  }, [filteredTransactions, baseCurrency, ratesPerAED])

  // Group by date when sorted chronologically
  const isDateSorted = sortBy === 'date_desc' || sortBy === 'date_asc'

  const groupedTransactions = useMemo(() => {
    const groups: { [key: string]: Transaction[] } = {}
    for (const tx of filteredTransactions) {
      if (!groups[tx.date]) groups[tx.date] = []
      groups[tx.date].push(tx)
    }
    return groups
  }, [filteredTransactions])

  const sortedDates = useMemo(() => {
    const dates = Object.keys(groupedTransactions)
    return dates.sort((a, b) =>
      sortBy === 'date_asc' ? a.localeCompare(b) : b.localeCompare(a)
    )
  }, [groupedTransactions, sortBy])

  const getDateLabel = (dateStr: string) => {
    try {
      const date = parseISO(dateStr)
      if (isToday(date)) return 'Today'
      if (isYesterday(date)) return 'Yesterday'
      return format(date, 'EEEE, MMMM dd, yyyy')
    } catch {
      return dateStr
    }
  }

  // Visible categories inside sheet (filtered by selected type if expense/income is chosen)
  const visibleCategoryOptions = useMemo(() => {
    if (filterType === 'expense' || filterType === 'income') {
      return categories.filter((c) => !c.type || c.type === filterType)
    }
    return categories
  }, [categories, filterType])

  return (
    <div className="flex flex-col">
      {/* Sticky Search & Quick Filter Header */}
      <div className="sticky top-0 z-20 bg-background/90 backdrop-blur-xl border-b border-border">
        <div className="max-w-4xl mx-auto px-4 lg:px-8 pt-5 pb-3.5">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h1 className="text-[20px] leading-[26px] font-bold text-foreground">Activity</h1>
            {hasAnyFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="h-10 px-3.5 rounded-xl wall-focus text-[12px] font-semibold text-primary-text bg-primary-soft flex items-center gap-1.5 active:scale-95 transition-transform shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {/* Search Input + Advanced Filter Sheet Trigger */}
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0 h-11 bg-surface-raised border border-border-strong rounded-xl px-3.5 flex items-center gap-2 focus-within:bg-card focus-within:ring-2 focus-within:ring-ring transition-all">
              <Search className="w-4 h-4 text-secondary shrink-0" />
              <input
                type="text"
                placeholder="Search transactions"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="bg-transparent outline-none text-[14px] text-foreground placeholder:text-secondary/75 w-full min-w-0 font-medium"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search text"
                  className="w-7 h-7 rounded-full bg-surface-hover text-secondary flex items-center justify-center shrink-0 wall-focus cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsSheetOpen(true)}
              aria-label="Open Filters"
              className={cn(
                'relative h-11 px-3.5 rounded-xl flex items-center justify-center gap-1.5 shrink-0 cursor-pointer font-semibold text-[13px] wall-focus',
                activeFilterCount > 0
                  ? 'wall-btn-primary shadow-xs'
                  : 'wall-btn-surface'
              )}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden sm:inline">Filters</span>
              {activeFilterCount > 0 && (
                <span className="min-w-[20px] h-[20px] px-1 rounded-full bg-white text-primary text-[11px] font-bold flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* Horizontal Quick Type & Period Strip with Right Edge Scroll Fade */}
          <div className="relative mt-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pr-8">
              {(['all', 'expense', 'income', 'transfer'] as TxTypeFilter[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setFilterType(t)
                    if (t === 'transfer') setSelectedCategories([])
                  }}
                  className={cn(
                    'min-h-[36px] px-3.5 rounded-full text-[12px] font-semibold capitalize transition-all shrink-0 cursor-pointer wall-focus',
                    filterType === t
                      ? 'wall-btn-primary shadow-xs'
                      : 'wall-btn-surface text-secondary'
                  )}
                >
                  {t}
                </button>
              ))}

              <span className="w-px h-5 bg-border mx-0.5 shrink-0" />

              <button
                type="button"
                onClick={() =>
                  setDatePreset((prev) => (prev === 'this_month' ? 'all_time' : 'this_month'))
                }
                className={cn(
                  'min-h-[36px] px-3.5 rounded-full text-[12px] font-semibold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer wall-focus',
                  datePreset === 'this_month'
                    ? 'bg-primary-soft text-primary-text border border-primary'
                    : 'wall-btn-surface text-secondary'
                )}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>This Month</span>
              </button>

              {datePreset !== 'all_time' && datePreset !== 'this_month' && (
                <button
                  type="button"
                  onClick={() => setDatePreset('all_time')}
                  className="min-h-[36px] px-3 rounded-full text-[12px] font-semibold bg-primary-soft text-primary-text flex items-center gap-1.5 shrink-0 cursor-pointer wall-focus"
                >
                  <span>
                    {DATE_PRESETS.find((d) => d.id === datePreset)?.label || 'Date'}
                  </span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {selectedAccounts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedAccounts([])}
                  className="min-h-[36px] px-3 rounded-full text-[12px] font-semibold bg-primary-soft text-primary-text flex items-center gap-1.5 shrink-0 cursor-pointer wall-focus"
                >
                  <span>
                    {selectedAccounts.length === 1
                      ? accounts.find((a) => a.id === selectedAccounts[0])?.name || '1 Wallet'
                      : `${selectedAccounts.length} Wallets`}
                  </span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {selectedCategories.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedCategories([])}
                  className="min-h-[36px] px-3 rounded-full text-[12px] font-semibold bg-primary-soft text-primary-text flex items-center gap-1.5 shrink-0 cursor-pointer wall-focus"
                >
                  <span>
                    {selectedCategories.length === 1
                      ? categories.find((c) => c.id === selectedCategories[0])?.name || '1 Category'
                      : `${selectedCategories.length} Categories`}
                  </span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {(minAmount || maxAmount) && (
                <button
                  type="button"
                  onClick={() => {
                    setMinAmount('')
                    setMaxAmount('')
                  }}
                  className="min-h-[36px] px-3 rounded-full text-[12px] font-semibold bg-primary-soft text-primary-text flex items-center gap-1.5 shrink-0 cursor-pointer wall-focus"
                >
                  <span>
                    Amt: {minAmount || '0'}–{maxAmount || '∞'}
                  </span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {sortBy !== 'date_desc' && (
                <button
                  type="button"
                  onClick={() => setSortBy('date_desc')}
                  className="min-h-[36px] px-3 rounded-full text-[12px] font-semibold bg-primary-soft text-primary-text flex items-center gap-1.5 shrink-0 cursor-pointer wall-focus"
                >
                  <span>{SORT_OPTIONS.find((s) => s.id === sortBy)?.label}</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-linear-to-l from-background to-transparent"
            />
          </div>
        </div>
      </div>

      <div className="max-w-4xl w-full mx-auto px-4 lg:px-8 pt-5 pb-6 flex flex-col gap-5">
        {/* Filtered Results Summary Strip */}
        {hasAnyFilter && filteredTransactions.length > 0 && (
          <div className="wall-card px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="font-semibold text-secondary">
              {filteredTransactions.length}{' '}
              {filteredTransactions.length === 1 ? 'result' : 'results'}
            </span>
            <div className="flex items-center gap-3 font-bold tabular-nums">
              {filteredSummary.income > 0 && (
                <span className="text-success whitespace-nowrap">
                  + {formatCurrency(filteredSummary.income, baseCurrency)}
                </span>
              )}
              {filteredSummary.expense > 0 && (
                <span className="text-danger whitespace-nowrap">
                  − {formatCurrency(filteredSummary.expense, baseCurrency)}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Transactions List States: Error / Empty / Grouped */}
        {hasError ? (
          <div
            role="alert"
            className="wall-card rounded-2xl p-6 text-center flex flex-col items-center gap-3"
          >
            <div className="w-12 h-12 rounded-2xl bg-danger-bg text-danger border border-danger-border flex items-center justify-center">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="flex flex-col gap-1 max-w-xs">
              <h2 className="text-[17px] leading-[22px] font-bold text-foreground">
                Couldn’t load transactions
              </h2>
              <p className="text-[12px] leading-[16px] text-secondary">
                Check your connection and try reloading your activity feed.
              </p>
            </div>
            <button
              type="button"
              disabled={isRetrying}
              onClick={() => startRetry(() => router.refresh())}
              className="mt-1 h-11 px-5 rounded-xl wall-btn-surface wall-focus text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCw className={cn('w-4 h-4', isRetrying && 'animate-spin')} />
              <span>{isRetrying ? 'Retrying...' : 'Retry'}</span>
            </button>
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="wall-card rounded-2xl p-8 text-center flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary-soft text-primary-text flex items-center justify-center">
              <Wallet className="w-6 h-6" />
            </div>
            <p className="text-foreground text-[17px] leading-[22px] font-bold">
              {hasAnyFilter ? 'No matching transactions' : 'No transactions yet'}
            </p>
            <p className="text-secondary text-[12px] leading-[16px] max-w-xs">
              {hasAnyFilter
                ? 'Try broadening your search or tap Clear in the top bar to view all activity.'
                : 'Tap the + button below to add your first income, expense, or transfer.'}
            </p>
            {!hasAnyFilter && (
              <button
                type="button"
                onClick={openAddTransaction}
                className="mt-1 h-11 px-5 rounded-xl wall-btn-primary wall-focus text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add First Transaction</span>
              </button>
            )}
          </div>
        ) : isDateSorted ? (
          sortedDates.map((date) => (
            <div key={date} className="flex flex-col gap-1.5">
              <h2 className="text-[12px] leading-[16px] font-semibold text-secondary px-1">
                {getDateLabel(date)}
              </h2>
              <div className="wall-card rounded-2xl overflow-hidden divide-y divide-border">
                {groupedTransactions[date].map((tx, idx) => (
                  <TransactionItem
                    key={tx.id}
                    tx={tx}
                    isLast={idx === groupedTransactions[date].length - 1}
                  />
                ))}
              </div>
            </div>
          ))
        ) : (
          <div className="flex flex-col gap-1.5">
            <h2 className="text-[12px] leading-[16px] font-semibold text-secondary px-1">
              Sorted by {SORT_OPTIONS.find((s) => s.id === sortBy)?.label}
            </h2>
            <div className="wall-card rounded-2xl overflow-hidden divide-y divide-border">
              {filteredTransactions.map((tx, idx) => (
                <TransactionItem
                  key={tx.id}
                  tx={tx}
                  showDate={true}
                  isLast={idx === filteredTransactions.length - 1}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Draggable Advanced Filters & Sort Bottom Sheet */}
      <DraggableBottomSheet
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        title="Filter & Sort"
        subtitle="Narrow down transactions by account, category, date, or amount"
      >
        <div className="space-y-6">
          {/* 1. Sort Order */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <ArrowUpDown className="w-4 h-4 text-secondary" />
              <p className="t-meta font-semibold text-secondary">Sort By</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortBy(opt.id)}
                  className={cn(
                    'min-h-[48px] px-4 rounded-2xl t-meta font-semibold text-left wall-focus cursor-pointer',
                    sortBy === opt.id
                      ? 'wall-btn-primary shadow-xs'
                      : 'wall-btn-surface'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Transaction Type */}
          <div className="space-y-2">
            <p className="t-meta font-semibold text-secondary">Transaction Type</p>
            <div className="grid grid-cols-4 bg-surface-raised p-1 rounded-2xl border border-border">
              {(['all', 'expense', 'income', 'transfer'] as TxTypeFilter[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setFilterType(t)
                    if (t === 'transfer') setSelectedCategories([])
                  }}
                  className={cn(
                    'min-h-[44px] rounded-xl t-meta font-semibold capitalize transition-all wall-focus cursor-pointer',
                    filterType === t
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-secondary hover:text-foreground'
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Date Range */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-secondary" />
              <p className="t-meta font-semibold text-secondary">Date Period</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {DATE_PRESETS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDatePreset(d.id)}
                  className={cn(
                    'min-h-[44px] px-4 rounded-2xl t-meta font-semibold wall-focus cursor-pointer',
                    datePreset === d.id
                      ? 'wall-btn-primary shadow-xs'
                      : 'wall-btn-surface'
                  )}
                >
                  {d.label}
                </button>
              ))}
            </div>

            {datePreset === 'custom' && (
              <div className="wall-card overflow-hidden divide-y divide-border mt-2">
                <div className="px-4 min-h-[48px] flex items-center justify-between gap-4 bg-card">
                  <span className="t-meta font-medium text-secondary">From</span>
                  <input
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="t-meta font-semibold text-foreground outline-none bg-transparent text-right"
                  />
                </div>
                <div className="px-4 min-h-[48px] flex items-center justify-between gap-4 bg-card">
                  <span className="t-meta font-medium text-secondary">To</span>
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="t-meta font-semibold text-foreground outline-none bg-transparent text-right"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 4. Accounts Multi-Select */}
          {accounts.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-secondary" />
                  <p className="t-meta font-semibold text-secondary">Accounts</p>
                </div>
                {selectedAccounts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedAccounts([])}
                    className="t-meta font-semibold text-primary-text cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {accounts.map((acc) => {
                  const isSelected = selectedAccounts.includes(acc.id)
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => toggleAccount(acc.id)}
                      className={cn(
                        'min-h-[44px] px-4 rounded-2xl t-meta font-semibold border flex items-center gap-2 transition-all active:scale-95 wall-focus cursor-pointer',
                        isSelected
                          ? 'bg-primary-soft text-primary-text border-primary'
                          : 'wall-btn-surface'
                      )}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: acc.color || '#3B82F6' }}
                      />
                      <span>{acc.name}</span>
                      {isSelected && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* 5. Categories Multi-Select */}
          {filterType !== 'transfer' && visibleCategoryOptions.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4 text-secondary" />
                  <p className="t-meta font-semibold text-secondary">Categories</p>
                </div>
                {selectedCategories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategories([])}
                    className="t-meta font-semibold text-primary-text cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {visibleCategoryOptions.map((cat) => {
                  const isSelected = selectedCategories.includes(cat.id)
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategory(cat.id)}
                      className={cn(
                        'min-h-[44px] px-4 rounded-2xl t-meta font-semibold border flex items-center gap-2 transition-all active:scale-95 wall-focus cursor-pointer',
                        isSelected
                          ? 'bg-primary-soft text-primary-text border-primary'
                          : 'wall-btn-surface'
                      )}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color || '#94A3B8' }}
                      />
                      <span>{cat.name}</span>
                      {isSelected && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* 6. Amount Range */}
          <div className="space-y-2">
            <p className="t-meta font-semibold text-secondary">Amount Range</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="wall-card p-3 bg-card">
                <p className="t-meta font-medium text-secondary">Min Amount</p>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={minAmount}
                  onChange={(e) => setMinAmount(e.target.value)}
                  placeholder="0.00"
                  className="t-body tabular-nums font-bold text-foreground w-full outline-none bg-transparent mt-1"
                />
              </div>
              <div className="wall-card p-3 bg-card">
                <p className="t-meta font-medium text-secondary">Max Amount</p>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={maxAmount}
                  onChange={(e) => setMaxAmount(e.target.value)}
                  placeholder="Any"
                  className="t-body tabular-nums font-bold text-foreground w-full outline-none bg-transparent mt-1"
                />
              </div>
            </div>
          </div>

          {/* Sheet Footer Actions */}
          <div className="flex gap-3 pt-2">
            {hasAnyFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="flex-1 h-12 rounded-2xl wall-btn-surface wall-focus t-body font-semibold cursor-pointer"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsSheetOpen(false)}
              className="flex-2 w-full h-12 px-6 rounded-2xl wall-btn-primary wall-focus t-body font-semibold shadow-sm cursor-pointer"
            >
              Show {filteredTransactions.length}{' '}
              {filteredTransactions.length === 1 ? 'Result' : 'Results'}
            </button>
          </div>
        </div>
      </DraggableBottomSheet>
    </div>
  )
}
