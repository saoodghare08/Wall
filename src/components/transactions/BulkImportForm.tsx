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
      <div className="ios-card p-12 text-center flex flex-col items-center">
        <CheckCircle2 className="w-16 h-16 text-primary mb-4 animate-bounce" />
        <h2 className="text-xl font-bold">Import Successful!</h2>
        <p className="text-secondary text-sm">Redirecting to transactions...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Template Section */}
      <div className="ios-card p-3.5 sm:p-4 bg-primary/5 border-primary/20 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3 min-w-0">
          <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary shrink-0">
            <Download className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold">Need a template?</p>
            <p className="text-[10px] text-secondary font-medium leading-snug">Pre-filled with your accounts & categories</p>
          </div>
        </div>
        <button 
          onClick={downloadTemplate}
          className="bg-white text-primary text-[10px] font-black uppercase px-3.5 py-2 rounded-lg border border-primary/20 shadow-sm active:scale-95 transition-all shrink-0"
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
        <div className={cn(
          "ios-card p-10 border-2 border-dashed flex flex-col items-center justify-center transition-colors",
          file ? "border-primary bg-primary/5" : "border-border bg-white"
        )}>
          <div className={cn(
            "w-12 h-12 rounded-full flex items-center justify-center mb-3",
            file ? "bg-primary text-white" : "bg-gray-100 text-secondary"
          )}>
            <Upload className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold">{file ? file.name : "Tap to upload CSV"}</p>
          <p className="text-[10px] text-secondary font-medium mt-1">Files should be under 5MB</p>
        </div>
      </div>

      {/* Preview Section */}
      {preview.length > 0 && (
        <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-black uppercase tracking-widest text-secondary">
              Preview ({preview.length} Items)
            </h3>
            <button onClick={() => { setFile(null); setPreview([]); }} className="text-danger text-[10px] font-bold">Clear</button>
          </div>
          
          <div className="ios-card overflow-hidden divide-y divide-border/50 max-h-60 overflow-y-auto">
            {preview.map((row, i) => (
              <div key={i} className="p-3 bg-white flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold">{row.note || "No note"}</p>
                  <p className="text-[10px] text-secondary font-medium">
                    {row.date} • {row.categoryName}
                  </p>
                </div>
                <div className="text-right">
                  <p className={cn(
                    "text-xs font-black",
                    row.type === 'income' ? "text-primary" : "text-danger"
                  )}>
                    {row.type === 'income' ? "+" : "-"}{row.currency} {row.amount}
                  </p>
                  <p className="text-[10px] text-secondary font-medium">{row.accountName}</p>
                </div>
              </div>
            ))}
          </div>

          {error && (
            <div className="p-3 bg-danger/10 border border-danger/20 rounded-xl flex items-center space-x-2 text-danger">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <p className="text-[10px] font-bold leading-tight">{error}</p>
            </div>
          )}

          <button
            onClick={handleUpload}
            disabled={loading}
            className="w-full bg-primary text-white py-4 rounded-2xl font-bold shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-50"
          >
            {loading ? 'Importing...' : `Confirm Import (${preview.length} Items)`}
          </button>
        </div>
      )}
    </div>
  )
}
