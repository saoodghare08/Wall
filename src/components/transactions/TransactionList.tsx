'use client'

import { useState, useMemo } from 'react'
import { Search, Filter, X } from 'lucide-react'
import { format, isToday, isYesterday } from 'date-fns'
import { TransactionItem } from '@/components/transactions/TransactionItem'
import { cn } from '@/lib/utils'

interface Transaction {
  id: string
  amount: number
  type: string
  date: string
  note?: string
  category?: { name: string, icon: string, color: string }
  account: { name: string, currency: string }
  to_account?: { name: string, currency: string }
}

interface TransactionListProps {
  initialTransactions: Transaction[]
}

export function TransactionList({ initialTransactions }: TransactionListProps) {
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense' | 'transfer'>('all')
  const [showFilters, setShowFilters] = useState(false)

  const filteredTransactions = useMemo(() => {
    return initialTransactions.filter(tx => {
      const matchesSearch = tx.note?.toLowerCase().includes(search.toLowerCase()) || 
                           tx.category?.name.toLowerCase().includes(search.toLowerCase()) ||
                           tx.account.name.toLowerCase().includes(search.toLowerCase())
      
      const matchesType = filterType === 'all' || tx.type === filterType
      
      return matchesSearch && matchesType
    })
  }, [initialTransactions, search, filterType])

  // Group by date
  const groupedTransactions = useMemo(() => {
    const groups: { [key: string]: Transaction[] } = {}
    filteredTransactions.forEach(tx => {
      const date = tx.date
      if (!groups[date]) groups[date] = []
      groups[date].push(tx)
    })
    return groups
  }, [filteredTransactions])

  const sortedDates = Object.keys(groupedTransactions).sort((a, b) => 
    new Date(b).getTime() - new Date(a).getTime()
  )

  const getDateLabel = (dateStr: string) => {
    const date = new Date(dateStr)
    if (isToday(date)) return 'Today'
    if (isYesterday(date)) return 'Yesterday'
    return format(date, 'EEEE, MMMM dd')
  }

  return (
    <div className="flex flex-col min-h-screen">
      {/* Search & Filter Header */}
      <div className="pt-8 px-4 pb-4 bg-white/80 backdrop-blur-md sticky top-0 z-20 border-b border-border">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-3xl font-bold">Transactions</h1>
          {filterType !== 'all' && (
            <button 
              onClick={() => setFilterType('all')}
              className="text-[10px] font-black uppercase bg-primary/10 text-primary px-2 py-1 rounded-full"
            >
              {filterType} x
            </button>
          )}
        </div>
        
        <div className="flex items-center space-x-2">
          <div className="flex-1 bg-gray-100 rounded-xl px-4 py-2 flex items-center space-x-2 focus-within:bg-white focus-within:ring-1 focus-within:ring-primary/20 transition-all">
            <Search className="w-4 h-4 text-secondary" />
            <input 
              type="text" 
              placeholder="Search notes, categories..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-transparent outline-none text-sm w-full font-medium"
            />
            {search && (
              <button onClick={() => setSearch('')}>
                <X className="w-3 h-3 text-secondary" />
              </button>
            )}
          </div>
          <button 
            onClick={() => setShowFilters(!showFilters)}
            className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center active:scale-90 transition-all",
              showFilters ? "bg-primary text-white" : "bg-gray-100 text-foreground"
            )}
          >
            <Filter className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Filters */}
        {showFilters && (
          <div className="flex items-center gap-2 mt-4 animate-in slide-in-from-top-2 duration-200">
            {['all', 'income', 'expense', 'transfer'].map((t) => (
              <button
                key={t}
                onClick={() => setFilterType(t as typeof filterType)}
                className={cn(
                  "px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all",
                  filterType === t 
                    ? "bg-primary text-white shadow-md shadow-primary/20" 
                    : "bg-gray-100 text-secondary"
                )}
              >
                {t}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* List */}
      <div className="px-4 mt-6 space-y-8 pb-24">
        {sortedDates.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-secondary font-medium italic">No transactions found matching your filters.</p>
          </div>
        ) : (
          sortedDates.map(date => (
            <div key={date}>
              <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-secondary/60 mb-3 px-1">
                {getDateLabel(date)}
              </h2>
              <div className="ios-card overflow-hidden divide-y divide-border/40">
                {groupedTransactions[date].map((tx, idx) => (
                  <TransactionItem 
                    key={tx.id} 
                    tx={tx as any} 
                    isLast={idx === groupedTransactions[date].length - 1} 
                  />
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
