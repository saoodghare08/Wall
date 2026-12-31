'use client'

import { createElement } from 'react'
import {
  Landmark,
  Wallet,
  CreditCard,
  Banknote,
  PiggyBank,
  Building2,
  Coins,
  Briefcase,
  TrendingUp,
  ShieldCheck,
  Smartphone,
  Globe,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'

export const ACCOUNT_ICON_MAP: Record<string, LucideIcon> = {
  Landmark,
  Banknote,
  CreditCard,
  Wallet,
  PiggyBank,
  Building2,
  Coins,
  Briefcase,
  TrendingUp,
  ShieldCheck,
  Smartphone,
  Globe,
}

export const ACCOUNT_ICON_OPTIONS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: 'Landmark', label: 'Bank', icon: Landmark },
  { id: 'Building2', label: 'Institution', icon: Building2 },
  { id: 'Banknote', label: 'Cash', icon: Banknote },
  { id: 'CreditCard', label: 'Card', icon: CreditCard },
  { id: 'Wallet', label: 'Wallet', icon: Wallet },
  { id: 'PiggyBank', label: 'Piggy', icon: PiggyBank },
  { id: 'Coins', label: 'Coins', icon: Coins },
  { id: 'TrendingUp', label: 'Invest', icon: TrendingUp },
  { id: 'Briefcase', label: 'Business', icon: Briefcase },
  { id: 'Smartphone', label: 'Digital', icon: Smartphone },
  { id: 'Globe', label: 'Global', icon: Globe },
  { id: 'ShieldCheck', label: 'Vault', icon: ShieldCheck },
]

export const DEFAULT_TYPE_ICON_NAME: Record<string, string> = {
  bank: 'Landmark',
  cash: 'Banknote',
  credit_card: 'CreditCard',
  savings: 'PiggyBank',
}

export function isCustomImageIcon(icon?: string | null): icon is string {
  return Boolean(
    icon && (icon.startsWith('data:image/') || icon.startsWith('/') || icon.startsWith('http'))
  )
}

export function resolveAccountLucideIcon(icon?: string | null, type?: string): LucideIcon {
  if (icon && ACCOUNT_ICON_MAP[icon]) {
    return ACCOUNT_ICON_MAP[icon]
  }
  const fallbackName = (type && DEFAULT_TYPE_ICON_NAME[type]) || 'Wallet'
  return ACCOUNT_ICON_MAP[fallbackName] || Wallet
}

export function AccountIconBadge({
  icon,
  type,
  color,
  name,
  containerClassName,
  iconClassName,
}: {
  icon?: string | null
  type?: string
  color?: string | null
  name?: string
  containerClassName?: string
  iconClassName?: string
}) {
  const safeColor = color || '#3B82F6'

  if (isCustomImageIcon(icon)) {
    return (
      <div
        className={cn(
          'overflow-hidden flex items-center justify-center shrink-0 bg-white border border-border shadow-2xs',
          containerClassName
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={icon}
          alt={name || 'Account icon'}
          className="w-full h-full object-contain p-1"
        />
      </div>
    )
  }

  const IconComponent = resolveAccountLucideIcon(icon, type)

  return (
    <div
      className={cn('flex items-center justify-center shrink-0', containerClassName)}
      style={{ backgroundColor: `${safeColor}15`, color: safeColor }}
    >
      {createElement(IconComponent, { className: cn('w-5 h-5', iconClassName) })}
    </div>
  )
}
