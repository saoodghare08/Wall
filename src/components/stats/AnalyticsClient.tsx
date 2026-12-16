'use client'

import { useState, useMemo } from 'react'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import {
  format,
  parseISO,
  startOfMonth,
  endOfMonth,
  subMonths,
  addMonths,
  subDays,
  startOfYear,
  endOfYear,
  differenceInCalendarDays,
  eachDayOfInterval,
  getDay,
} from 'date-fns'
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownLeft,
  Award,
  Flame,
  Activity,
  RotateCcw,
  Wallet,
  Tag,
  Check,
  Download,
  Sparkles,
} from 'lucide-react'
import { cn, formatCurrency } from '@/lib/utils'
import {
  FALLBACK_RATES_PER_AED,
  convertAmount,
  type RatesPerAED,
} from '@/lib/currency-rates'
import { DraggableBottomSheet } from '@/components/shared/DraggableBottomSheet'
import { AccountIconBadge } from '@/components/accounts/accountIcons'
import { useTransactionSheet } from '@/components/transactions/TransactionSheetProvider'

interface AnalyticsTransaction {
  id: string
  amount: number
  type: 'income' | 'expense' | 'transfer'
  date: string
  note?: string | null
  account_id: string
  category_id?: string | null
  transfer_to_account_id?: string | null
  transfer_amount?: number | null
  exchange_rate?: number | null
  category?:
    | { id: string; name: string; icon?: string | null; color?: string | null; type?: string }
    | { id: string; name: string; icon?: string | null; color?: string | null; type?: string }[]
    | null
  account?:
    | {
        id: string
        name: string
        currency: string
        color?: string | null
        icon?: string | null
        type?: string
      }
    | {
        id: string
        name: string
        currency: string
        color?: string | null
        icon?: string | null
        type?: string
      }[]
    | null
  to_account?:
    | { id: string; name: string; currency: string }
    | { id: string; name: string; currency: string }[]
    | null
}

interface AnalyticsAccount {
  id: string
  name: string
  type: string
  balance: number
  currency: string
  color: string
  icon?: string | null
  is_default: boolean
}

interface AnalyticsCategory {
  id: string
  name: string
  icon?: string | null
  color?: string | null
  type: 'expense' | 'income'
}

interface AnalyticsClientProps {
  transactions: AnalyticsTransaction[]
  accounts: AnalyticsAccount[]
  categories: AnalyticsCategory[]
  baseCurrency?: string
  ratesPerAED?: RatesPerAED
}

type PeriodPreset =
  | 'this_month'
  | 'last_month'
  | 'last_3_months'
  | 'last_6_months'
  | 'this_year'
  | 'all_time'
  | 'custom'

const FALLBACK_COLORS = [
  '#007AFF',
  '#FF3B30',
  '#34C759',
  '#FF9500',
  '#AF52DE',
  '#5856D6',
  '#FF2D55',
  '#5AC8FA',
]

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

