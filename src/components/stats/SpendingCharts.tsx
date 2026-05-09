'use client'

import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend 
} from 'recharts'
import { formatCurrency } from '@/lib/utils'

const COLORS = ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40']

export function SpendingCharts({ 
  barData, 
  pieData 
}: { 
  barData: any[], 
  pieData: any[] 
}) {
  return (
    <div className="space-y-8">
      {/* Bar Chart: Income vs Expense */}
      <div className="ios-card p-6 bg-white">
        <h4 className="text-sm font-bold text-secondary uppercase tracking-widest mb-6">Income vs Expense</h4>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F2F2F7" />
              <XAxis 
                dataKey="name" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fontSize: 10, fill: '#8E8E93' }} 
              />
              <YAxis hide />
              <Tooltip 
                cursor={{ fill: '#F2F2F7' }}
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
              />
              <Bar dataKey="income" fill="#34C759" radius={[4, 4, 0, 0]} barSize={20} />
              <Bar dataKey="expense" fill="#FF3B30" radius={[4, 4, 0, 0]} barSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Pie Chart: Category Breakdown */}
      <div className="ios-card p-6 bg-white">
        <h4 className="text-sm font-bold text-secondary uppercase tracking-widest mb-2">Spending by Category</h4>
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
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        
        {/* Legend List */}
        <div className="mt-4 space-y-3">
          {pieData.map((item, index) => (
            <div key={item.name} className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color || COLORS[index % COLORS.length] }} />
                <span className="text-sm font-medium">{item.name}</span>
              </div>
              <span className="text-sm font-bold">{formatCurrency(item.value, 'AED')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
