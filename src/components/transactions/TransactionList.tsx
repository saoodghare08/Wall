'use client'

import { useState, useMemo } from 'react'
import {
  Search,
  SlidersHorizontal,
  X,
  RotateCcw,
  ArrowUpDown,
  Calendar,
  Wallet,
  Tag,
  Check,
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
}: TransactionListProps) {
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
    <div className="flex flex-col min-h-screen">
      {/* Sticky Search & Quick Filter Header */}
      <div className="pt-6 sm:pt-8 px-4 pb-3 bg-white/85 backdrop-blur-md sticky top-0 z-20 border-b border-border/70">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h1 className="text-2xl sm:text-3xl font-bold">Transactions</h1>
          {hasAnyFilter && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-[11px] font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-full flex items-center gap-1 active:scale-95 transition-transform shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Search Input + Advanced Filter Sheet Trigger */}
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0 bg-gray-100 rounded-xl px-3.5 py-2.5 flex items-center gap-2 focus-within:bg-white focus-within:ring-2 focus-within:ring-primary/20 transition-all">
            <Search className="w-4 h-4 text-secondary shrink-0" />
            <input
              type="text"
              placeholder="Search notes, categories, accounts..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-transparent outline-none text-sm w-full min-w-0 font-medium"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="p-0.5 rounded-full bg-gray-200 text-secondary shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsSheetOpen(true)}
            aria-label="Open Filters"
            className={cn(
              'relative h-10 px-3 rounded-xl flex items-center justify-center gap-1.5 active:scale-90 transition-all shrink-0 cursor-pointer font-bold text-xs',
              activeFilterCount > 0
                ? 'bg-primary text-white shadow-md shadow-primary/20'
                : 'bg-gray-100 text-foreground'
            )}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden sm:inline">Filters</span>
            {activeFilterCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-white text-primary text-[10px] font-black flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Horizontal Quick Type & Period Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar mt-3 pb-0.5">
          {(['all', 'expense', 'income', 'transfer'] as TxTypeFilter[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setFilterType(t)
                if (t === 'transfer') setSelectedCategories([])
              }}
              className={cn(
                'px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all shrink-0 cursor-pointer',
                filterType === t
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-gray-100 text-secondary'
              )}
            >
              {t}
            </button>
          ))}

          <span className="w-px h-4 bg-border/70 mx-0.5 shrink-0" />

          {/* Quick Date Chip */}
          <button
            type="button"
            onClick={() =>
              setDatePreset((prev) => (prev === 'this_month' ? 'all_time' : 'this_month'))
            }
            className={cn(
              'px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all shrink-0 flex items-center gap-1 cursor-pointer',
              datePreset === 'this_month'
                ? 'bg-primary/12 text-primary ring-1 ring-primary/30'
                : 'bg-gray-100 text-secondary'
            )}
          >
            <Calendar className="w-3 h-3" />
            <span>This Month</span>
          </button>

          {/* Active extra filter badges */}
          {datePreset !== 'all_time' && datePreset !== 'this_month' && (
            <button
              type="button"
              onClick={() => setDatePreset('all_time')}
              className="px-2.5 py-1.5 rounded-full text-[10px] font-bold bg-primary/12 text-primary flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <span>
                {DATE_PRESETS.find((d) => d.id === datePreset)?.label || 'Date'}
              </span>
              <X className="w-3 h-3" />
            </button>
          )}

          {selectedAccounts.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedAccounts([])}
              className="px-2.5 py-1.5 rounded-full text-[10px] font-bold bg-primary/12 text-primary flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <span>
                {selectedAccounts.length === 1
                  ? accounts.find((a) => a.id === selectedAccounts[0])?.name || '1 Account'
                  : `${selectedAccounts.length} Accounts`}
              </span>
              <X className="w-3 h-3" />
            </button>
          )}

          {selectedCategories.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedCategories([])}
              className="px-2.5 py-1.5 rounded-full text-[10px] font-bold bg-primary/12 text-primary flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <span>
                {selectedCategories.length === 1
                  ? categories.find((c) => c.id === selectedCategories[0])?.name || '1 Category'
                  : `${selectedCategories.length} Categories`}
              </span>
              <X className="w-3 h-3" />
            </button>
          )}

          {(minAmount || maxAmount) && (
            <button
              type="button"
              onClick={() => {
                setMinAmount('')
                setMaxAmount('')
              }}
              className="px-2.5 py-1.5 rounded-full text-[10px] font-bold bg-primary/12 text-primary flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <span>
                Amt: {minAmount || '0'}–{maxAmount || '∞'}
              </span>
              <X className="w-3 h-3" />
            </button>
          )}

          {sortBy !== 'date_desc' && (
            <button
              type="button"
              onClick={() => setSortBy('date_desc')}
              className="px-2.5 py-1.5 rounded-full text-[10px] font-bold bg-primary/12 text-primary flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <span>{SORT_OPTIONS.find((s) => s.id === sortBy)?.label}</span>
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Filtered Results Summary Strip */}
      {hasAnyFilter && filteredTransactions.length > 0 && (
        <div className="px-4 pt-3">
          <div className="ios-card px-3.5 py-2.5 bg-white flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-secondary">
              {filteredTransactions.length}{' '}
              {filteredTransactions.length === 1 ? 'result' : 'results'}
            </span>
            <div className="flex items-center gap-3 font-bold truncate">
              {filteredSummary.income > 0 && (
                <span className="text-success">
                  +{formatCurrency(filteredSummary.income, baseCurrency)}
                </span>
              )}
              {filteredSummary.expense > 0 && (
                <span className="text-danger">
                  -{formatCurrency(filteredSummary.expense, baseCurrency)}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Transactions List */}
      <div className="px-4 mt-5 space-y-6 pb-28">
        {filteredTransactions.length === 0 ? (
          <div className="ios-card p-10 text-center bg-white">
            <p className="text-secondary text-sm font-medium">
              No transactions match your current filters.
            </p>
            {hasAnyFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-3 text-xs font-bold text-primary active:opacity-70 cursor-pointer"
              >
                Clear All Filters
              </button>
            )}
          </div>
        ) : isDateSorted ? (
          sortedDates.map((date) => (
            <div key={date}>
              <h2 className="text-[10px] font-black uppercase tracking-[0.18em] text-secondary/70 mb-2.5 px-1">
                {getDateLabel(date)}
              </h2>
              <div className="ios-card overflow-hidden divide-y divide-border/40">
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
          <div>
            <h2 className="text-[10px] font-black uppercase tracking-[0.18em] text-secondary/70 mb-2.5 px-1">
              Sorted by {SORT_OPTIONS.find((s) => s.id === sortBy)?.label}
            </h2>
            <div className="ios-card overflow-hidden divide-y divide-border/40">
              {filteredTransactions.map((tx, idx) => (
                <TransactionItem
                  key={tx.id}
                  tx={{
                    ...tx,
                    note: tx.note ? `${tx.date} • ${tx.note}` : tx.date,
                  }}
                  isLast={idx === filteredTransactions.length - 1}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Draggable iOS Advanced Filters & Sort Bottom Sheet */}
      <DraggableBottomSheet
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        title="Filter & Sort"
        subtitle="Narrow down transactions by account, category, date, or amount"
      >
        <div className="space-y-5">
          {/* 1. Sort Order */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 ml-1">
              <ArrowUpDown className="w-3.5 h-3.5 text-secondary" />
              <p className="text-[10px] font-bold text-secondary uppercase tracking-widest">
                Sort By
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortBy(opt.id)}
                  className={cn(
                    'px-3 py-2.5 rounded-xl text-xs font-bold border transition-all active:scale-95 text-left',
                    sortBy === opt.id
                      ? 'bg-primary text-white border-primary shadow-xs'
                      : 'bg-white text-foreground border-border/60'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Transaction Type */}
          <div className="space-y-2">
            <p className="text-[10px] font-bold text-secondary uppercase tracking-widest ml-1">
              Transaction Type
            </p>
            <div className="grid grid-cols-4 bg-white p-1 rounded-xl border border-border/50">
              {(['all', 'expense', 'income', 'transfer'] as TxTypeFilter[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setFilterType(t)
                    if (t === 'transfer') setSelectedCategories([])
                  }}
                  className={cn(
                    'py-2 rounded-lg text-[11px] font-bold capitalize transition-all',
                    filterType === t
                      ? 'bg-primary text-white shadow-xs'
                      : 'text-secondary'
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Date Range */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 ml-1">
              <Calendar className="w-3.5 h-3.5 text-secondary" />
              <p className="text-[10px] font-bold text-secondary uppercase tracking-widest">
                Date Period
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {DATE_PRESETS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDatePreset(d.id)}
                  className={cn(
                    'px-3 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95',
                    datePreset === d.id
                      ? 'bg-primary text-white border-primary shadow-xs'
                      : 'bg-white text-foreground border-border/60'
                  )}
                >
                  {d.label}
                </button>
              ))}
            </div>

            {datePreset === 'custom' && (
              <div className="ios-card overflow-hidden mt-2">
                <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-border bg-white">
                  <span className="text-xs font-medium text-secondary">From</span>
                  <input
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="text-xs font-bold outline-none bg-transparent text-right"
                  />
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-3 bg-white">
                  <span className="text-xs font-medium text-secondary">To</span>
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="text-xs font-bold outline-none bg-transparent text-right"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 4. Accounts Multi-Select */}
          {accounts.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between ml-1">
                <div className="flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5 text-secondary" />
                  <p className="text-[10px] font-bold text-secondary uppercase tracking-widest">
                    Accounts
                  </p>
                </div>
                {selectedAccounts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedAccounts([])}
                    className="text-[10px] font-bold text-primary"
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
                        'px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all active:scale-95',
                        isSelected
                          ? 'bg-primary/10 text-primary border-primary'
                          : 'bg-white text-foreground border-border/60'
                      )}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: acc.color || '#3B82F6' }}
                      />
                      <span>{acc.name}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* 5. Categories Multi-Select (Hidden when filtering strictly Transfers) */}
          {filterType !== 'transfer' && visibleCategoryOptions.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between ml-1">
                <div className="flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-secondary" />
                  <p className="text-[10px] font-bold text-secondary uppercase tracking-widest">
                    Categories
                  </p>
                </div>
                {selectedCategories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategories([])}
                    className="text-[10px] font-bold text-primary"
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
                        'px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all active:scale-95',
                        isSelected
                          ? 'bg-primary/10 text-primary border-primary'
                          : 'bg-white text-foreground border-border/60'
                      )}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color || '#94A3B8' }}
                      />
                      <span>{cat.name}</span>
                      {isSelected && <Check className="w-3 h-3 shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* 6. Amount Range */}
          <div className="space-y-2">
            <p className="text-[10px] font-bold text-secondary uppercase tracking-widest ml-1">
              Amount Range
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="ios-card px-3.5 py-2.5 bg-white">
                <p className="text-[9px] font-bold text-secondary uppercase">Min Amount</p>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={minAmount}
                  onChange={(e) => setMinAmount(e.target.value)}
                  placeholder="0.00"
                  className="text-sm font-bold w-full outline-none bg-transparent mt-0.5"
                />
              </div>
              <div className="ios-card px-3.5 py-2.5 bg-white">
                <p className="text-[9px] font-bold text-secondary uppercase">Max Amount</p>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={maxAmount}
                  onChange={(e) => setMaxAmount(e.target.value)}
                  placeholder="Any"
                  className="text-sm font-bold w-full outline-none bg-transparent mt-0.5"
                />
              </div>
            </div>
          </div>

          {/* Sheet Footer Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={resetAllFilters}
              className="flex-1 bg-gray-200/80 text-secondary py-3.5 rounded-2xl font-bold active:scale-95 transition-all"
            >
              Reset All
            </button>
            <button
              type="button"
              onClick={() => setIsSheetOpen(false)}
              className="flex-2 bg-primary text-white py-3.5 px-6 rounded-2xl font-bold shadow-lg shadow-primary/20 active:scale-95 transition-all"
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
