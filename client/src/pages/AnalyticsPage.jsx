import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  BarChart, 
  Bar, 
  Cell, 
  LineChart, 
  Line 
} from 'recharts';
import { 
  BarChart3, 
  TrendingUp, 
  Layers, 
  IndianRupee, 
  Calendar, 
  Loader2, 
  AlertTriangle,
  Upload
} from 'lucide-react';
import { fetchAnalyticsTimeline } from '../api';
import { formatINR, formatDate } from '../utils/format';
import Toast from '../components/Toast';

export default function AnalyticsPage() {
  const navigate = useNavigate();
  const [timeline, setTimeline] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const loadTimeline = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchAnalyticsTimeline();
      if (res.success) {
        setTimeline(res.data);
      } else {
        throw new Error(res.error || 'Failed to load timeline.');
      }
    } catch (err) {
      console.error('[ANALYTICS] Error loading timeline:', err);
      setError(err.message || 'An error occurred while loading analytics.');
      setToast({ message: err.message || 'Failed to load analytics data', type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTimeline();
  }, []);

  const isMobile = windowWidth < 768;

  // Formatter for dates on charts
  const formatXAxisDate = (dateStr) => {
    if (!dateStr) return '';
    const formatted = formatDate(dateStr); // e.g. "03 Jun 2026"
    if (isMobile) {
      const parts = formatted.split(' ');
      if (parts.length >= 2) {
        return `${parts[0]} ${parts[1]}`; // e.g. "03 Jun"
      }
    }
    return formatted;
  };

  // Tooltip Formatter for Portfolio Value Chart
  const renderCustomValueTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const mv = parseFloat(data.totalMarketValue) || 0;
      const cv = parseFloat(data.totalCostValue) || 0;
      const gain = mv - cv;
      const gainPct = cv > 0 ? (gain / cv) * 100 : 0;
      const isPositive = gain >= 0;

      return (
        <div className="glass p-4 rounded-xl border border-white/10 shadow-2xl text-xs space-y-1.5">
          <p className="font-bold text-white text-[13px] border-b border-white/5 pb-1 mb-1">
            {formatDate(data.reportDate)}
          </p>
          <div className="flex justify-between gap-6">
            <span className="text-slate-400">Market Value:</span>
            <span className="font-bold text-indigo-300">{formatINR(mv)}</span>
          </div>
          <div className="flex justify-between gap-6">
            <span className="text-slate-400">Invested (Cost):</span>
            <span className="font-bold text-teal-300">{formatINR(cv)}</span>
          </div>
          <div className="flex justify-between gap-6 pt-1 border-t border-white/5 mt-1 font-semibold">
            <span className="text-slate-400">Gain / Loss:</span>
            <span className={isPositive ? 'text-emerald-400' : 'text-red-400'}>
              {formatINR(gain)} ({isPositive ? '+' : ''}{gainPct.toFixed(2)}%)
            </span>
          </div>
        </div>
      );
    }
    return null;
  };

  // Tooltip Formatter for Gain / Loss Chart
  const renderCustomGainTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const gain = parseFloat(data.totalGain) || 0;
      const cv = parseFloat(data.totalCostValue) || 0;
      const gainPct = cv > 0 ? (gain / cv) * 100 : 0;
      const isPositive = gain >= 0;

      return (
        <div className="glass p-4 rounded-xl border border-white/10 shadow-2xl text-xs space-y-1.5">
          <p className="font-bold text-white text-[13px] border-b border-white/5 pb-1 mb-1">
            {formatDate(data.reportDate)}
          </p>
          <div className="flex justify-between gap-6">
            <span className="text-slate-400">Total Gain / Loss:</span>
            <span className={`font-bold ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>
              {formatINR(gain)}
            </span>
          </div>
          <div className="flex justify-between gap-6">
            <span className="text-slate-400">Performance:</span>
            <span className={`font-bold ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>
              {isPositive ? '+' : ''}{gainPct.toFixed(2)}%
            </span>
          </div>
        </div>
      );
    }
    return null;
  };

  // Tooltip Formatter for Holdings Count Chart
  const renderCustomHoldingsTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="glass p-3 rounded-xl border border-white/10 shadow-2xl text-xs">
          <p className="font-bold text-white mb-1">{formatDate(data.reportDate)}</p>
          <div className="flex justify-between gap-4">
            <span className="text-slate-400">Holdings Count:</span>
            <span className="font-bold text-violet-400">{data.holdingsCount} schemes</span>
          </div>
        </div>
      );
    }
    return null;
  };

  // Render Shimmer/Skeleton Loaders
  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto w-full px-4 py-6 md:py-8 space-y-8">
        <div className="h-10 w-48 bg-slate-800/50 rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass-card p-6 h-[320px] flex flex-col justify-between">
              <div className="h-6 w-1/4 bg-slate-800/50 rounded animate-pulse" />
              <div className="h-48 w-full bg-slate-800/30 rounded-xl animate-pulse mt-4" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Render Error
  if (error && timeline.length === 0) {
    return (
      <div className="max-w-md mx-auto py-20 px-4 text-center">
        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 mb-6 flex justify-center">
          <AlertTriangle className="w-12 h-12" />
        </div>
        <h2 className="text-lg font-bold text-white mb-2">Failed to load analytics</h2>
        <p className="text-slate-400 text-sm mb-6">{error}</p>
        <button onClick={loadTimeline} className="btn-primary min-h-[44px]">
          Retry Loading
        </button>
      </div>
    );
  }

  // Render Empty State if < 2 snapshots
  if (timeline.length < 2) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] text-center px-4 animate-fade-in max-w-sm mx-auto">
        <div className="p-6 rounded-3xl bg-indigo-600/10 border border-indigo-500/15 mb-6">
          <BarChart3 className="w-14 h-14 text-indigo-400" />
        </div>
        <h1 className="text-2xl font-extrabold text-white tracking-tight mb-3">Insufficient Data</h1>
        <p className="text-slate-400 text-sm mb-8 leading-relaxed">
          Upload at least 2 CAS reports to see your long-term analytics and portfolio growth trend charts.
        </p>
        <button
          onClick={() => navigate('/upload')}
          className="btn-primary flex items-center gap-2 min-h-[48px] px-6"
        >
          <Upload className="w-5 h-5" />
          Upload CAS Report
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto w-full px-4 py-6 md:py-8 space-y-6 md:space-y-8 animate-fade-in pb-20 md:pb-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
          <BarChart3 className="w-8 h-8 text-indigo-400" />
          Portfolio Analytics
        </h1>
        <p className="text-slate-400 text-sm mt-1">Long-term performance trends across your snapshot history</p>
      </div>

      {/* Chart 1: Portfolio Value Over Time */}
      <div className="glass-card p-5 md:p-6">
        <div className="mb-4">
          <h2 className="text-base md:text-lg font-bold text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-400" />
            Portfolio Value Over Time
          </h2>
          <p className="text-slate-400 text-xs mt-0.5">Track how your current market value compares to your total investment amount</p>
        </div>
        <div className="h-[260px] md:h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={timeline} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorMv" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25}/>
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0}/>
                </linearGradient>
                <linearGradient id="colorCv" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.25}/>
                  <stop offset="95%" stopColor="#14b8a6" stopOpacity={0.0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" vertical={false} />
              <XAxis 
                dataKey="reportDate" 
                tickFormatter={formatXAxisDate}
                stroke="#64748b" 
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fontWeight: 500 }}
                dy={10}
              />
              <YAxis 
                stroke="#64748b" 
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fontWeight: 500 }}
                tickFormatter={(val) => `₹${(val / 100000).toFixed(1)}L`}
              />
              <Tooltip content={renderCustomValueTooltip} />
              <Legend 
                verticalAlign="top" 
                height={36} 
                iconSize={8}
                iconType="circle"
                formatter={(value) => (
                  <span className="text-xs font-semibold text-slate-300 ml-1">{value}</span>
                )}
              />
              <Area 
                name="Market Value" 
                type="monotone" 
                dataKey="totalMarketValue" 
                stroke="#6366f1" 
                strokeWidth={2.5}
                fillOpacity={1} 
                fill="url(#colorMv)" 
              />
              <Area 
                name="Invested" 
                type="monotone" 
                dataKey="totalCostValue" 
                stroke="#14b8a6" 
                strokeWidth={2}
                fillOpacity={1} 
                fill="url(#colorCv)" 
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Chart 2: Gain/Loss Over Time */}
      <div className="glass-card p-5 md:p-6">
        <div className="mb-4">
          <h2 className="text-base md:text-lg font-bold text-white flex items-center gap-2">
            <IndianRupee className="w-5 h-5 text-emerald-400" />
            Portfolio Gain / Loss Trend
          </h2>
          <p className="text-slate-400 text-xs mt-0.5">Gain values parsed from each imported CAS report</p>
        </div>
        <div className="h-[240px] md:h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={timeline} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" vertical={false} />
              <XAxis 
                dataKey="reportDate" 
                tickFormatter={formatXAxisDate}
                stroke="#64748b" 
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fontWeight: 500 }}
                dy={10}
              />
              <YAxis 
                stroke="#64748b" 
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fontWeight: 500 }}
                tickFormatter={(val) => `₹${(val / 1000).toFixed(0)}k`}
              />
              <Tooltip content={renderCustomGainTooltip} />
              <Bar dataKey="totalGain" radius={[4, 4, 0, 0]}>
                {timeline.map((entry, index) => {
                  const gain = parseFloat(entry.totalGain) || 0;
                  return (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={gain >= 0 ? 'rgba(16,185,129,0.25)' : 'rgba(239,68,68,0.25)'}
                      stroke={gain >= 0 ? '#10b981' : '#ef4444'}
                      strokeWidth={1.5}
                    />
                  );
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Chart 3: Holdings Count Over Time */}
      <div className="glass-card p-5 md:p-6">
        <div className="mb-4">
          <h2 className="text-base md:text-lg font-bold text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-violet-400" />
            Number of Active Schemes
          </h2>
          <p className="text-slate-400 text-xs mt-0.5">Shows fund exits and entries over time</p>
        </div>
        <div className="h-[220px] md:h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={timeline} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" vertical={false} />
              <XAxis 
                dataKey="reportDate" 
                tickFormatter={formatXAxisDate}
                stroke="#64748b" 
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fontWeight: 500 }}
                dy={10}
              />
              <YAxis 
                stroke="#64748b" 
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fontWeight: 500 }}
                allowDecimals={false}
              />
              <Tooltip content={renderCustomHoldingsTooltip} />
              <Line 
                name="Schemes" 
                type="monotone" 
                dataKey="holdingsCount" 
                stroke="#a78bfa" 
                strokeWidth={2.5}
                dot={{ stroke: '#a78bfa', strokeWidth: 2, r: 4, fill: '#070b16' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
