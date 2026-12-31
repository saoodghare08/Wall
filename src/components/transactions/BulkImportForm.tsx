'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Download, Upload, FileText, CheckCircle2, AlertCircle, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  FALLBACK_RATES_PER_AED,
  getCrossRate,
  type RatesPerAED,
} from '@/lib/currency-rates'

interface BulkImportFormProps {
  availableAccounts: string[]
  availableCategories: string[]
  ratesPerAED?: RatesPerAED
  onSuccess?: () => void
}

export function BulkImportForm({
  availableAccounts,
  availableCategories,
  ratesPerAED = FALLBACK_RATES_PER_AED,
  onSuccess,
}: BulkImportFormProps) {
  const router = useRouter()
  const supabase = createClient()
  
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const downloadTemplate = () => {
    const headers = ['Date (YYYY-MM-DD)', 'Type (income/expense/transfer)', 'Amount', 'Currency', 'Account Name', 'Category Name', 'Note', 'To Account Name (Transfers)', 'Exchange Rate']
    const samples = [
      ['2026-05-09', 'expense', '50.00', 'AED', availableAccounts[0] || 'My Bank', availableCategories[0] || 'Food', 'Lunch', '', ''],
      ['2026-05-09', 'income', '5000.00', 'AED', availableAccounts[0] || 'My Bank', 'Salary', 'Monthly Pay', '', ''],
      ['2026-05-09', 'transfer', '100.00', 'AED', availableAccounts[0] || 'My Bank', '', 'To Savings', availableAccounts[1] || 'Savings Account', '25.0']
    ]
    
    const csvString = headers.join(",") + "\n"
      + samples.map(row => row.join(",")).join("\n") + "\n\n"
      + "# REFERENCE DATA (DO NOT DELETE THIS ROW)\n"
      + "# VALID ACCOUNTS: " + availableAccounts.join(" | ") + "\n"
      + "# VALID CATEGORIES: " + availableCategories.join(" | ")

    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    
    const link = document.createElement("a")
    link.setAttribute("href", url)
    link.setAttribute("download", "transaction_template.csv")
    document.body.appendChild(link)
    link.click()
    
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      setFile(selectedFile)
      parseFile(selectedFile)
    }
  }

  const parseFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      const lines = text.split('\n')
      const data = []
      
      // Start from index 1 (skip header)
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim()
        if (!line || line.startsWith('#')) continue
        
        const cols = line.split(',').map(c => c.trim())
        if (cols.length < 5) continue

        data.push({
          date: cols[0],
          type: cols[1],
          amount: parseFloat(cols[2]),
          currency: cols[3],
          accountName: cols[4],
          categoryName: cols[5],
          note: cols[6] || '',
          toAccountName: cols[7] || '',
          exchangeRate: cols[8] ? parseFloat(cols[8]) : null
        })
      }
      setPreview(data)
    }
    reader.readAsText(file)
  }

  const handleUpload = async () => {
    setLoading(true)
    setError(null)

    try {
      const { data: claimsData } = await supabase.auth.getClaims()
      const userId = claimsData?.claims?.sub
      if (!userId) throw new Error("Not authenticated")

      // Fetch IDs and Currencies for accounts and categories
      const { data: dbAccounts } = await supabase.from('accounts').select('id, name, currency')
      const { data: dbCategories } = await supabase.from('categories').select('id, name')

      const accountMap = new Map(dbAccounts?.map(a => [a.name, a]))
      const categoryMap = new Map(dbCategories?.map(c => [c.name, c.id]))

      const transactionsToInsert = preview.map(row => {
        const fromAccount = accountMap.get(row.accountName)
        const toAccount = row.toAccountName ? accountMap.get(row.toAccountName) : null
        const categoryId = categoryMap.get(row.categoryName)

        if (!fromAccount) throw new Error(`Account "${row.accountName}" not found`)
        
        const tx: any = {
          user_id: userId,
          account_id: fromAccount.id,
          category_id: categoryId || null,
          amount: row.amount,
          type: row.type,
          date: row.date,
          note: row.note,
        }

        if (row.type === 'transfer' && toAccount) {
          tx.transfer_to_account_id = toAccount.id
          const isCrossCurrency = fromAccount.currency !== toAccount.currency
          const defaultRate = isCrossCurrency
            ? getCrossRate(fromAccount.currency, toAccount.currency, ratesPerAED)
            : 1
          const rate = row.exchangeRate || defaultRate
          tx.exchange_rate = Number(rate.toFixed(6))
          tx.transfer_amount = Number((row.amount * rate).toFixed(2))
        }

        return tx
      })

      const { error: insertError } = await supabase
        .from('transactions')
        .insert(transactionsToInsert)

      if (insertError) throw insertError

      setSuccess(true)
      setTimeout(() => {
        if (onSuccess) {
          onSuccess()
        } else {
          router.push('/transactions')
        }
        router.refresh()
      }, 1200)
    } catch (err: any) {
      setError(err.message)
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="wall-card p-10 text-center flex flex-col items-center gap-3">
        <CheckCircle2 className="w-16 h-16 text-success animate-bounce" />
        <h2 className="t-title font-bold text-foreground">Import Successful!</h2>
        <p className="text-secondary t-meta">Redirecting to transactions...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Template Section */}
      <div className="wall-card p-4 bg-primary-soft border border-border-strong flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 bg-card border border-border rounded-2xl flex items-center justify-center text-primary-text shrink-0">
            <Download className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="t-body font-semibold text-foreground">Need a template?</p>
            <p className="t-meta text-secondary">Pre-filled with your accounts &amp; categories</p>
          </div>
        </div>
        <button
          type="button"
          onClick={downloadTemplate}
          className="h-11 px-4 rounded-xl wall-btn-surface wall-focus t-meta font-semibold text-primary-text shrink-0 cursor-pointer"
        >
          Download
        </button>
      </div>

      {/* Upload Zone */}
      <div className="relative">
        <input
          type="file"
          accept=".csv"
          onChange={handleFileChange}
          className="absolute inset-0 opacity-0 cursor-pointer z-10"
        />
        <div
          className={cn(
            'wall-card p-10 border-2 border-dashed flex flex-col items-center justify-center transition-colors',
            file ? 'border-primary bg-primary-soft' : 'border-border-strong bg-card'
          )}
        >
          <div
            className={cn(
              'w-12 h-12 rounded-2xl flex items-center justify-center mb-3',
              file ? 'bg-primary text-primary-foreground' : 'bg-surface-raised text-secondary'
            )}
          >
            <Upload className="w-6 h-6" />
          </div>
          <p className="t-body font-semibold text-foreground">{file ? file.name : 'Tap to upload CSV'}</p>
          <p className="t-meta text-secondary mt-1">Files should be under 5MB</p>
        </div>
      </div>

      {/* Preview Section */}
      {preview.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="t-meta font-semibold text-secondary">
              Preview ({preview.length} Items)
            </h3>
            <button
              type="button"
              onClick={() => {
                setFile(null)
                setPreview([])
              }}
              className="min-h-[44px] px-3 rounded-xl wall-focus text-danger t-meta font-semibold cursor-pointer"
            >
              Clear
            </button>
          </div>

          <div className="wall-card overflow-hidden divide-y divide-border max-h-60 overflow-y-auto">
            {preview.map((row, i) => (
              <div key={i} className="p-4 bg-card flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="t-body font-semibold text-foreground truncate">{row.note || 'No note'}</p>
                  <p className="t-meta text-secondary truncate">
                    {row.date} · {row.categoryName}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p
                    className={cn(
                      't-body font-bold tabular-nums',
                      row.type === 'income' ? 'text-success' : 'text-danger'
                    )}
                  >
                    {row.type === 'income' ? '+ ' : '− '}
                    {row.currency} {row.amount}
                  </p>
                  <p className="t-meta text-secondary">{row.accountName}</p>
                </div>
              </div>
            ))}
          </div>

          {error && (
            <div className="p-4 bg-danger-bg border border-danger-border rounded-2xl flex items-center gap-3 text-danger">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <p className="t-meta font-semibold">{error}</p>
            </div>
          )}

          <button
            type="button"
            onClick={handleUpload}
            disabled={loading}
            className="w-full h-12 rounded-2xl wall-btn-primary wall-focus t-body font-semibold shadow-sm cursor-pointer"
          >
            {loading ? 'Importing...' : `Confirm Import (${preview.length} Items)`}
          </button>
        </div>
      )}
    </div>
  )
}
