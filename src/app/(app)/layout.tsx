import { BottomTabBar } from '@/components/shared/BottomTabBar'

export default function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen bg-background pb-32">
      <main>{children}</main>
      <BottomTabBar />
    </div>
  )
}
