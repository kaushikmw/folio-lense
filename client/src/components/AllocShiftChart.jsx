import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { formatINR } from '../utils/format';
import useThemeStore from '../store/themeStore';

export default function AllocShiftChart({ data = [] }) {
  const theme = useThemeStore((s) => s.theme);

  const colors = theme === 'binance'
    ? { previous: '#707a8a', current: '#fcd535' }
    : { previous: '#64748b', current: '#6366f1' };

  // Transform schemeTypeChanges into Recharts format
  const chartData = data.map((item) => ({
    type: (item.type || '').charAt(0).toUpperCase() + (item.type || '').slice(1),
    Previous: Number(item.previousValue) || 0,
    Current: Number(item.currentValue) || 0,
  }));

  // Custom Tooltip
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const prev = payload.find((p) => p.dataKey === 'Previous');
      const curr = payload.find((p) => p.dataKey === 'Current');
      const prevVal = prev?.value || 0;
      const currVal = curr?.value || 0;
      const change = currVal - prevVal;
      const changePct = prevVal > 0 ? (change / prevVal) * 100 : currVal > 0 ? 100 : 0;
      const isPositive = change >= 0;

      return (
        <div className="glass px-4 py-3 rounded-xl border border-white/10 shadow-2xl text-sm font-sans animate-scale-in">
          <p className="font-bold text-white mb-2">{label}</p>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: colors.previous }} />
              <span className="text-slate-400">Previous:</span>
              <span className="text-slate-200 font-semibold">{formatINR(prevVal)}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: colors.current }} />
              <span className="text-slate-400">Current:</span>
              <span className="text-white font-semibold">{formatINR(currVal)}</span>
            </div>
            <div className="pt-1.5 border-t border-white/10">
              <span className={`text-xs font-bold ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>
                {isPositive ? '+' : ''}{formatINR(change)} ({isPositive ? '+' : ''}{changePct.toFixed(1)}%)
              </span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  // Custom Legend
  const renderLegend = () => (
    <div className="flex justify-center gap-6 mt-4 text-xs font-sans">
      <div className="flex items-center gap-1.5">
        <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: colors.previous }} />
        <span className="text-slate-400 font-medium">Previous Period</span>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: colors.current }} />
        <span className="text-white font-medium">Current Period</span>
      </div>
    </div>
  );

  if (chartData.length === 0) {
    return (
      <div className="text-center py-8 text-slate-400 text-sm font-sans">
        No allocation data to display
      </div>
    );
  }

  // Format Y axis values to compact INR (lakhs/crores)
  const formatYAxis = (value) => {
    if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
    if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
    if (value >= 1000) return `₹${(value / 1000).toFixed(0)}K`;
    return `₹${value}`;
  };

  return (
    <div className="w-full">
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={chartData} barGap={4} barCategoryGap="25%">
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.08)" vertical={false} />
          <XAxis
            dataKey="type"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 12, fill: '#94a3b8', fontWeight: 600 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 10, fill: '#64748b' }}
            tickFormatter={formatYAxis}
            width={60}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(99, 102, 241, 0.04)' }} />
          <Bar
            dataKey="Previous"
            fill={colors.previous}
            radius={[6, 6, 0, 0]}
            maxBarSize={42}
          />
          <Bar
            dataKey="Current"
            fill={colors.current}
            radius={[6, 6, 0, 0]}
            maxBarSize={42}
          />
        </BarChart>
      </ResponsiveContainer>
      {renderLegend()}
    </div>
  );
}
