'use client'

import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/components/shared/ThemeProvider'
import { cn } from '@/lib/utils'

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, toggleTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={cn(
        'w-12 h-12 rounded-full bg-card hover:bg-surface-hover border border-border-strong shadow-xs flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        className
      )}
    >
      {isDark ? (
        <Sun className="w-5 h-5 text-warning transition-transform" />
      ) : (
        <Moon className="w-5 h-5 text-foreground transition-transform" />
      )}
    </button>
  )
}
