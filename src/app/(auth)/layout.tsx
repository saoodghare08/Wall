export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center">
          <h1 className="text-4xl font-bold tracking-tight text-foreground mb-2">💰</h1>
          <h2 className="text-2xl font-bold text-foreground">Expense Tracker</h2>
          <p className="text-secondary mt-2">Manage your money, iOS style.</p>
        </div>
        {children}
      </div>
    </div>
  )
}
