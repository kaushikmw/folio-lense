import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowRight,
  TrendingUp,
  TrendingDown,
  ShieldAlert,
  RefreshCw,
  Clock,
  Wallet,
  PiggyBank,
  BarChart3,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  Layers,
  Plus,
  Minus,
  Equal,
  Sparkles,
  Upload,
  Calendar,
} from 'lucide-react';
import { fetchProgress } from '../api';
import { formatINR, formatNumber, formatPct, formatDate } from '../utils/format';
import AllocShiftChart from '../components/AllocShiftChart';

// ── Duration helper ──────────────────────────────────────────────
function formatDuration(days) {
  if (days == null) return null;
  if (days < 0) days = Math.abs(days);
  if (days === 0) return 'Same day';
  if (days === 1) return '1 day';
  if (days < 30) return `${days} days`;
  const months = Math.floor(days / 30);
  const remainDays = days % 30;
  if (remainDays === 0) return `${months} month${months > 1 ? 's' : ''}`;
  return `${months} month${months > 1 ? 's' : ''} ${remainDays} day${remainDays > 1 ? 's' : ''}`;
}

// ── Status badge component ───────────────────────────────────────
function StatusBadge({ status }) {
  const config = {
    new: {
      label: 'New',
      cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    },
    exited: {
      label: 'Exited',
      cls: 'bg-red-500/10 text-red-400 border-red-500/20',
    },
    continued: {
      label: 'Continued',
      cls: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
    },
  };
  const c = config[status] || config.continued;
  return (
    <span
      className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${c.cls}`}
    >
      {c.label}
    </span>
  );
}

// ── Scheme type badge ────────────────────────────────────────────
function TypeBadge({ type }) {
  const t = (type || '').toLowerCase().trim();
  let cls = 'bg-slate-500/10 text-slate-400 border-slate-500/20';
  if (t === 'equity') cls = 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20';
  else if (t === 'debt') cls = 'bg-teal-500/10 text-teal-400 border-teal-500/20';
  else if (t === 'hybrid') cls = 'bg-amber-500/10 text-amber-400 border-amber-500/20';
  return (
    <span className={`inline-flex px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${cls}`}>
      {type || 'Other'}
    </span>
  );
}

// ── Main Page ────────────────────────────────────────────────────
export default function ProgressPage() {
  const { id } = useParams();
  const snapshotId = parseInt(id, 10);
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedCards, setExpandedCards] = useState({});
  const [sortConfig, setSortConfig] = useState({ key: null, direction: null });

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchProgress(snapshotId);
      if (res.success) {
        setData(res.data);
      } else {
        throw new Error(res.error || 'Failed to fetch progress data.');
      }
    } catch (err) {
      console.error('Error loading progress:', err);
      setError(err.message || 'An error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isNaN(snapshotId)) {
      loadData();
    } else {
      setError('Invalid snapshot ID.');
      setIsLoading(false);
    }
  }, [snapshotId]);

  // Sorted holding changes
  const sortedHoldings = useMemo(() => {
    if (!data?.holdingChanges) return [];
    let items = [...data.holdingChanges];

    if (sortConfig.key) {
      items.sort((a, b) => {
        const valA = a[sortConfig.key];
        const valB = b[sortConfig.key];
        if (typeof valA === 'string' && typeof valB === 'string') {
          return sortConfig.direction === 'asc'
            ? valA.localeCompare(valB)
            : valB.localeCompare(valA);
        }
        return sortConfig.direction === 'asc'
          ? ((valA ?? 0) - (valB ?? 0))
          : ((valB ?? 0) - (valA ?? 0));
      });
    }
    return items;
  }, [data?.holdingChanges, sortConfig]);

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const toggleCard = (idx) => {
    setExpandedCards((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  // Compute footer summary
  const footerStats = useMemo(() => {
    if (!data?.holdingChanges) return null;
    const newCount = data.holdingChanges.filter((h) => h.status === 'new').length;
    const exitedCount = data.holdingChanges.filter((h) => h.status === 'exited').length;
    const sipTopUps = data.holdingChanges.filter(
      (h) => h.status === 'continued' && (h.costChange || 0) > 0
    ).length;
    return { newCount, exitedCount, sipTopUps };
  }, [data?.holdingChanges]);

  // ── LOADING ────────────────────────────────────────────────────
  if (isLoading) return <ProgressSkeleton />;

  // ── ERROR ──────────────────────────────────────────────────────
  if (error || !data) {
    return (
      <div className="max-w-md mx-auto my-12 px-4 py-8 text-center glass-card border-red-500/20 animate-fade-in">
        <ShieldAlert className="w-16 h-16 text-red-400 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-white mb-2">Failed to Load Progress</h2>
        <p className="text-slate-400 text-sm mb-6">{error || 'Something went wrong.'}</p>
        <div className="flex gap-4 justify-center">
          <button
            onClick={() => navigate('/snapshots')}
            className="px-4 py-2.5 rounded-xl border border-white/10 text-slate-300 hover:text-white transition-colors text-sm font-semibold min-h-[44px]"
          >
            Go Back
          </button>
          <button
            onClick={loadData}
            className="flex items-center gap-2 btn-primary px-4 py-2.5 text-sm min-h-[44px]"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const { currentSnapshot, previousSnapshot, daysElapsed, hasComparison, portfolioSummary, schemeTypeChanges } = data;

  // ── NO COMPARISON (first snapshot) ─────────────────────────────
  if (!hasComparison) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12 animate-fade-in">
        <div className="glass-card p-8 text-center">
          <div className="p-5 rounded-3xl bg-indigo-600/10 border border-indigo-500/15 mx-auto w-fit mb-6">
            <Sparkles className="w-12 h-12 text-indigo-400" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight mb-2 font-display">
            First Snapshot
          </h1>
          <p className="text-slate-400 text-sm mb-2">
            Snapshot from{' '}
            <span className="text-white font-semibold">{formatDate(currentSnapshot.reportDate)}</span>
          </p>
          <p className="text-slate-500 text-xs max-w-xs mx-auto mb-8 leading-relaxed">
            Upload another CAS statement to see how your portfolio changed — new investments,
            redemptions, NAV gains, and allocation shifts will appear here automatically.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => navigate('/upload')}
              className="btn-primary flex items-center justify-center gap-2 min-h-[48px] px-6"
            >
              <Upload className="w-4 h-4" />
              Upload Next CAS
            </button>
            <button
              onClick={() => navigate(`/report/${snapshotId}`)}
              className="px-5 py-3 rounded-xl border border-white/10 text-slate-300 hover:text-white transition-colors text-sm font-semibold min-h-[48px]"
            >
              View Full Report
            </button>
          </div>
        </div>
      </div>
    );
  }

  const ps = portfolioSummary;
  const holdingsCountDiff =
    (data.holdingChanges?.filter((h) => h.status !== 'exited').length || 0) -
    (data.holdingChanges?.filter((h) => h.status !== 'new').length || 0);

  return (
    <div className="max-w-7xl mx-auto px-4 py-4 md:py-8 space-y-6 sm:space-y-8 animate-fade-in font-sans pb-24 md:pb-8">

      {/* ── SECTION 1: Period Header ─────────────────────────────── */}
      <div className="glass-card p-5 sm:p-6 border-indigo-500/10">
        <nav className="text-xs font-medium text-slate-400 flex items-center gap-2 mb-4">
          <Link to="/snapshots" className="hover:text-indigo-400 transition-colors py-1">
            Snapshots
          </Link>
          <span className="text-slate-600">/</span>
          <span className="text-white font-semibold">Progress Report</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight font-display flex flex-wrap items-center gap-2">
              <Calendar className="w-5 h-5 text-indigo-400 shrink-0" />
              <span>{formatDate(previousSnapshot?.reportDate)}</span>
              <ArrowRight className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>{formatDate(currentSnapshot.reportDate)}</span>
            </h1>
            <p className="text-sm text-slate-400 mt-1 font-display">
              {currentSnapshot.investorName}
            </p>
          </div>
          {daysElapsed != null && (
            <div className="flex items-center gap-2 shrink-0">
              <Clock className="w-4 h-4 text-indigo-400" />
              <span className="text-xs font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-3 py-1.5 rounded-full">
                {formatDuration(daysElapsed)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ── SECTION 2: Portfolio Movement Cards ──────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Portfolio Value */}
        <MovementCard
          label="Portfolio Value"
          icon={<Wallet className="w-4 h-4" />}
          prevValue={ps.previousTotalValue}
          currValue={ps.currentTotalValue}
          changeValue={ps.valueChange}
          changePct={ps.valueChangePct}
        />

        {/* New Investment */}
        <div className="glass-card p-4 sm:p-5 bg-gradient-to-br from-slate-900/50 to-slate-950/20">
          <div className="flex items-center gap-2 mb-2">
            <PiggyBank className="w-4 h-4 text-indigo-400" />
            <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider font-display">
              Net New Investment
            </p>
          </div>
          <h2
            className={`text-lg sm:text-2xl font-black font-display mt-1 ${
              ps.newInvestment >= 0 ? 'text-indigo-400' : 'text-amber-400'
            }`}
          >
            {ps.newInvestment >= 0 ? '+' : ''}
            {formatINR(ps.newInvestment)}
          </h2>
          <p className="text-[10px] text-slate-500 mt-1">
            Additional capital deployed this period
          </p>
        </div>

        {/* Unrealised Gain */}
        <MovementCard
          label="Unrealised Gain"
          icon={<TrendingUp className="w-4 h-4" />}
          prevValue={ps.previousTotalGain}
          currValue={ps.currentTotalGain}
          changeValue={ps.gainChange}
          changePct={null}
        />

        {/* Active Holdings */}
        <div className="glass-card p-4 sm:p-5 bg-gradient-to-br from-slate-900/50 to-slate-950/20">
          <div className="flex items-center gap-2 mb-2">
            <Layers className="w-4 h-4 text-indigo-400" />
            <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider font-display">
              Active Holdings
            </p>
          </div>
          <h2 className="text-lg sm:text-2xl font-black text-white font-display mt-1">
            {data.holdingChanges.filter((h) => h.status !== 'exited').length}{' '}
            <span className="text-sm font-semibold text-slate-400">funds</span>
          </h2>
          {holdingsCountDiff !== 0 && (
            <p
              className={`text-xs font-bold mt-1 ${
                holdingsCountDiff > 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {holdingsCountDiff > 0 ? '+' : ''}
              {holdingsCountDiff} from last period
            </p>
          )}
        </div>
      </div>

      {/* ── SECTION 3: Allocation Shift Chart ───────────────────── */}
      <div className="glass-card p-5 sm:p-6 border-indigo-500/10">
        <h3 className="text-base sm:text-lg font-bold text-white mb-6 font-display flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-indigo-400" />
          Allocation Shift
        </h3>
        <AllocShiftChart data={schemeTypeChanges} />
      </div>

      {/* ── SECTION 4: Holdings Change Table ─────────────────────── */}
      <div className="glass-card p-5 sm:p-6 space-y-6">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-white font-display flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-400" />
            Holdings Changes ({sortedHoldings.length})
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Fund-level movement between the two snapshots
          </p>
        </div>

        {sortedHoldings.length === 0 ? (
          <div className="text-center py-12 text-slate-400 text-sm font-sans">
            No holdings to compare
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto border border-white/5 rounded-2xl">
              <table className="w-full text-left text-sm font-sans border-collapse">
                <thead>
                  <tr className="bg-slate-900/60 text-slate-300 font-semibold border-b border-white/10">
                    <th className="py-4 px-4">Status</th>
                    <th
                      className="py-4 px-4 cursor-pointer hover:bg-slate-800/40 select-none transition-colors"
                      onClick={() => handleSort('schemeName')}
                    >
                      <div className="flex items-center gap-1.5">
                        Scheme Name <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th className="py-4 px-4">Type</th>
                    <th className="py-4 px-4 text-right">Value Before</th>
                    <th className="py-4 px-4 text-right">Value After</th>
                    <th
                      className="py-4 px-4 text-right cursor-pointer hover:bg-slate-800/40 select-none transition-colors"
                      onClick={() => handleSort('valueChange')}
                    >
                      <div className="flex items-center gap-1.5 justify-end">
                        Change ₹ <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th
                      className="py-4 px-4 text-right cursor-pointer hover:bg-slate-800/40 select-none transition-colors"
                      onClick={() => handleSort('valueChangePct')}
                    >
                      <div className="flex items-center gap-1.5 justify-end">
                        Change % <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {sortedHoldings.map((h, i) => {
                    const borderClass =
                      h.status === 'new'
                        ? 'border-l-2 border-l-emerald-500'
                        : h.status === 'exited'
                        ? 'border-l-2 border-l-red-500'
                        : '';
                    const isPositive = (h.valueChange ?? 0) >= 0;

                    return (
                      <tr
                        key={i}
                        className={`hover:bg-slate-900/35 transition-colors duration-200 ${borderClass}`}
                      >
                        <td className="py-3.5 px-4">
                          <StatusBadge status={h.status} />
                        </td>
                        <td
                          className="py-3.5 px-4 font-medium text-white max-w-[260px] truncate"
                          title={h.schemeName}
                        >
                          {h.schemeName}
                          <span className="block text-[10px] text-slate-500 truncate">{h.amcName}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <TypeBadge type={h.schemeType} />
                        </td>
                        <td className="py-3.5 px-4 text-right text-slate-400 font-mono text-xs">
                          {h.previousValue != null ? formatINR(h.previousValue) : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-right text-white font-mono text-xs">
                          {h.status === 'exited' ? (
                            <span className="text-red-400 font-semibold text-[11px]">
                              Fully Exited
                            </span>
                          ) : (
                            formatINR(h.currentValue)
                          )}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right font-bold font-mono text-xs ${
                            h.status === 'exited'
                              ? 'text-red-400'
                              : isPositive
                              ? 'text-emerald-400'
                              : 'text-red-400'
                          }`}
                        >
                          {h.valueChange != null
                            ? `${h.valueChange >= 0 ? '+' : ''}${formatINR(h.valueChange)}`
                            : '—'}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right font-black font-mono text-xs ${
                            h.status === 'exited'
                              ? 'text-red-400'
                              : isPositive
                              ? 'text-emerald-400'
                              : 'text-red-400'
                          }`}
                        >
                          {h.valueChangePct != null ? formatPct(h.valueChangePct) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="block md:hidden space-y-3">
              {sortedHoldings.map((h, i) => {
                const isExpanded = !!expandedCards[i];
                const isPositive = (h.valueChange ?? 0) >= 0;
                const borderClass =
                  h.status === 'new'
                    ? 'border-l-2 border-l-emerald-500'
                    : h.status === 'exited'
                    ? 'border-l-2 border-l-red-500'
                    : '';

                return (
                  <div
                    key={i}
                    className={`glass-card overflow-hidden transition-all duration-300 border-white/5 bg-slate-900/20 ${borderClass}`}
                  >
                    <div
                      onClick={() => toggleCard(i)}
                      className="w-full flex justify-between items-center text-left py-3 px-4 min-h-[48px] cursor-pointer hover:bg-slate-800/20 active:bg-slate-800/30 transition-all select-none"
                    >
                      <div className="max-w-[55%]">
                        <p className="text-xs font-semibold text-white truncate">{h.schemeName}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <StatusBadge status={h.status} />
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          {h.status === 'exited' ? (
                            <p className="text-xs font-bold text-red-400">Exited</p>
                          ) : (
                            <>
                              <p className="text-xs font-bold text-slate-200">
                                {formatINR(h.currentValue).split('.')[0]}
                              </p>
                              {h.valueChange != null && (
                                <p
                                  className={`text-[10px] font-bold mt-0.5 ${
                                    isPositive ? 'text-emerald-400' : 'text-red-400'
                                  }`}
                                >
                                  {h.valueChange >= 0 ? '+' : ''}
                                  {formatINR(h.valueChange).split('.')[0]}
                                </p>
                              )}
                            </>
                          )}
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="px-4 pb-4 pt-2 border-t border-white/5 bg-slate-950/20 space-y-3 font-sans text-xs text-slate-400 animate-slide-down">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 font-display block">
                              Previous Units
                            </span>
                            <span className="font-mono text-slate-200 text-xs block mt-0.5">
                              {h.previousUnits != null ? formatNumber(h.previousUnits, 3) : '—'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 font-display block">
                              Current Units
                            </span>
                            <span className="font-mono text-slate-200 text-xs block mt-0.5">
                              {h.currentUnits != null ? formatNumber(h.currentUnits, 3) : '—'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 font-display block">
                              Value Before
                            </span>
                            <span className="font-mono text-slate-200 text-xs block mt-0.5">
                              {h.previousValue != null ? formatINR(h.previousValue) : '—'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 font-display block">
                              Value After
                            </span>
                            <span className="font-mono text-slate-200 text-xs block mt-0.5">
                              {h.currentValue != null ? formatINR(h.currentValue) : '—'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 font-display block">
                              Cost Change
                            </span>
                            <span
                              className={`font-mono text-xs font-bold block mt-0.5 ${
                                (h.costChange ?? 0) >= 0 ? 'text-indigo-400' : 'text-amber-400'
                              }`}
                            >
                              {h.costChange != null
                                ? `${h.costChange >= 0 ? '+' : ''}${formatINR(h.costChange)}`
                                : '—'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 font-display block">
                              Type
                            </span>
                            <div className="mt-1">
                              <TypeBadge type={h.schemeType} />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* ── SECTION 5: Summary Footer ────────────────────────────── */}
      {footerStats && (
        <div className="glass-card p-4 sm:p-5 border-indigo-500/10">
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6 text-xs sm:text-sm font-sans">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                <Plus className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <span className="text-slate-300">
                <span className="font-bold text-white">{footerStats.newCount}</span> new
                investment{footerStats.newCount !== 1 ? 's' : ''}
              </span>
            </div>

            <div className="w-px h-4 bg-slate-700 hidden sm:block" />

            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                <Minus className="w-3.5 h-3.5 text-red-400" />
              </div>
              <span className="text-slate-300">
                <span className="font-bold text-white">{footerStats.exitedCount}</span>{' '}
                redemption{footerStats.exitedCount !== 1 ? 's' : ''}
              </span>
            </div>

            <div className="w-px h-4 bg-slate-700 hidden sm:block" />

            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
                <Equal className="w-3.5 h-3.5 text-indigo-400" />
              </div>
              <span className="text-slate-300">
                <span className="font-bold text-white">{footerStats.sipTopUps}</span> SIP
                top-up{footerStats.sipTopUps !== 1 ? 's' : ''} this period
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Movement Card Sub-component ─────────────────────────────────
function MovementCard({ label, icon, prevValue, currValue, changeValue, changePct }) {
  const isPositive = (changeValue ?? 0) >= 0;
  const colorClass = isPositive ? 'text-emerald-400' : 'text-red-400';

  return (
    <div className="glass-card p-4 sm:p-5 bg-gradient-to-br from-slate-900/50 to-slate-950/20">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-indigo-400">{icon}</span>
        <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider font-display">
          {label}
        </p>
      </div>
      <h2 className="text-lg sm:text-2xl font-black text-white font-display mt-1">
        {formatINR(currValue)}
      </h2>
      <div className="flex flex-col gap-0.5 mt-1.5">
        <p className="text-[10px] text-slate-500">
          was {formatINR(prevValue)}
        </p>
        <p className={`text-xs font-bold ${colorClass}`}>
          {changeValue >= 0 ? '+' : ''}
          {formatINR(changeValue)}
          {changePct != null && ` (${formatPct(changePct)})`}
        </p>
      </div>
    </div>
  );
}

// ── Skeleton ─────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="glass-card p-4 sm:p-5 animate-pulse bg-slate-900/30">
      <div className="h-3 bg-slate-800 rounded w-1/2 mb-3" />
      <div className="h-7 bg-slate-800 rounded w-3/4 mb-2" />
      <div className="h-3 bg-slate-800 rounded w-1/3" />
    </div>
  );
}

function ProgressSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-4 md:py-8 space-y-6 sm:space-y-8 animate-pulse font-sans">
      {/* Header */}
      <div className="glass-card p-6 bg-slate-900/30">
        <div className="h-4 bg-slate-800 rounded w-1/4 mb-4" />
        <div className="h-8 bg-slate-800 rounded w-2/3" />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>

      {/* Chart */}
      <div className="glass-card p-6 h-[320px] bg-slate-900/30" />

      {/* Holdings */}
      <div className="glass-card p-6 space-y-4 bg-slate-900/30">
        <div className="h-5 bg-slate-800 rounded w-1/4" />
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-14 bg-slate-800 rounded w-full" />
        ))}
      </div>
    </div>
  );
}
