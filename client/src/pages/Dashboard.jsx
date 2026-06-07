import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip,
  CartesianGrid
} from 'recharts';
import {
  TrendingUp,
  IndianRupee,
  Calendar,
  Upload,
  Layers,
  FileText,
  Loader2,
  AlertTriangle,
  ArrowUpRight,
  Sparkles
} from 'lucide-react';
import useAuthStore from '../store/authStore';
import { fetchAnalyticsTimeline } from '../api';
import { formatINR, formatDate } from '../utils/format';
import Toast from '../components/Toast';

export default function Dashboard() {
  const { user } = useAuthStore();
  const navigate = useNavigate();

  // Local State
  const [timeline, setTimeline] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  const loadDashboardData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchAnalyticsTimeline();
      if (res.success) {
        setTimeline(res.data);
      } else {
        throw new Error(res.error || 'Failed to fetch dashboard data.');
      }
    } catch (err) {
      console.error('[DASHBOARD] Error loading data:', err);
      setError(err.message || 'An error occurred while loading dashboard.');
      setToast({ message: err.message || 'Failed to load dashboard data', type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const todayStr = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    year:    'numeric',
    month:   'long',
    day:     'numeric',
  });

  const username = user?.displayName || user?.username?.split('@')[0] || 'Investor';

  // Render Loading Skeleton
  if (isLoading) {
    return (
      <div className="max-w-7xl w-full mx-auto p-4 md:p-8 space-y-8 animate-pulse">
        {/* Welcome Shimmer */}
        <div className="space-y-2">
          <div className="h-8 w-64 bg-slate-800/50 rounded-xl" />
          <div className="h-4 w-48 bg-slate-800/30 rounded" />
        </div>
        {/* Cards Shimmer */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-slate-800/50 rounded-2xl border border-white/5" />
          ))}
        </div>
        {/* Content Shimmer */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
          <div className="lg:col-span-2 h-[340px] bg-slate-800/30 rounded-2xl border border-white/5" />
          <div className="lg:col-span-1 h-[340px] bg-slate-800/30 rounded-2xl border border-white/5" />
        </div>
      </div>
    );
  }

  // Check if snapshots exist
  const hasSnapshots = timeline.length > 0;
  
  // Latest snapshot stats (last item in sorted timeline)
  const latestSnapshot = hasSnapshots ? timeline[timeline.length - 1] : null;

  // Mini Chart data: last 5 snapshots
  const miniChartData = hasSnapshots ? timeline.slice(-5) : [];

  // Summary Metrics
  const marketValue = latestSnapshot ? latestSnapshot.totalMarketValue : 0;
  const costValue = latestSnapshot ? latestSnapshot.totalCostValue : 0;
  const gain = latestSnapshot ? latestSnapshot.totalGain : 0;
  const gainPct = costValue > 0 ? (gain / costValue) * 100 : 0;
  const holdingsCount = latestSnapshot ? latestSnapshot.holdingsCount : 0;

  const isGainPositive = gain >= 0;

  return (
    <div className="max-w-7xl w-full mx-auto p-4 md:p-8 space-y-6 md:space-y-8 animate-fade-in pb-20 md:pb-8">
      {/* Welcome Section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
            Welcome back,{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-violet-400">
              {username}
            </span>
          </h1>
          <p className="text-slate-400 text-sm mt-1 flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-indigo-400 flex-shrink-0" />
            {todayStr}
          </p>
        </div>

        <button
          onClick={() => navigate('/upload')}
          className="btn-primary flex items-center gap-2 self-start sm:self-auto min-h-[44px]"
        >
          <Upload className="w-4 h-4" />
          Upload New CAS
        </button>
      </div>

      {/* Conditional Rendering based on snapshots existence */}
      {!hasSnapshots ? (
        /* Empty State CTA Card */
        <div className="glass-card p-8 md:p-12 text-center max-w-xl mx-auto flex flex-col items-center border border-indigo-500/10">
          <div className="p-5 rounded-3xl bg-indigo-500/10 border border-indigo-500/15 mb-6 text-indigo-400">
            <Upload className="w-12 h-12" />
          </div>
          <h2 className="text-2xl font-extrabold text-white mb-3 tracking-tight">Upload your first CAS report</h2>
          <p className="text-slate-400 text-sm max-w-md mb-8 leading-relaxed">
            FolioLens tracks and visualizes your mutual fund performance. Import a password-protected CAMS or KFintech Combined Account Summary PDF to begin.
          </p>
          <button
            onClick={() => navigate('/upload')}
            className="btn-primary flex items-center gap-2 min-h-[48px] px-8 text-base"
          >
            <Upload className="w-5 h-5" />
            Upload CAS PDF
          </button>
        </div>
      ) : (
        /* Real Dashboard Content */
        <div className="space-y-6 md:space-y-8">
          {/* Quick Stat Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
            {/* Portfolio Value */}
            <div className="glass-card p-4 md:p-6 flex items-start justify-between gap-2">
              <div className="space-y-1 min-w-0">
                <p className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-wider truncate">
                  Portfolio Value
                </p>
                <h3 className="text-lg md:text-2xl font-extrabold text-white truncate">{formatINR(marketValue)}</h3>
                <p className="text-[11px] md:text-xs font-semibold text-indigo-400 flex items-center gap-1">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  Current valuation
                </p>
              </div>
              <div className="p-2 md:p-3 rounded-xl bg-indigo-500/10 text-indigo-400 flex-shrink-0">
                <IndianRupee className="w-5 h-5 md:w-6 md:h-6" />
              </div>
            </div>

            {/* Total Invested */}
            <div className="glass-card p-4 md:p-6 flex items-start justify-between gap-2">
              <div className="space-y-1 min-w-0">
                <p className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-wider truncate">
                  Total Invested
                </p>
                <h3 className="text-lg md:text-2xl font-extrabold text-white truncate">{formatINR(costValue)}</h3>
                <p className="text-[11px] md:text-xs font-semibold text-slate-400">
                  Principal amount
                </p>
              </div>
              <div className="p-2 md:p-3 rounded-xl bg-teal-500/10 text-teal-400 flex-shrink-0">
                <TrendingUp className="w-5 h-5 md:w-6 md:h-6" />
              </div>
            </div>

            {/* Total Gain / Loss */}
            <div className="glass-card p-4 md:p-6 flex items-start justify-between gap-2">
              <div className="space-y-1 min-w-0">
                <p className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-wider truncate">
                  Total Gain / Loss
                </p>
                <h3 className={`text-lg md:text-2xl font-extrabold truncate ${isGainPositive ? 'text-emerald-400' : 'text-red-400'}`}>
                  {formatINR(gain)}
                </h3>
                <p className={`text-[11px] md:text-xs font-semibold ${isGainPositive ? 'text-emerald-400' : 'text-red-400'}`}>
                  {isGainPositive ? '+' : ''}{gainPct.toFixed(2)}% absolute
                </p>
              </div>
              <div className={`p-2 md:p-3 rounded-xl flex-shrink-0 ${isGainPositive ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                <TrendingUp className="w-5 h-5 md:w-6 md:h-6" />
              </div>
            </div>

            {/* Holdings */}
            <div className="glass-card p-4 md:p-6 flex items-start justify-between gap-2">
              <div className="space-y-1 min-w-0">
                <p className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-wider truncate">
                  Holdings
                </p>
                <h3 className="text-lg md:text-2xl font-extrabold text-white truncate">{holdingsCount}</h3>
                <p className="text-[11px] md:text-xs font-semibold text-slate-400 truncate">
                  Active schemes tracking
                </p>
              </div>
              <div className="p-2 md:p-3 rounded-xl bg-violet-500/10 text-violet-400 flex-shrink-0">
                <Layers className="w-5 h-5 md:w-6 md:h-6" />
              </div>
            </div>
          </div>

          {/* Action Row & Mini Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
            {/* Action Buttons Container */}
            <div className="lg:col-span-1 flex flex-col gap-4">
              <div className="glass p-5 md:p-6 rounded-2xl border border-white/5 flex flex-col justify-between h-full space-y-6">
                <div>
                  <h2 className="text-base md:text-lg font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-indigo-400" />
                    Quick Actions
                  </h2>
                  <p className="text-slate-400 text-xs mt-1 leading-relaxed">
                    Compare progress against previous statement dates or view full holdings details.
                  </p>
                </div>
                
                <div className="flex flex-col gap-3">
                  <button
                    onClick={() => navigate(`/report/${latestSnapshot.snapshotId}`)}
                    className="btn-primary w-full flex items-center justify-center gap-2 min-h-[48px] text-sm font-semibold"
                  >
                    <FileText className="w-4.5 h-4.5" />
                    View Latest Report
                  </button>
                  
                  <button
                    onClick={() => navigate('/upload')}
                    className="w-full flex items-center justify-center gap-2 min-h-[48px] rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/5 text-slate-200 transition-colors text-sm font-semibold"
                  >
                    <Upload className="w-4.5 h-4.5" />
                    Upload New CAS
                  </button>
                </div>
              </div>
            </div>

            {/* Mini Area Chart */}
            <div className="lg:col-span-2">
              <div className="glass p-5 md:p-6 rounded-2xl border border-white/5">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h2 className="text-base md:text-lg font-bold text-white">Portfolio Value Trend</h2>
                    <p className="text-slate-400 text-xs">Last 5 snapshots portfolio valuation movement</p>
                  </div>
                  {timeline.length >= 2 && (
                    <button
                      onClick={() => navigate('/analytics')}
                      className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 px-2.5 py-1.5 bg-indigo-500/10 hover:bg-indigo-500/15 border border-indigo-500/25 rounded-lg transition-all"
                    >
                      Full Analytics
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="h-[200px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={miniChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorMvMini" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2}/>
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.02)" vertical={false} />
                      <XAxis 
                        dataKey="reportDate" 
                        tickFormatter={(val) => formatDate(val).split(' ').slice(0, 2).join(' ')} // e.g. "03 Jun"
                        stroke="#64748b" 
                        tickLine={false}
                        axisLine={false}
                        tick={{ fontSize: 9, fontWeight: 500 }}
                        dy={6}
                      />
                      <YAxis 
                        stroke="#64748b" 
                        tickLine={false}
                        axisLine={false}
                        tick={{ fontSize: 9, fontWeight: 500 }}
                        tickFormatter={(val) => `₹${(val / 100000).toFixed(1)}L`}
                      />
                      <Tooltip
                        contentStyle={{
                          background: '#0f172a',
                          border: '1px solid rgba(99,102,241,0.2)',
                          borderRadius: '8px',
                          color: '#fff',
                          fontSize: '11px',
                        }}
                        formatter={(value) => [formatINR(value), 'Market Value']}
                        labelFormatter={(label) => formatDate(label)}
                      />
                      <Area 
                        type="monotone" 
                        dataKey="totalMarketValue" 
                        stroke="#6366f1" 
                        strokeWidth={2}
                        fillOpacity={1} 
                        fill="url(#colorMvMini)" 
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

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
