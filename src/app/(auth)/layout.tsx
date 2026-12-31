import { Wallet } from 'lucide-react'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="relative min-h-[100dvh] bg-background text-foreground flex flex-col overflow-y-auto">
      {/* Confined top ~28% soft ambient glow — never darkens or splits behind title text */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[28vh] max-h-[200px] z-0"
        style={{ background: 'var(--ambient-glow)' }}
      />

      <div className="relative z-10 w-full max-w-sm mx-auto my-auto px-5 py-8 flex flex-col gap-6">
        {/* Unified brand header on consistent background with high-contrast icon chip */}
        <div className="text-center flex flex-col items-center gap-2">
          <div className="w-12 h-12 rounded-2xl bg-card border border-border-strong shadow-sm text-primary-text flex items-center justify-center mb-1">
            <Wallet className="w-6 h-6" strokeWidth={2.2} />
          </div>
          <h1 className="text-[24px] leading-[30px] tracking-tight font-bold text-foreground">
            Wall
          </h1>
          <p className="text-[13px] leading-[18px] text-secondary">
            Multi-currency personal finance, calm &amp; clear.
          </p>
        </div>

        {children}
      </div>
    </div>
  )
}
