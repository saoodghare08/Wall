'use client'

import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { LogOut, User, Bell, Shield, HelpCircle, ChevronRight } from 'lucide-react'

const sections = [
  {
    title: 'Account',
    items: [
      { name: 'Profile', icon: User },
      { name: 'Notifications', icon: Bell },
      { name: 'Security', icon: Shield },
    ]
  },
  {
    title: 'Support',
    items: [
      { name: 'Help Center', icon: HelpCircle },
    ]
  }
]

export default function SettingsPage() {
  const router = useRouter()
  const supabase = createClient()

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <div className="pb-20">
      <div className="pt-8 px-6 pb-6">
        <h1 className="text-3xl font-bold">Settings</h1>
      </div>

      <div className="px-6 space-y-8">
        {sections.map((section) => (
          <div key={section.title} className="space-y-2">
            <h4 className="text-[10px] font-bold text-secondary uppercase tracking-widest ml-1">
              {section.title}
            </h4>
            <div className="ios-card overflow-hidden">
              {section.items.map((item, index) => {
                const Icon = item.icon
                return (
                  <button 
                    key={item.name}
                    className="w-full px-4 py-4 flex items-center justify-between bg-white active:bg-gray-50 transition-colors border-b border-border last:border-0"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 rounded-lg bg-background flex items-center justify-center">
                        <Icon className="w-5 h-5 text-secondary" />
                      </div>
                      <span className="text-sm font-medium">{item.name}</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-border" />
                  </button>
                )
              })}
            </div>
          </div>
        ))}

        <button 
          onClick={handleLogout}
          className="w-full ios-card p-4 flex items-center justify-center space-x-2 bg-white text-danger font-bold active:bg-danger/5 transition-colors"
        >
          <LogOut className="w-5 h-5" />
          <span>Log Out</span>
        </button>

        <div className="text-center py-4">
          <p className="text-[10px] text-secondary font-bold uppercase tracking-widest">
            Expense Tracker v1.0.0
          </p>
        </div>
      </div>
    </div>
  )
}