export function AnalyticsClient({
  transactions,
  accounts,
  categories,
  baseCurrency = 'AED',
  ratesPerAED = FALLBACK_RATES_PER_AED,
}: AnalyticsClientProps) {
  const toBaseCurrency = (amount: number, fromCurrency: string, targetBase: string) =>
    convertAmount(amount, fromCurrency, targetBase, ratesPerAED)
  const { openEditTransaction } = useTransactionSheet()
  const [today] = useState(() => new Date())
  const [monthCursor, setMonthCursor] = useState(() => startOfMonth(new Date()))
  const [preset, setPreset] = useState<PeriodPreset>('this_month')
  const [isFilterOpen, setIsFilterOpen] = useState(false)

  const defaultStart = format(startOfMonth(today), 'yyyy-MM-dd')
  const defaultEnd = format(endOfMonth(today), 'yyyy-MM-dd')

  const [startDate, setStartDate] = useState<string | null>(defaultStart)
  const [endDate, setEndDate] = useState<string | null>(defaultEnd)
  const [draftStart, setDraftStart] = useState(defaultStart)
  const [draftEnd, setDraftEnd] = useState(defaultEnd)

  const [selectedAccounts, setSelectedAccounts] = useState<string[]>([])
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])

  // Interactive chart toggles
  const [trendMode, setTrendMode] = useState<'daily' | 'monthly'>('daily')
  const [categoryTab, setCategoryTab] = useState<'expense' | 'income'>('expense')
  const [recordsTab, setRecordsTab] = useState<'expenses' | 'incomes'>('expenses')

  const isDefaultState =
    preset === 'this_month' &&
    startDate === defaultStart &&
    endDate === defaultEnd &&
    selectedAccounts.length === 0 &&
    selectedCategories.length === 0

  const activeFilterCount =
    (selectedAccounts.length > 0 ? 1 : 0) +
    (selectedCategories.length > 0 ? 1 : 0) +
    (preset !== 'this_month' || startDate !== defaultStart || endDate !== defaultEnd ? 1 : 0)

  const isSingleFullMonth = useMemo(() => {
    if (!startDate || !endDate) return false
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

  const periodLabel = useMemo(() => {
    if (!startDate || !endDate) return 'All Time'
    try {
      const s = parseISO(startDate)
      const e = parseISO(endDate)
      if (isSingleFullMonth) return format(s, 'MMMM yyyy')
      if (s.getFullYear() === e.getFullYear()) {
        return `${format(s, 'MMM d')} – ${format(e, 'MMM d, yyyy')}`
      }
      return `${format(s, 'MMM d, yy')} – ${format(e, 'MMM d, yy')}`
    } catch {
      return `${startDate} – ${endDate}`
    }
  }, [startDate, endDate, isSingleFullMonth])

  const handleStepMonth = (dir: -1 | 1) => {
    const next = dir === -1 ? subMonths(monthCursor, 1) : addMonths(monthCursor, 1)
    const s = format(startOfMonth(next), 'yyyy-MM-dd')
    const e = format(endOfMonth(next), 'yyyy-MM-dd')
    setMonthCursor(startOfMonth(next))
    setStartDate(s)
    setEndDate(e)
    setDraftStart(s)
    setDraftEnd(e)
    setPreset(s === defaultStart && e === defaultEnd ? 'this_month' : 'custom')
  }

  const applyPreset = (next: PeriodPreset) => {
    setPreset(next)
    if (next === 'all_time') {
      setStartDate(null)
      setEndDate(null)
      setTrendMode('monthly')
      return
    }

    let s = defaultStart
    let e = defaultEnd
    if (next === 'this_month') {
      s = defaultStart
      e = defaultEnd
      setMonthCursor(startOfMonth(today))
      setTrendMode('daily')
    } else if (next === 'last_month') {
      const lm = subMonths(today, 1)
      s = format(startOfMonth(lm), 'yyyy-MM-dd')
      e = format(endOfMonth(lm), 'yyyy-MM-dd')
      setMonthCursor(startOfMonth(lm))
      setTrendMode('daily')
    } else if (next === 'last_3_months') {
      s = format(startOfMonth(subMonths(today, 2)), 'yyyy-MM-dd')
      e = defaultEnd
      setTrendMode('monthly')
    } else if (next === 'last_6_months') {
      s = format(startOfMonth(subMonths(today, 5)), 'yyyy-MM-dd')
      e = defaultEnd
      setTrendMode('monthly')
    } else if (next === 'this_year') {
      s = format(startOfYear(today), 'yyyy-MM-dd')
      e = format(endOfYear(today), 'yyyy-MM-dd')
      setTrendMode('monthly')
    } else {
      return
    }

    setStartDate(s)
    setEndDate(e)
    setDraftStart(s)
    setDraftEnd(e)
  }

  const resetAll = () => {
    setSelectedAccounts([])
    setSelectedCategories([])
    applyPreset('this_month')
  }

  const toggleAccount = (id: string) => {
    setSelectedAccounts((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    )
  }

  const toggleCategory = (id: string) => {
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    )
  }

  // Scope transactions by account & category (before date filtering, so 6-month trend & prior-period comparison also respect account/category filters!)
  const scopedTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (selectedAccounts.length > 0) {
        const inSrc = selectedAccounts.includes(tx.account_id)
        const inDst =
          Boolean(tx.transfer_to_account_id) &&
          selectedAccounts.includes(tx.transfer_to_account_id!)
        if (!inSrc && !inDst) return false
      }
      if (selectedCategories.length > 0) {
        if (!tx.category_id || !selectedCategories.includes(tx.category_id)) return false
      }
      return true
    })
  }, [transactions, selectedAccounts, selectedCategories])

  // Active period transactions
  const periodTransactions = useMemo(() => {
    return scopedTransactions.filter((tx) => {
      if (startDate && tx.date < startDate) return false
      if (endDate && tx.date > endDate) return false
      return true
    })
  }, [scopedTransactions, startDate, endDate])

  // Previous equivalent period transactions (for % delta badges)
  const previousPeriodStats = useMemo(() => {
    if (!startDate || !endDate) return null
    try {
      const s = parseISO(startDate)
      const e = parseISO(endDate)
      let prevStartStr: string
      let prevEndStr: string

      if (isSingleFullMonth) {
        const prevMonth = subMonths(s, 1)
        prevStartStr = format(startOfMonth(prevMonth), 'yyyy-MM-dd')
        prevEndStr = format(endOfMonth(prevMonth), 'yyyy-MM-dd')
      } else {
        const spanDays = Math.max(1, differenceInCalendarDays(e, s) + 1)
        prevStartStr = format(subDays(s, spanDays), 'yyyy-MM-dd')
        prevEndStr = format(subDays(s, 1), 'yyyy-MM-dd')
      }

      let inc = 0
      let exp = 0
      for (const tx of scopedTransactions) {
        if (tx.date < prevStartStr || tx.date > prevEndStr) continue
        const acc = unwrap(tx.account)
        const val = toBaseCurrency(tx.amount, acc?.currency || 'AED', baseCurrency)
        if (tx.type === 'income') inc += val
        else if (tx.type === 'expense') exp += val
      }
      return { income: inc, expense: exp }
    } catch {
      return null
    }
  }, [scopedTransactions, startDate, endDate, isSingleFullMonth, baseCurrency])

  // Core KPIs, Daily Trend, Category Breakdown, Weekday Pattern, Account Breakdown, and Records
  const analytics = useMemo(() => {
    let totalIncome = 0
    let totalExpense = 0
    let totalTransferred = 0
    let incomeCount = 0
    let expenseCount = 0
    let transferCount = 0

    const expenseCatMap = new Map<
      string,
      { id: string; name: string; color: string; value: number; count: number }
    >()
    const incomeCatMap = new Map<
      string,
      { id: string; name: string; color: string; value: number; count: number }
    >()
    const dailyMap = new Map<string, { income: number; expense: number }>()
    const weekdayTotals = [0, 0, 0, 0, 0, 0, 0]
    const accountActivityMap = new Map<
      string,
      { income: number; expense: number; transferIn: number; transferOut: number; txCount: number }
    >()

    let biggestExpense: { tx: AnalyticsTransaction; baseAmount: number } | null = null
    let biggestIncome: { tx: AnalyticsTransaction; baseAmount: number } | null = null

    const expenseRecords: { tx: AnalyticsTransaction; baseAmount: number }[] = []
    const incomeRecords: { tx: AnalyticsTransaction; baseAmount: number }[] = []

    for (const tx of periodTransactions) {
      const acc = unwrap(tx.account)
      const cat = unwrap(tx.category)
      const val = toBaseCurrency(tx.amount, acc?.currency || 'AED', baseCurrency)

      // Account activity tracking
      const accStat = accountActivityMap.get(tx.account_id) || {
        income: 0,
        expense: 0,
        transferIn: 0,
        transferOut: 0,
        txCount: 0,
      }
      accStat.txCount += 1

      if (tx.type === 'income') {
        totalIncome += val
        incomeCount += 1
        accStat.income += val
        incomeRecords.push({ tx, baseAmount: val })
        if (!biggestIncome || val > biggestIncome.baseAmount) {
          biggestIncome = { tx, baseAmount: val }
        }

        const catKey = cat?.name || 'Uncategorized'
        const prevCat = incomeCatMap.get(catKey) || {
          id: cat?.id || catKey,
          name: catKey,
          color: cat?.color || '#34C759',
          value: 0,
          count: 0,
        }
        prevCat.value += val
        prevCat.count += 1
        incomeCatMap.set(catKey, prevCat)
      } else if (tx.type === 'expense') {
        totalExpense += val
        expenseCount += 1
        accStat.expense += val
        expenseRecords.push({ tx, baseAmount: val })
        if (!biggestExpense || val > biggestExpense.baseAmount) {
          biggestExpense = { tx, baseAmount: val }
        }

        const catKey = cat?.name || 'Uncategorized'
        const prevCat = expenseCatMap.get(catKey) || {
          id: cat?.id || catKey,
          name: catKey,
          color: cat?.color || '#94A3B8',
          value: 0,
          count: 0,
        }
        prevCat.value += val
        prevCat.count += 1
        expenseCatMap.set(catKey, prevCat)

        // Weekday pattern
        try {
          const wd = getDay(parseISO(tx.date))
          weekdayTotals[wd] += val
        } catch {
          // ignore invalid date
        }
      } else if (tx.type === 'transfer') {
        totalTransferred += val
        transferCount += 1
        accStat.transferOut += val

        if (tx.transfer_to_account_id) {
          const toAcc = unwrap(tx.to_account)
          const destVal = toBaseCurrency(
            tx.transfer_amount ?? tx.amount,
            toAcc?.currency || acc?.currency || 'AED',
            baseCurrency
          )
          const dstStat = accountActivityMap.get(tx.transfer_to_account_id) || {
            income: 0,
            expense: 0,
            transferIn: 0,
            transferOut: 0,
            txCount: 0,
          }
          dstStat.transferIn += destVal
          dstStat.txCount += 1
          accountActivityMap.set(tx.transfer_to_account_id, dstStat)
        }
      }

      accountActivityMap.set(tx.account_id, accStat)

      // Daily totals
      const dayEntry = dailyMap.get(tx.date) || { income: 0, expense: 0 }
      if (tx.type === 'income') dayEntry.income += val
      if (tx.type === 'expense') dayEntry.expense += val
      dailyMap.set(tx.date, dayEntry)
    }

    const netCashFlow = totalIncome - totalExpense
    const savingsRate =
      totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : null

    // Elapsed days in period (if period ends in future, cap elapsed days at today for accurate daily burn rate!)
    const todayStr = format(today, 'yyyy-MM-dd')
    let activeDaysCount = 1
    let totalDaysInMonth = 30
    if (startDate && endDate) {
      try {
        const s = parseISO(startDate)
        const e = parseISO(endDate)
        const cappedEnd = endDate > todayStr && startDate <= todayStr ? today : e
        activeDaysCount = Math.max(1, differenceInCalendarDays(cappedEnd, s) + 1)
        totalDaysInMonth = Math.max(1, differenceInCalendarDays(e, s) + 1)
      } catch {
        activeDaysCount = 30
      }
    } else if (periodTransactions.length > 0) {
      const dates = periodTransactions.map((t) => t.date).sort()
      try {
        activeDaysCount = Math.max(
          1,
          differenceInCalendarDays(parseISO(dates[dates.length - 1]), parseISO(dates[0])) + 1
        )
      } catch {
        activeDaysCount = 30
      }
    }

    const avgDailySpend = totalExpense / activeDaysCount
    const projectedSpend =
      startDate === defaultStart && endDate === defaultEnd
        ? avgDailySpend * totalDaysInMonth
        : null
    const avgExpenseTicket = expenseCount > 0 ? totalExpense / expenseCount : 0

    // Highest Spending Day
    let highestSpendDay: { date: string; amount: number } | null = null
    for (const [dateKey, v] of dailyMap.entries()) {
      if (v.expense > 0 && (!highestSpendDay || v.expense > highestSpendDay.amount)) {
        highestSpendDay = { date: dateKey, amount: v.expense }
      }
    }

    // Daily Trend Chart Series (cap interval at 90 days so chart stays crisp)
    let dailySeries: { label: string; fullDate: string; expense: number; income: number }[] = []
    if (startDate && endDate) {
      try {
        const s = parseISO(startDate)
        const e = parseISO(endDate > todayStr && startDate <= todayStr ? todayStr : endDate)
        const span = differenceInCalendarDays(e, s)
        if (span >= 0 && span <= 92) {
          dailySeries = eachDayOfInterval({ start: s, end: e }).map((d) => {
            const key = format(d, 'yyyy-MM-dd')
            const entry = dailyMap.get(key)
            return {
              label: span <= 31 ? format(d, 'd') : format(d, 'MMM d'),
              fullDate: format(d, 'MMM d, yyyy'),
              expense: Math.round((entry?.expense || 0) * 100) / 100,
              income: Math.round((entry?.income || 0) * 100) / 100,
            }
          })
        }
      } catch {
        dailySeries = []
      }
    }

    const expenseCategories = Array.from(expenseCatMap.values()).sort((a, b) => b.value - a.value)
    const incomeCategories = Array.from(incomeCatMap.values()).sort((a, b) => b.value - a.value)

    // Most frequent expense category
    const mostFrequentCategory = [...expenseCategories].sort((a, b) => b.count - a.count)[0] || null

    // Weekday Series (Mon -> Sun order)
    const weekdayOrder = [1, 2, 3, 4, 5, 6, 0]
    const weekdaySeries = weekdayOrder.map((idx) => ({
      day: WEEKDAY_LABELS[idx],
      expense: Math.round(weekdayTotals[idx] * 100) / 100,
    }))
    const peakWeekday = [...weekdaySeries].sort((a, b) => b.expense - a.expense)[0]

    // Top 5 Records
    const topExpenses = expenseRecords.sort((a, b) => b.baseAmount - a.baseAmount).slice(0, 5)
    const topIncomes = incomeRecords.sort((a, b) => b.baseAmount - a.baseAmount).slice(0, 5)

    // Account Breakdown rows
    const visibleAccounts =
      selectedAccounts.length > 0
        ? accounts.filter((a) => selectedAccounts.includes(a.id))
        : accounts

    const accountBreakdown = visibleAccounts.map((acc) => {
      const act = accountActivityMap.get(acc.id) || {
        income: 0,
        expense: 0,
        transferIn: 0,
        transferOut: 0,
        txCount: 0,
      }
      return {
        account: acc,
        ...act,
        outflow: act.expense + act.transferOut,
        inflow: act.income + act.transferIn,
      }
    })

    return {
      totalIncome,
      totalExpense,
      totalTransferred,
      netCashFlow,
      savingsRate,
      incomeCount,
      expenseCount,
      transferCount,
      avgDailySpend,
      projectedSpend,
      avgExpenseTicket,
      biggestExpense,
      biggestIncome,
      highestSpendDay,
      mostFrequentCategory,
      dailySeries,
      expenseCategories,
      incomeCategories,
      weekdaySeries,
      peakWeekday,
      topExpenses,
      topIncomes,
      accountBreakdown,
    }
  }, [
    periodTransactions,
    accounts,
    selectedAccounts,
    baseCurrency,
    startDate,
    endDate,
    defaultStart,
    defaultEnd,
    today,
  ])

  // 6-Month Rolling Cashflow Series (anchored to monthCursor so flipping months shifts the 6-month window too!)
  const monthlyTrendSeries = useMemo(() => {
    const anchor = startDate ? startOfMonth(parseISO(startDate)) : startOfMonth(today)
    const buckets: {
      key: string
      name: string
      income: number
      expense: number
      net: number
    }[] = []
    const bucketIndex = new Map<string, number>()

    for (let i = 5; i >= 0; i--) {
      const d = startOfMonth(subMonths(anchor, i))
      const key = format(d, 'yyyy-MM')
      bucketIndex.set(key, buckets.length)
      buckets.push({
        key,
        name: format(d, 'MMM'),
        income: 0,
        expense: 0,
        net: 0,
      })
    }

    for (const tx of scopedTransactions) {
      const key = tx.date.substring(0, 7)
      const idx = bucketIndex.get(key)
      if (idx === undefined) continue
      const acc = unwrap(tx.account)
      const val = toBaseCurrency(tx.amount, acc?.currency || 'AED', baseCurrency)
      if (tx.type === 'income') buckets[idx].income += val
      else if (tx.type === 'expense') buckets[idx].expense += val
    }

    return buckets.map((b) => ({
      ...b,
      income: Math.round(b.income * 100) / 100,
      expense: Math.round(b.expense * 100) / 100,
      net: Math.round((b.income - b.expense) * 100) / 100,
    }))
  }, [scopedTransactions, startDate, today, baseCurrency])

  // Percentage changes vs previous period
  const expenseDeltaPct =
    previousPeriodStats && previousPeriodStats.expense > 0
      ? ((analytics.totalExpense - previousPeriodStats.expense) / previousPeriodStats.expense) *
        100
      : null

  const incomeDeltaPct =
    previousPeriodStats && previousPeriodStats.income > 0
      ? ((analytics.totalIncome - previousPeriodStats.income) / previousPeriodStats.income) * 100
      : null

  const activeCategories =
    categoryTab === 'expense' ? analytics.expenseCategories : analytics.incomeCategories
  const activeCategoryTotal =
    categoryTab === 'expense' ? analytics.totalExpense : analytics.totalIncome

  const effectiveTrendMode =
    trendMode === 'daily' && analytics.dailySeries.length > 0 ? 'daily' : 'monthly'

  // Export Analytics Summary CSV
  const handleExportReport = () => {
    const lines: string[] = [
      `Wall Analytics Report (${periodLabel})`,
      `Base Currency,${baseCurrency}`,
      `Total Income,${analytics.totalIncome.toFixed(2)}`,
      `Total Expense,${analytics.totalExpense.toFixed(2)}`,
      `Net Cash Flow,${analytics.netCashFlow.toFixed(2)}`,
      `Avg Daily Spend,${analytics.avgDailySpend.toFixed(2)}`,
      '',
      'Category,Type,Transactions,Total Amount,Share %',
      ...analytics.expenseCategories.map((c) =>
        [
          `"${c.name}"`,
          'expense',
          c.count,
          c.value.toFixed(2),
          analytics.totalExpense > 0
            ? ((c.value / analytics.totalExpense) * 100).toFixed(1) + '%'
            : '0%',
        ].join(',')
      ),
      ...analytics.incomeCategories.map((c) =>
        [
          `"${c.name}"`,
          'income',
          c.count,
          c.value.toFixed(2),
          analytics.totalIncome > 0
            ? ((c.value / analytics.totalIncome) * 100).toFixed(1) + '%'
            : '0%',
        ].join(',')
      ),
    ]

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `wall-analytics-${format(today, 'yyyy-MM-dd')}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <div className="pb-28">
      {/* Sticky Top Header + Period Bar */}
      <div className="pt-6 sm:pt-8 px-4 pb-3 bg-white/85 backdrop-blur-md sticky top-0 z-20 border-b border-border/70">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">Analytics</h1>
            <p className="text-secondary text-xs font-medium">{periodLabel} Insights</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportReport}
              aria-label="Export Analytics CSV"
              title="Export Analytics Report"
              className="w-9 h-9 rounded-xl bg-gray-100 text-foreground flex items-center justify-center active:scale-90 transition-transform cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setDraftStart(startDate || defaultStart)
                setDraftEnd(endDate || defaultEnd)
                setIsFilterOpen(true)
              }}
              className={cn(
                'h-9 px-3 rounded-xl flex items-center gap-1.5 text-xs font-bold active:scale-90 transition-all cursor-pointer',
                activeFilterCount > 0
                  ? 'bg-primary text-white shadow-md shadow-primary/20'
                  : 'bg-gray-100 text-foreground'
              )}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden sm:inline">Filters</span>
              {activeFilterCount > 0 && (
                <span className="min-w-[17px] h-[17px] px-1 rounded-full bg-white text-primary text-[10px] font-black flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Period Navigator + Quick Account Chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <div className="flex items-center bg-gray-100 rounded-full p-0.5 shrink-0">
            {isSingleFullMonth && (
              <button
                type="button"
                onClick={() => handleStepMonth(-1)}
                aria-label="Previous Month"
                className="w-6 h-6 rounded-full flex items-center justify-center text-secondary active:bg-white transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setDraftStart(startDate || defaultStart)
                setDraftEnd(endDate || defaultEnd)
                setIsFilterOpen(true)
              }}
              className="px-2.5 py-1 flex items-center gap-1 text-[11px] font-bold text-foreground cursor-pointer"
            >
              <Calendar className="w-3 h-3 text-primary shrink-0" />
              <span>{periodLabel}</span>
            </button>
            {isSingleFullMonth && (
              <button
                type="button"
                onClick={() => handleStepMonth(1)}
                aria-label="Next Month"
                className="w-6 h-6 rounded-full flex items-center justify-center text-secondary active:bg-white transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Account Filter Pills */}
          <button
            type="button"
            onClick={() => setSelectedAccounts([])}
            className={cn(
              'px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 transition-all cursor-pointer',
              selectedAccounts.length === 0
                ? 'bg-primary text-white shadow-2xs'
                : 'bg-gray-100 text-secondary'
            )}
          >
            All Wallets
          </button>

          {accounts.map((acc) => {
            const active = selectedAccounts.includes(acc.id)
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => toggleAccount(acc.id)}
                className={cn(
                  'px-2.5 py-1.5 rounded-full text-[10px] font-bold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer',
                  active
                    ? 'bg-primary/12 text-primary ring-1 ring-primary/30'
                    : 'bg-gray-100 text-secondary'
                )}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: acc.color || '#007AFF' }}
                />
                <span>{acc.name}</span>
              </button>
            )
          })}

          {!isDefaultState && (
            <button
              type="button"
              onClick={resetAll}
              className="px-2.5 py-1.5 rounded-full text-[10px] font-bold text-danger bg-danger/10 flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Analytics Content */}
      <div className="px-4 mt-4 space-y-5">
        {/* 1. Net Cash Flow & Savings Rate Hero Card */}
        <div className="ios-card p-5 bg-white border border-border/40">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-secondary">
                Net Cash Flow
              </p>
              <h2
                className={cn(
                  'text-2xl sm:text-3xl font-black tracking-tight mt-0.5 truncate',
                  analytics.netCashFlow >= 0 ? 'text-success' : 'text-danger'
                )}
              >
                {analytics.netCashFlow >= 0 ? '+' : ''}
                {formatCurrency(analytics.netCashFlow, baseCurrency)}
              </h2>
            </div>

            {analytics.savingsRate !== null && (
              <div
                className={cn(
                  'px-2.5 py-1 rounded-full text-[11px] font-black flex items-center gap-1 shrink-0',
                  analytics.savingsRate >= 0
                    ? 'bg-success/12 text-success'
                    : 'bg-danger/12 text-danger'
                )}
              >
                {analytics.savingsRate >= 0 ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" />
                )}
                <span>{analytics.savingsRate.toFixed(1)}% Saved</span>
              </div>
            )}
          </div>

          {/* Income vs Expense Ratio Bar */}
          {(analytics.totalIncome > 0 || analytics.totalExpense > 0) && (
            <div className="mt-4 space-y-1.5">
              <div className="h-2.5 w-full rounded-full bg-gray-100 overflow-hidden flex">
                <div
                  className="bg-success h-full transition-all duration-500"
                  style={{
                    width: `${
                      (analytics.totalIncome /
                        (analytics.totalIncome + analytics.totalExpense)) *
                      100
                    }%`,
                  }}
                />
                <div
                  className="bg-danger h-full transition-all duration-500"
                  style={{
                    width: `${
                      (analytics.totalExpense /
                        (analytics.totalIncome + analytics.totalExpense)) *
                      100
                    }%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-bold text-secondary">
                <span>
                  Inflow: {formatCurrency(analytics.totalIncome, baseCurrency)}
                </span>
                <span>
                  Outflow: {formatCurrency(analytics.totalExpense, baseCurrency)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* 2. 4-Card KPI Metrics Grid */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          {/* Income KPI */}
          <div className="ios-card p-3.5 bg-white space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-secondary">
                Income
              </span>
              <span className="w-6 h-6 rounded-full bg-success/10 text-success flex items-center justify-center">
                <ArrowDownLeft className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-sm sm:text-base font-black text-foreground truncate">
              {formatCurrency(analytics.totalIncome, baseCurrency)}
            </p>
            <div className="flex items-center justify-between gap-1 text-[10px]">
              <span className="text-secondary font-medium">{analytics.incomeCount} txns</span>
              {incomeDeltaPct !== null && (
                <span
                  className={cn(
                    'font-bold',
                    incomeDeltaPct >= 0 ? 'text-success' : 'text-danger'
                  )}
                >
                  {incomeDeltaPct >= 0 ? '↑' : '↓'}
                  {Math.abs(incomeDeltaPct).toFixed(0)}%
                </span>
              )}
            </div>
          </div>

          {/* Expense KPI */}
          <div className="ios-card p-3.5 bg-white space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-secondary">
                Expenses
              </span>
              <span className="w-6 h-6 rounded-full bg-danger/10 text-danger flex items-center justify-center">
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-sm sm:text-base font-black text-foreground truncate">
              {formatCurrency(analytics.totalExpense, baseCurrency)}
            </p>
            <div className="flex items-center justify-between gap-1 text-[10px]">
              <span className="text-secondary font-medium">{analytics.expenseCount} txns</span>
              {expenseDeltaPct !== null && (
                <span
                  className={cn(
                    'font-bold',
                    expenseDeltaPct <= 0 ? 'text-success' : 'text-danger'
                  )}
                >
                  {expenseDeltaPct >= 0 ? '↑' : '↓'}
                  {Math.abs(expenseDeltaPct).toFixed(0)}%
                </span>
              )}
            </div>
          </div>

          {/* Daily Burn Rate + Forecast */}
          <div className="ios-card p-3.5 bg-white space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-secondary">
                Daily Avg
              </span>
              <span className="w-6 h-6 rounded-full bg-warning/10 text-warning flex items-center justify-center">
                <Flame className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-sm sm:text-base font-black text-foreground truncate">
              {formatCurrency(analytics.avgDailySpend, baseCurrency)}
            </p>
            <p className="text-[10px] text-secondary font-medium truncate">
              {analytics.projectedSpend !== null
                ? `Est. month: ${formatCurrency(analytics.projectedSpend, baseCurrency)}`
                : 'Per active day'}
            </p>
          </div>

          {/* Avg Ticket & Activity */}
          <div className="ios-card p-3.5 bg-white space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-secondary">
                Avg Expense
              </span>
              <span className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                <Activity className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-sm sm:text-base font-black text-foreground truncate">
              {formatCurrency(analytics.avgExpenseTicket, baseCurrency)}
            </p>
            <p className="text-[10px] text-secondary font-medium truncate">
              {periodTransactions.length} total activities
            </p>
          </div>
        </div>

        {/* 3. Interactive Trend Chart (Daily Spend Curve vs 6-Month Cashflow) */}
        <div className="ios-card p-4 sm:p-5 bg-white">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-xs font-bold text-secondary uppercase tracking-widest">
                {effectiveTrendMode === 'daily' ? 'Daily Spending Trend' : '6-Month Cash Flow'}
              </h3>
              <p className="text-[11px] text-secondary/80 mt-0.5">
                {effectiveTrendMode === 'daily'
                  ? 'Day-by-day outflow & inflow curve'
                  : 'Monthly income vs expense comparison'}
              </p>
            </div>

            {analytics.dailySeries.length > 0 && (
              <div className="flex bg-background p-0.5 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => setTrendMode('daily')}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer',
                    effectiveTrendMode === 'daily'
                      ? 'bg-white text-foreground shadow-2xs'
                      : 'text-secondary'
                  )}
                >
                  Daily
                </button>
                <button
                  type="button"
                  onClick={() => setTrendMode('monthly')}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer',
                    effectiveTrendMode === 'monthly'
                      ? 'bg-white text-foreground shadow-2xs'
                      : 'text-secondary'
                  )}
                >
                  6M
                </button>
              </div>
            )}
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {effectiveTrendMode === 'daily' ? (
                <AreaChart data={analytics.dailySeries}>
                  <defs>
                    <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FF3B30" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#FF3B30" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#34C759" stopOpacity={0.24} />
                      <stop offset="95%" stopColor="#34C759" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F2F2F7" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    minTickGap={16}
                    tick={{ fontSize: 10, fill: '#8E8E93' }}
                  />
                  <YAxis hide />
                  <Tooltip
                    formatter={(val: unknown, name: unknown) => [
                      formatCurrency(Number(val) || 0, baseCurrency),
                      String(name) === 'expense' ? 'Expense' : 'Income',
                    ]}
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.fullDate || ''
                    }
                    contentStyle={{
                      borderRadius: '12px',
                      border: 'none',
                      boxShadow: '0 6px 18px rgba(0,0,0,0.12)',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="income"
                    stroke="#34C759"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#incomeGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="expense"
                    stroke="#FF3B30"
                    strokeWidth={2.2}
                    fillOpacity={1}
                    fill="url(#expenseGrad)"
                  />
                </AreaChart>
              ) : (
                <BarChart data={monthlyTrendSeries}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F2F2F7" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: '#8E8E93' }}
                  />
                  <YAxis hide />
                  <Tooltip
                    cursor={{ fill: '#F2F2F7' }}
                    formatter={(val: unknown, name: unknown) => [
                      formatCurrency(Number(val) || 0, baseCurrency),
                      String(name) === 'income' ? 'Income' : 'Expense',
                    ]}
                    contentStyle={{
                      borderRadius: '12px',
                      border: 'none',
                      boxShadow: '0 6px 18px rgba(0,0,0,0.12)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="income" fill="#34C759" radius={[5, 5, 0, 0]} barSize={16} />
                  <Bar dataKey="expense" fill="#FF3B30" radius={[5, 5, 0, 0]} barSize={16} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Category Breakdown Donut + Ranked Progress Bars (Expense / Income Switcher) */}
        <div className="ios-card p-4 sm:p-5 bg-white">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-bold text-secondary uppercase tracking-widest">
              Category Breakdown
            </h3>
            <div className="flex bg-background p-0.5 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setCategoryTab('expense')}
                className={cn(
                  'px-2.5 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer',
                  categoryTab === 'expense'
                    ? 'bg-white text-foreground shadow-2xs'
                    : 'text-secondary'
                )}
              >
                Expenses
              </button>
              <button
                type="button"
                onClick={() => setCategoryTab('income')}
                className={cn(
                  'px-2.5 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer',
                  categoryTab === 'income'
                    ? 'bg-white text-foreground shadow-2xs'
                    : 'text-secondary'
                )}
              >
                Income
              </button>
            </div>
          </div>

          {activeCategories.length === 0 ? (
            <div className="py-10 text-center text-xs text-secondary font-medium">
              No {categoryTab} categories recorded in this period.
            </div>
          ) : (
            <>
              <div className="relative h-56 w-full flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={activeCategories}
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={84}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {activeCategories.map((entry, idx) => (
                        <Cell
                          key={entry.id}
                          fill={entry.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: unknown) =>
                        formatCurrency(Number(val) || 0, baseCurrency)
                      }
                      contentStyle={{
                        borderRadius: '12px',
                        border: 'none',
                        boxShadow: '0 6px 18px rgba(0,0,0,0.12)',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>

                {/* Center Donut Total Label */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-8 text-center">
                  <span className="text-[9px] font-bold uppercase tracking-widest text-secondary">
                    Total {categoryTab}
                  </span>
                  <span className="text-sm font-black text-foreground truncate max-w-[115px]">
                    {formatCurrency(activeCategoryTotal, baseCurrency)}
                  </span>
                </div>
              </div>

              {/* Ranked Progress Bar Breakdown */}
              <div className="mt-3 space-y-3.5">
                {activeCategories.map((cat, idx) => {
                  const pct =
                    activeCategoryTotal > 0 ? (cat.value / activeCategoryTotal) * 100 : 0
                  const barColor =
                    cat.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length]
                  return (
                    <div key={cat.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: barColor }}
                          />
                          <span className="font-bold truncate">{cat.name}</span>
                          <span className="text-[10px] text-secondary shrink-0">
                            ({cat.count})
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[10px] font-bold text-secondary">
                            {pct.toFixed(1)}%
                          </span>
                          <span className="font-black">
                            {formatCurrency(cat.value, baseCurrency)}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(2, pct)}%`, backgroundColor: barColor }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>

        {/* 5. Day-of-Week Spending Pattern */}
        {analytics.totalExpense > 0 && (
          <div className="ios-card p-4 sm:p-5 bg-white">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-xs font-bold text-secondary uppercase tracking-widest">
                  Spending by Day of Week
                </h3>
                <p className="text-[11px] text-secondary/80 mt-0.5">
                  Discover your highest-spending weekdays
                </p>
              </div>
              {analytics.peakWeekday && analytics.peakWeekday.expense > 0 && (
                <span className="text-[10px] font-black bg-primary/10 text-primary px-2.5 py-1 rounded-full shrink-0">
                  Peak: {analytics.peakWeekday.day}
                </span>
              )}
            </div>

            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.weekdaySeries}>
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: '#8E8E93' }}
                  />
                  <YAxis hide />
                  <Tooltip
                    cursor={{ fill: '#F2F2F7' }}
                    formatter={(val: unknown) => [
                      formatCurrency(Number(val) || 0, baseCurrency),
                      'Spent',
                    ]}
                    contentStyle={{
                      borderRadius: '12px',
                      border: 'none',
                      boxShadow: '0 6px 18px rgba(0,0,0,0.12)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="expense" fill="#007AFF" radius={[6, 6, 0, 0]} barSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* 6. Wallet / Account Activity Breakdown */}
        {analytics.accountBreakdown.length > 0 && (
          <div className="ios-card p-4 sm:p-5 bg-white space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-secondary uppercase tracking-widest">
                Wallet Activity
              </h3>
              <span className="text-[10px] font-bold text-secondary">
                {analytics.transferCount} transfers
              </span>
            </div>

            <div className="divide-y divide-border/40">
              {analytics.accountBreakdown.map((item) => (
                <div
                  key={item.account.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AccountIconBadge
                      icon={item.account.icon}
                      type={item.account.type}
                      color={item.account.color}
                      name={item.account.name}
                      containerClassName="w-10 h-10 rounded-xl shadow-2xs"
                      iconClassName="w-4 h-4"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{item.account.name}</p>
                      <p className="text-[10px] text-secondary font-medium">
                        Bal: {formatCurrency(item.account.balance, item.account.currency)} •{' '}
                        {item.txCount} txns
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 text-xs space-y-0.5">
                    <p className="font-bold text-success">
                      +{formatCurrency(item.inflow, baseCurrency)}
                    </p>
                    <p className="font-bold text-danger">
                      -{formatCurrency(item.outflow, baseCurrency)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 7. Personal Financial Records & Highlights */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 ml-1">
            <Award className="w-4 h-4 text-primary" />
            <h3 className="text-xs font-bold text-secondary uppercase tracking-widest">
              Period Records & Highlights
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {/* Biggest Single Expense */}
            <div className="ios-card p-3.5 bg-white space-y-1">
              <p className="text-[9px] font-bold uppercase tracking-wider text-danger">
                Largest Expense
              </p>
              {analytics.biggestExpense ? (
                <>
                  <p className="text-sm font-black truncate">
                    {formatCurrency(analytics.biggestExpense.baseAmount, baseCurrency)}
                  </p>
                  <p className="text-[10px] text-secondary truncate">
                    {analytics.biggestExpense.tx.note ||
                      unwrap(analytics.biggestExpense.tx.category)?.name ||
                      'Expense'}
                  </p>
                  <p className="text-[9px] text-secondary/70 font-medium">
                    {analytics.biggestExpense.tx.date}
                  </p>
                </>
              ) : (
                <p className="text-xs text-secondary">—</p>
              )}
            </div>

            {/* Biggest Single Income */}
            <div className="ios-card p-3.5 bg-white space-y-1">
              <p className="text-[9px] font-bold uppercase tracking-wider text-success">
                Largest Income
              </p>
              {analytics.biggestIncome ? (
                <>
                  <p className="text-sm font-black truncate">
                    {formatCurrency(analytics.biggestIncome.baseAmount, baseCurrency)}
                  </p>
                  <p className="text-[10px] text-secondary truncate">
                    {analytics.biggestIncome.tx.note ||
                      unwrap(analytics.biggestIncome.tx.category)?.name ||
                      'Income'}
                  </p>
                  <p className="text-[9px] text-secondary/70 font-medium">
                    {analytics.biggestIncome.tx.date}
                  </p>
                </>
              ) : (
                <p className="text-xs text-secondary">—</p>
              )}
            </div>

            {/* Highest Spending Day */}
            <div className="ios-card p-3.5 bg-white space-y-1">
              <p className="text-[9px] font-bold uppercase tracking-wider text-warning">
                Peak Spend Day
              </p>
              {analytics.highestSpendDay ? (
                <>
                  <p className="text-sm font-black truncate">
                    {formatCurrency(analytics.highestSpendDay.amount, baseCurrency)}
                  </p>
                  <p className="text-[10px] text-secondary truncate">
                    {format(parseISO(analytics.highestSpendDay.date), 'EEE, MMM d')}
                  </p>
                </>
              ) : (
                <p className="text-xs text-secondary">—</p>
              )}
            </div>

            {/* Most Frequent Category */}
            <div className="ios-card p-3.5 bg-white space-y-1">
              <p className="text-[9px] font-bold uppercase tracking-wider text-primary">
                Most Frequent
              </p>
              {analytics.mostFrequentCategory ? (
                <>
                  <p className="text-sm font-black truncate">
                    {analytics.mostFrequentCategory.name}
                  </p>
                  <p className="text-[10px] text-secondary truncate">
                    {analytics.mostFrequentCategory.count}{' '}
                    {analytics.mostFrequentCategory.count === 1 ? 'expense' : 'expenses'}
                  </p>
                </>
              ) : (
                <p className="text-xs text-secondary">—</p>
              )}
            </div>
          </div>
        </div>

        {/* 8. Top 5 Largest Transactions Leaderboard (Tap any row to Edit in Bottom Sheet!) */}
        {(analytics.topExpenses.length > 0 || analytics.topIncomes.length > 0) && (
          <div className="ios-card p-4 sm:p-5 bg-white">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-primary" />
                <h3 className="text-xs font-bold text-secondary uppercase tracking-widest">
                  Top Records
                </h3>
              </div>
              <div className="flex bg-background p-0.5 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => setRecordsTab('expenses')}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer',
                    recordsTab === 'expenses'
                      ? 'bg-white text-foreground shadow-2xs'
                      : 'text-secondary'
                  )}
                >
                  Top Expenses
                </button>
                <button
                  type="button"
                  onClick={() => setRecordsTab('incomes')}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer',
                    recordsTab === 'incomes'
                      ? 'bg-white text-foreground shadow-2xs'
                      : 'text-secondary'
                  )}
                >
                  Top Incomes
                </button>
              </div>
            </div>

            <div className="divide-y divide-border/40">
              {(recordsTab === 'expenses' ? analytics.topExpenses : analytics.topIncomes)
                .length === 0 ? (
                <p className="py-6 text-center text-xs text-secondary">
                  No {recordsTab} in this period.
                </p>
              ) : (
                (recordsTab === 'expenses' ? analytics.topExpenses : analytics.topIncomes).map(
                  ({ tx }, idx) => {
                    const cat = unwrap(tx.category)
                    const acc = unwrap(tx.account)
                    return (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() =>
                          openEditTransaction({
                            id: tx.id,
                            amount: tx.amount,
                            type: tx.type,
                            date: tx.date,
                            note: tx.note,
                            account_id: tx.account_id,
                            category_id: tx.category_id,
                            transfer_to_account_id: tx.transfer_to_account_id,
                            transfer_amount: tx.transfer_amount,
                            exchange_rate: tx.exchange_rate,
                          })
                        }
                        className="w-full py-3 first:pt-1 last:pb-0 flex items-center justify-between gap-3 text-left active:bg-gray-50 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-background text-[11px] font-black text-secondary flex items-center justify-center shrink-0">
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold truncate">
                              {tx.note || cat?.name || tx.type}
                            </p>
                            <p className="text-[10px] text-secondary truncate">
                              {tx.date} • {acc?.name}
                              {cat?.name ? ` • ${cat.name}` : ''}
                            </p>
                          </div>
                        </div>

                        <span
                          className={cn(
                            'text-sm font-black shrink-0',
                            tx.type === 'income' ? 'text-success' : 'text-danger'
                          )}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatCurrency(tx.amount, acc?.currency || baseCurrency)}
                        </span>
                      </button>
                    )
                  }
                )
              )}
            </div>
          </div>
        )}
      </div>

      {/* Draggable iOS Analytics Filter Bottom Sheet */}
      <DraggableBottomSheet
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        title="Analytics Filters"
        subtitle="Filter all charts, KPIs, and records by period, wallet, or category"
      >
        <div className="space-y-5">
          {/* Time Period Presets */}
          <div className="space-y-2">
            <p className="text-[10px] font-bold text-secondary uppercase tracking-widest ml-1">
              Time Period
            </p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'this_month', label: 'This Month' },
                { id: 'last_month', label: 'Last Month' },
                { id: 'last_3_months', label: 'Last 3 Months' },
                { id: 'last_6_months', label: 'Last 6 Months' },
                { id: 'this_year', label: 'This Year' },
                { id: 'all_time', label: 'All Time' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => applyPreset(item.id as PeriodPreset)}
                  className={cn(
                    'px-3 py-2.5 rounded-xl text-xs font-bold border text-left transition-all active:scale-95',
                    preset === item.id
                      ? 'bg-primary text-white border-primary shadow-xs'
                      : 'bg-white text-foreground border-border/60'
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Date Range */}
          <div className="space-y-2">
            <p className="text-[10px] font-bold text-secondary uppercase tracking-widest ml-1">
              Custom Date Range
            </p>
            <div className="ios-card overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-border bg-white">
                <span className="text-xs font-medium text-secondary">From</span>
                <input
                  type="date"
                  value={draftStart}
                  onChange={(e) => {
                    const val = e.target.value
                    setDraftStart(val)
                    setPreset('custom')
                    if (val && draftEnd) {
                      const [s, en] = val <= draftEnd ? [val, draftEnd] : [draftEnd, val]
                      setStartDate(s)
                      setEndDate(en)
                    }
                  }}
                  className="text-xs font-bold outline-none bg-transparent text-right"
                />
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-3 bg-white">
                <span className="text-xs font-medium text-secondary">To</span>
                <input
                  type="date"
                  value={draftEnd}
                  onChange={(e) => {
                    const val = e.target.value
                    setDraftEnd(val)
                    setPreset('custom')
                    if (draftStart && val) {
                      const [s, en] = draftStart <= val ? [draftStart, val] : [val, draftStart]
                      setStartDate(s)
                      setEndDate(en)
                    }
                  }}
                  className="text-xs font-bold outline-none bg-transparent text-right"
                />
              </div>
            </div>
          </div>

          {/* Accounts Filter */}
          {accounts.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between ml-1">
                <div className="flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5 text-secondary" />
                  <p className="text-[10px] font-bold text-secondary uppercase tracking-widest">
                    Wallets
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
                  const active = selectedAccounts.includes(acc.id)
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => toggleAccount(acc.id)}
                      className={cn(
                        'px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all active:scale-95',
                        active
                          ? 'bg-primary/10 text-primary border-primary'
                          : 'bg-white text-foreground border-border/60'
                      )}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: acc.color || '#007AFF' }}
                      />
                      <span>{acc.name}</span>
                      {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Categories Filter */}
          {categories.length > 0 && (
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
                {categories.map((cat) => {
                  const active = selectedCategories.includes(cat.id)
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategory(cat.id)}
                      className={cn(
                        'px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all active:scale-95',
                        active
                          ? 'bg-primary/10 text-primary border-primary'
                          : 'bg-white text-foreground border-border/60'
                      )}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color || '#94A3B8' }}
                      />
                      <span>{cat.name}</span>
                      {active && <Check className="w-3 h-3 shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={resetAll}
              className="flex-1 bg-gray-200/80 text-secondary py-3.5 rounded-2xl font-bold active:scale-95 transition-all"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setIsFilterOpen(false)}
              className="flex-2 bg-primary text-white py-3.5 px-6 rounded-2xl font-bold shadow-lg shadow-primary/20 active:scale-95 transition-all"
            >
              Apply ({periodTransactions.length} txns)
            </button>
          </div>
        </div>
      </DraggableBottomSheet>
    </div>
  )
}
