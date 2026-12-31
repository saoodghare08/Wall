'use client'

import { useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fileToCompactWebpDataUrl } from '@/lib/image-to-webp'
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
      const dataUrl = await fileToCompactWebpDataUrl(file, {
        maxDimension: 128,
        cropSquare: false,
        quality: 0.85,
        maxBytes: 25 * 1024,
      })

      onChange(dataUrl)
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Icon processing failed')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const customImage = isCustomImageIcon(value)

  return (
    <div className="p-4 bg-card space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="t-meta font-semibold text-secondary">Account Icon</p>
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="min-h-[44px] px-3 rounded-xl wall-focus t-meta font-semibold text-primary-text hover:bg-primary-soft flex items-center gap-2 disabled:opacity-40 cursor-pointer transition-colors"
        >
          <ImagePlus className="w-4 h-4" />
          <span>{uploading ? 'Optimizing...' : 'Upload Logo'}</span>
        </button>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/avif"
        onChange={handleFileUpload}
        className="hidden"
      />

      {customImage && (
        <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-primary-soft border border-border-strong">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-surface-raised border border-border flex items-center justify-center overflow-hidden shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={value} alt="Custom bank logo" className="w-full h-full object-contain p-1" />
            </div>
            <div className="min-w-0">
              <p className="t-meta font-semibold text-foreground truncate">Custom Bank Logo</p>
              <p className="t-meta text-secondary truncate">Compact WebP ready</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChange('Landmark')}
            className="w-11 h-11 rounded-xl wall-btn-surface wall-focus flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Remove custom logo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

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
              aria-label={opt.label}
              className={cn(
                'min-h-[44px] aspect-square rounded-2xl border flex items-center justify-center transition-all active:scale-90 wall-focus cursor-pointer',
                isSelected
                  ? 'border-primary ring-2 ring-primary/25'
                  : 'border-border bg-surface-raised text-secondary hover:bg-surface-hover'
              )}
              style={isSelected ? { backgroundColor: `${color}18`, color } : undefined}
            >
              <Icon className="w-5 h-5" />
            </button>
          )
        })}
      </div>

      {uploadError && <p className="t-meta font-semibold text-danger">{uploadError}</p>}
    </div>
  )
}
