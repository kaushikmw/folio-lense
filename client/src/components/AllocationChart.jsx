import React from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { formatINR } from '../utils/format';
import useThemeStore from '../store/themeStore';

const SCHEME_LABELS = {
  equity: 'Equity',
  debt: 'Debt',
  hybrid: 'Hybrid',
  other: 'Other',
};

export default function AllocationChart({ data = [], totalMarketValue = 0 }) {
  const theme = useThemeStore((s) => s.theme);

  const colors = theme === 'binance'
    ? {
        equity: '#fcd535', // Binance Yellow
        debt: '#2dbdb6',   // Accent Turquoise
        hybrid: '#0ecb81', // Trading Green
        other: '#707a8a',  // Muted Gray
      }
    : {
        equity: '#6366f1',
        debt: '#14b8a6',
        hybrid: '#f59e0b',
        other: '#64748b',
      };

  // Map and filter for the chart (only show positive values in pie sectors)
  const chartData = data
    .map((item) => ({
      name: SCHEME_LABELS[item.type.toLowerCase()] || item.type,
      type: item.type.toLowerCase(),
      value: Number(item.marketValue) || 0,
    }))
    .filter((item) => item.value > 0);

  const total = totalMarketValue || chartData.reduce((acc, curr) => acc + curr.value, 0);

  // Custom Tooltip component
  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const { name, value, type } = payload[0].payload;
      const percentage = total > 0 ? (value / total) * 100 : 0;
      return (
        <div className="glass px-4 py-3 rounded-xl border border-white/10 shadow-2xl text-sm font-sans animate-scale-in">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: colors[type] || colors.other }} />
            <span className="font-semibold text-white">{name}</span>
          </div>
          <p className="text-slate-200 font-bold">{formatINR(value)}</p>
          <p className="text-xs text-indigo-300 mt-0.5">{percentage.toFixed(2)}% of Portfolio</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="flex flex-col md:flex-row items-center justify-between gap-8 w-full">
      {/* Chart Section */}
      <div className="w-full md:w-1/2 h-[220px] relative flex justify-center items-center">
        {chartData.length === 0 ? (
          <div className="text-slate-400 text-sm font-sans">No allocation data to display</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={65}
                outerRadius={90}
                paddingAngle={4}
                dataKey="value"
              >
                {chartData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={colors[entry.type] || colors.other}
                    stroke="rgba(15, 23, 42, 0.8)"
                    strokeWidth={2.5}
                  />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        )}

        {/* Center label (total value) */}
        {chartData.length > 0 && (
          <div className="absolute inset-0 flex flex-col justify-center items-center pointer-events-none select-none">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-display font-semibold">Total Value</span>
            <span className="text-base sm:text-lg font-bold text-white font-display mt-0.5">
              {formatINR(total).split('.')[0]}
            </span>
          </div>
        )}
      </div>

      {/* Legend Section */}
      <div className="w-full md:w-1/2 flex flex-col gap-3 font-sans">
        {data.map((item) => {
          const type = item.type.toLowerCase();
          const val = Number(item.marketValue) || 0;
          const share = total > 0 ? (val / total) * 100 : 0;
          const label = SCHEME_LABELS[type] || item.type;

          return (
            <div
              key={type}
              className="flex items-center justify-between p-3 rounded-xl bg-slate-900/30 hover:bg-slate-900/60 transition-all border border-white/5"
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-3 h-3 rounded-full shrink-0 shadow-md"
                  style={{ backgroundColor: colors[type] || colors.other }}
                />
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-white leading-tight">{label}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {item.count} {item.count === 1 ? 'scheme' : 'schemes'}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs sm:text-sm font-bold text-white leading-tight">{formatINR(val)}</p>
                <p className="text-[10px] text-slate-400 mt-0.5 font-medium">{share.toFixed(2)}%</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
