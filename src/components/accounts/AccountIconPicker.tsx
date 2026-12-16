'use client'

import { useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ACCOUNT_ICON_OPTIONS, isCustomImageIcon } from './accountIcons'

interface AccountIconPickerProps {
  value: string
  color: string
  onChange: (nextIcon: string) => void
}

export function AccountIconPicker({ value, color, onChange }: AccountIconPickerProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    setUploadError(null)

    try {
      const formData = new FormData()
      formData.append('icon', file)
      if (isCustomImageIcon(value)) {
        formData.append('previousIcon', value)
      }

      const res = await fetch('/api/accounts/icon', {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload icon')
      }

      onChange(data.iconUrl)
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Icon upload failed')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const customImage = isCustomImageIcon(value)

  return (
    <div className="px-4 py-4 bg-white border-b border-border space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-secondary uppercase tracking-widest">Account Icon</p>
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="text-[11px] font-bold text-primary flex items-center gap-1 active:opacity-70 disabled:opacity-40 cursor-pointer"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span>{uploading ? 'Uploading...' : 'Upload Logo'}</span>
        </button>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/avif"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Active Uploaded Custom Bank Logo Preview */}
      {customImage && (
        <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-primary/5 border border-primary/30">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-white border border-border/50 flex items-center justify-center overflow-hidden shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={value} alt="Custom bank logo" className="w-full h-full object-contain p-1" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-foreground truncate">Custom Bank Logo</p>
              <p className="text-[10px] text-secondary truncate">Saved in /public/uploads/accounts</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChange('Landmark')}
            className="w-7 h-7 rounded-full bg-white text-secondary flex items-center justify-center border border-border/60 shrink-0 active:scale-90 transition-transform"
            aria-label="Remove custom logo"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Preset Vector Icons Grid */}
      <div className="grid grid-cols-6 gap-2">
        {ACCOUNT_ICON_OPTIONS.map((opt) => {
          const Icon = opt.icon
          const isSelected = value === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              title={opt.label}
              className={cn(
                'aspect-square rounded-xl border flex items-center justify-center transition-all active:scale-90',
                isSelected
                  ? 'border-primary ring-2 ring-primary/20'
                  : 'border-border/60 bg-background/50 text-secondary'
              )}
              style={
                isSelected
                  ? { backgroundColor: `${color}15`, color }
                  : undefined
              }
            >
              <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )
        })}
      </div>

      {uploadError && (
        <p className="text-[11px] font-bold text-danger">{uploadError}</p>
      )}
    </div>
  )
}
