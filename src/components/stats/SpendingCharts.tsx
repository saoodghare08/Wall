'use client'

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import { formatCurrency } from '@/lib/utils'

const COLORS = ['#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899']

export function SpendingCharts({
  barData,
  pieData,
}: {
  barData: Record<string, unknown>[]
  pieData: { name: string; value: number; color?: string }[]
}) {
  return (
    <div className="space-y-8">
      <div className="wall-card p-6 bg-card">
        <h4 className="t-meta font-semibold text-secondary mb-6">Income vs Expense</h4>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: 'var(--secondary)' }}
              />
              <YAxis hide />
              <Tooltip
                cursor={{ fill: 'var(--chart-cursor)' }}
                contentStyle={{
                  backgroundColor: 'var(--card)',
                  borderRadius: '16px',
                  border: '1px solid var(--border-strong)',
                  color: 'var(--foreground)',
                }}
              />
              <Bar dataKey="income" fill="var(--success)" radius={[6, 6, 0, 0]} barSize={20} />
              <Bar dataKey="expense" fill="var(--danger)" radius={[6, 6, 0, 0]} barSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="wall-card p-6 bg-card">
        <h4 className="t-meta font-semibold text-secondary mb-2">Spending by Category</h4>
        <div className="h-64 w-full flex items-center justify-center">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                paddingAngle={5}
                dataKey="value"
              >
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color || COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--card)',
                  borderRadius: '16px',
                  border: '1px solid var(--border-strong)',
                  color: 'var(--foreground)',
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-4 space-y-3">
          {pieData.map((item, index) => (
            <div key={item.name} className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: item.color || COLORS[index % COLORS.length] }}
                />
                <span className="t-meta font-medium text-foreground">{item.name}</span>
              </div>
              <span className="t-meta font-bold tabular-nums text-foreground">
                {formatCurrency(item.value, 'AED')}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
