import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  ArrowLeft, 
  Download, 
  Search, 
  ChevronDown, 
  ChevronUp, 
  ArrowUpDown,
  TrendingUp, 
  TrendingDown, 
  ShieldAlert, 
  RefreshCw,
  Info,
  Calendar,
  User,
  Hash,
  Database,
  Building
} from 'lucide-react';
import { fetchReportSummary, fetchReportHoldings, updateReportNav } from '../api';
import { formatINR, formatNumber, formatPct, formatDate } from '../utils/format';
import Toast from '../components/Toast';
import AllocationChart from '../components/AllocationChart';

export default function ReportPage() {
  const { id } = useParams();
  const snapshotId = parseInt(id, 10);
  const navigate = useNavigate();

  // Local State
  const [summary, setSummary] = useState(null);
  const [holdings, setHoldings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCardIds, setExpandedCardIds] = useState({});
  const [sortConfig, setSortConfig] = useState({ key: 'marketValue', direction: 'desc' });
  const [isUpdatingNav, setIsUpdatingNav] = useState(false);
  const [toast, setToast] = useState(null);

  // Fetch Data
  const loadReportData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [summaryRes, holdingsRes] = await Promise.all([
        fetchReportSummary(snapshotId),
        fetchReportHoldings(snapshotId)
      ]);
      
      if (summaryRes.success && holdingsRes.success) {
        setSummary(summaryRes.data);
        setHoldings(holdingsRes.data);
      } else {
        throw new Error(summaryRes.error || holdingsRes.error || 'Failed to fetch report data.');
      }
    } catch (err) {
      console.error('Error loading report:', err);
      setError(err.message || 'An error occurred while loading the report.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isNaN(snapshotId)) {
      loadReportData();
    } else {
      setError('Invalid snapshot ID.');
      setIsLoading(false);
    }
  }, [snapshotId]);

  // Export JSON handler (calls server export endpoint, falls back to client JSON download)
  const handleDownloadJson = async () => {
    if (!summary || holdings.length === 0) return;
    
    try {
      const token = localStorage.getItem('foliolens_token');
      const apiBaseUrl = import.meta.env.VITE_API_URL || '';
      const res = await fetch(`${apiBaseUrl}/api/report/${snapshotId}/export`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `portfolio_report_${snapshotId}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
      }
      throw new Error('Endpoint not available');
    } catch {
      // Fallback client-side generation
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(
        JSON.stringify({ 
          meta: {
            exporter: 'FolioLens Client Fallback Export',
            exportDate: new Date().toISOString(),
            snapshotId,
          },
          summary, 
          holdings 
        }, null, 2)
      );
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `portfolio_report_${snapshotId}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    }
  };

  // Update NAV handler (calls backend to fetch latest NAVs and create a new snapshot)
  const handleUpdateNav = async () => {
    if (isUpdatingNav) return;
    setIsUpdatingNav(true);
    setToast(null);
    try {
      const res = await updateReportNav(snapshotId);
      if (res.success && res.data?.newSnapshotId) {
        setToast({ message: 'NAV updated successfully! Creating new snapshot...', type: 'success' });
        setTimeout(() => {
          navigate(`/report/${res.data.newSnapshotId}`);
        }, 1200);
      } else {
        throw new Error(res.error || 'Failed to update NAV.');
      }
    } catch (err) {
      console.error('Error updating NAV:', err);
      setToast({ message: err.message || 'An error occurred while updating NAV.', type: 'error' });
    } finally {
      setIsUpdatingNav(false);
    }
  };

  // Toggle Card Expansion (Mobile layout)
  const toggleCard = (id) => {
    setExpandedCardIds(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // Table Sort Handler
  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  // Filter holdings client-side by Scheme Name or AMC Name
  const filteredHoldings = useMemo(() => {
    return holdings.filter(h => 
      (h.schemeName || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
      (h.amcName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (h.folioNumber || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (h.isin || '').toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [holdings, searchQuery]);

  // Sort filtered holdings
  const sortedHoldings = useMemo(() => {
    let items = [...filteredHoldings];
    if (sortConfig.key) {
      items.sort((a, b) => {
        const valA = a[sortConfig.key];
        const valB = b[sortConfig.key];

        if (typeof valA === 'string') {
          return sortConfig.direction === 'asc'
            ? valA.localeCompare(valB)
            : valB.localeCompare(valA);
        } else {
          // Numbers sorting
          return sortConfig.direction === 'asc'
            ? (valA || 0) - (valB || 0)
            : (valB || 0) - (valA || 0);
        }
      });
    }
    return items;
  }, [filteredHoldings, sortConfig]);

  // Type badge styling helper
  const getTypeBadgeClass = (type) => {
    const t = (type || '').toLowerCase().trim();
    if (t === 'equity') return 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20';
    if (t === 'debt') return 'bg-teal-500/10 text-teal-400 border border-teal-500/20';
    if (t === 'hybrid') return 'bg-amber-500/10 text-amber-400 border border-amber-500/20';
    return 'bg-slate-500/10 text-slate-400 border border-slate-500/20';
  };

  // Render Skeletons during load
  if (isLoading) {
    return <ReportSkeleton />;
  }

  // Render Error Block
  if (error || !summary) {
    return (
      <div className="max-w-md mx-auto my-12 px-4 py-8 text-center glass-card border-red-500/20 animate-fade-in">
        <ShieldAlert className="w-16 h-16 text-red-400 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-white mb-2">Failed to Load Report</h2>
        <p className="text-slate-400 text-sm mb-6">{error || 'Something went wrong while retrieving your report details.'}</p>
        <div className="flex gap-4 justify-center">
          <button
            onClick={() => navigate('/snapshots')}
            className="px-4 py-2.5 rounded-xl border border-white/10 text-slate-300 hover:text-white transition-colors text-sm font-semibold min-h-[44px]"
          >
            Go Back
          </button>
          <button
            onClick={loadReportData}
            className="flex items-center gap-2 btn-primary px-4 py-2.5 text-sm min-h-[44px]"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Find CAMS and KFINTECH values
  const camsData = summary.byRegistrar.find(r => r.registrar === 'CAMS') || { registrar: 'CAMS', marketValue: 0, count: 0 };
  const kfinData = summary.byRegistrar.find(r => r.registrar === 'KFINTECH') || { registrar: 'KFINTECH', marketValue: 0, count: 0 };

  return (
    <div className="max-w-7xl mx-auto px-4 py-4 md:py-8 space-y-6 sm:space-y-8 animate-fade-in font-sans pb-24 md:pb-8">
      
      {/* Breadcrumb Navigation & Download */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <nav className="text-sm font-medium text-slate-400 flex items-center gap-2">
          <Link to="/snapshots" className="hover:text-indigo-400 transition-colors py-1">Snapshots</Link>
          <span className="text-slate-600">/</span>
          <span className="text-white font-semibold">{formatDate(summary.reportDate)}</span>
        </nav>
        
        <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          <button
            onClick={handleUpdateNav}
            disabled={isUpdatingNav}
            className="flex items-center justify-center gap-2 bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-400 border border-emerald-500/20 hover:border-emerald-500/30 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-300 min-h-[44px] w-full sm:w-auto disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isUpdatingNav ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
                Updating NAV...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4 text-emerald-400" />
                Update NAV
              </>
            )}
          </button>

          <button
            onClick={handleDownloadJson}
            className="flex items-center justify-center gap-2 bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-400 border border-indigo-500/20 hover:border-indigo-500/30 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-300 min-h-[44px] w-full sm:w-auto"
          >
            <Download className="w-4 h-4" />
            Download JSON
          </button>
        </div>
      </div>

      {/* Report Header Banner */}
      <div className="glass-card p-6 border-indigo-500/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 mb-2">
            <Calendar className="w-3.5 h-3.5" />
            Portfolio as on {formatDate(summary.reportDate)}
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight font-display flex items-center gap-2">
            <User className="w-5 h-5 text-indigo-400 shrink-0" />
            {summary.investorName}
          </h1>
        </div>
        <div className="text-slate-400 text-xs font-mono shrink-0">
          Snapshot ID: #{summary.snapshotId}
        </div>
      </div>

      {/* 4 Stat Cards Grid (2x2 on mobile, 4x1 on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Market Value */}
        <div className="glass-card p-4 sm:p-5 bg-gradient-to-br from-slate-900/50 to-indigo-950/20">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider font-display">Total Market Value</p>
          <h2 className="text-lg sm:text-2xl font-black text-white font-display mt-2">{formatINR(summary.totalMarketValue)}</h2>
        </div>

        {/* Invested Value */}
        <div className="glass-card p-4 sm:p-5 bg-gradient-to-br from-slate-900/50 to-slate-950/20">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider font-display">Total Invested</p>
          <h2 className="text-lg sm:text-2xl font-black text-slate-200 font-display mt-2">{formatINR(summary.totalCostValue)}</h2>
        </div>

        {/* Gain Amount */}
        <div className="glass-card p-4 sm:p-5 bg-gradient-to-br from-slate-900/50 to-slate-950/20">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider font-display">Total Gain / Loss</p>
          <div className="flex items-center gap-1.5 mt-2">
            {summary.totalGain >= 0 ? (
              <TrendingUp className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <TrendingDown className="w-5 h-5 text-red-400 shrink-0" />
            )}
            <h2 className={`text-lg sm:text-2xl font-black font-display ${summary.totalGain >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {formatINR(summary.totalGain)}
            </h2>
          </div>
        </div>

        {/* Gain Percent */}
        <div className="glass-card p-4 sm:p-5 bg-gradient-to-br from-slate-900/50 to-slate-950/20">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider font-display">Absolute Return</p>
          <h2 className={`text-lg sm:text-2xl font-black font-display mt-2 ${summary.totalGainPct >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {formatPct(summary.totalGainPct)}
          </h2>
        </div>
      </div>

      {/* Asset Allocation & Registrar Breakdown Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Donut Chart (Allocation) */}
        <div className="lg:col-span-2 glass-card p-5 sm:p-6 border-indigo-500/10">
          <h3 className="text-base sm:text-lg font-bold text-white mb-6 font-display flex items-center gap-2">
            <Info className="w-4 h-4 text-indigo-400" />
            Asset Allocation
          </h3>
          <AllocationChart data={summary.bySchemeType} totalMarketValue={summary.totalMarketValue} />
        </div>

        {/* Registrar Distribution Cards */}
        <div className="glass-card p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white mb-6 font-display flex items-center gap-2">
              <Database className="w-4 h-4 text-indigo-400" />
              Registrar Split
            </h3>
            <div className="space-y-4">
              {/* CAMS Card */}
              <div className="p-4 rounded-xl bg-slate-900/40 hover:bg-slate-900/60 transition-all border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 shadow-md shadow-indigo-500/20" />
                  <div>
                    <p className="text-sm font-bold text-white font-display">CAMS</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {camsData.count} {camsData.count === 1 ? 'holding' : 'holdings'}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-extrabold text-white">{formatINR(camsData.marketValue)}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5 font-medium">
                    {summary.totalMarketValue > 0 ? ((camsData.marketValue / summary.totalMarketValue) * 100).toFixed(1) : 0}%
                  </p>
                </div>
              </div>

              {/* KFINTECH Card */}
              <div className="p-4 rounded-xl bg-slate-900/40 hover:bg-slate-900/60 transition-all border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-teal-500 shadow-md shadow-teal-500/20" />
                  <div>
                    <p className="text-sm font-bold text-white font-display">KFINTECH</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {kfinData.count} {kfinData.count === 1 ? 'holding' : 'holdings'}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-extrabold text-white">{formatINR(kfinData.marketValue)}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5 font-medium">
                    {summary.totalMarketValue > 0 ? ((kfinData.marketValue / summary.totalMarketValue) * 100).toFixed(1) : 0}%
                  </p>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-6 p-3 rounded-xl bg-slate-950/40 border border-white/5 text-[11px] text-slate-400 flex gap-2">
            <Info className="w-4 h-4 text-indigo-400 shrink-0" />
            <span>Valuations are updated according to NAV prices parsed directly from the CAS statement.</span>
          </div>
        </div>
      </div>

      {/* Holdings List Section */}
      <div className="glass-card p-5 sm:p-6 space-y-6">
        
        {/* Search and Metadata */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white font-display flex items-center gap-2">
              <Building className="w-4 h-4 text-indigo-400" />
              All Holdings ({sortedHoldings.length})
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">List of mutual fund holdings matching your search</p>
          </div>
          
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search scheme, AMC, folio, or ISIN..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input-field pl-10 pr-4 text-sm font-sans min-h-[44px]"
            />
          </div>
        </div>

        {/* Empty state for search filter */}
        {sortedHoldings.length === 0 ? (
          <div className="text-center py-12 text-slate-400 font-sans">
            <p className="text-base font-semibold mb-1">No holdings found</p>
            <p className="text-xs text-slate-500">Try searching with a different scheme name or AMC keyword</p>
          </div>
        ) : (
          <>
            {/* Desktop Table Layout (hidden on mobile < 768px) */}
            <div className="hidden md:block overflow-x-auto border border-white/5 rounded-2xl">
              <table className="w-full text-left text-sm font-sans border-collapse">
                <thead>
                  <tr className="bg-slate-900/60 text-slate-300 font-semibold border-b border-white/10">
                    <th className="py-4 px-4 cursor-pointer hover:bg-slate-800/40 select-none transition-colors" onClick={() => handleSort('schemeName')}>
                      <div className="flex items-center gap-1.5">
                        Scheme Name
                        <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th className="py-4 px-4 cursor-pointer hover:bg-slate-800/40 select-none transition-colors" onClick={() => handleSort('amcName')}>
                      <div className="flex items-center gap-1.5">
                        AMC Name
                        <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th className="py-4 px-4">Type</th>
                    <th className="py-4 px-4 text-right">Units</th>
                    <th className="py-4 px-4 text-right">NAV</th>
                    <th className="py-4 px-4 text-right cursor-pointer hover:bg-slate-800/40 select-none transition-colors" onClick={() => handleSort('marketValue')}>
                      <div className="flex items-center gap-1.5 justify-end">
                        Market Value
                        <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th className="py-4 px-4 text-right">Cost Value</th>
                    <th className="py-4 px-4 text-right cursor-pointer hover:bg-slate-800/40 select-none transition-colors" onClick={() => handleSort('gain')}>
                      <div className="flex items-center gap-1.5 justify-end">
                        Gain / Loss
                        <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                    <th className="py-4 px-4 text-right cursor-pointer hover:bg-slate-800/40 select-none transition-colors" onClick={() => handleSort('gainPct')}>
                      <div className="flex items-center gap-1.5 justify-end">
                        Gain %
                        <ArrowUpDown className="w-3.5 h-3.5" />
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {sortedHoldings.map((h, i) => {
                    const isPositive = h.gain >= 0;
                    return (
                      <tr 
                        key={h.id || i}
                        className="hover:bg-slate-900/35 transition-colors duration-200"
                      >
                        <td className="py-3.5 px-4 font-medium text-white max-w-[320px]" title={h.schemeName}>
                          <div className="truncate font-semibold text-white">{h.schemeName}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] text-slate-400 font-mono">
                            {h.folioNumber && (
                              <span className="bg-slate-800/60 px-1.5 py-0.5 rounded border border-white/5" title="Folio Number">
                                Folio: {h.folioNumber}
                              </span>
                            )}
                            {h.isin && (
                              <span className="bg-slate-800/60 px-1.5 py-0.5 rounded border border-white/5" title="ISIN">
                                ISIN: {h.isin}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-400 text-xs truncate max-w-[150px]" title={h.amcName}>
                          {h.amcName}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${getTypeBadgeClass(h.schemeType)}`}>
                            {h.schemeType}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right text-slate-300 font-mono text-xs">
                          {formatNumber(h.closingUnits, 3)}
                        </td>
                        <td className="py-3.5 px-4 text-right text-slate-300 font-mono text-xs">
                          <div>{formatINR(h.navPrice)}</div>
                          <div className="text-[9px] text-slate-500 mt-0.5">{formatDate(h.navDate)}</div>
                        </td>
                        <td className="py-3.5 px-4 text-right text-white font-bold font-mono text-xs">
                          {formatINR(h.marketValue)}
                        </td>
                        <td className="py-3.5 px-4 text-right text-slate-400 font-mono text-xs">
                          {formatINR(h.costValue)}
                        </td>
                        <td className={`py-3.5 px-4 text-right font-bold font-mono text-xs ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>
                          {formatINR(h.gain)}
                        </td>
                        <td className={`py-3.5 px-4 text-right font-black font-mono text-xs ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>
                          {formatPct(h.gainPct)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile List Layout (hidden on desktop >= 768px) */}
            <div className="block md:hidden space-y-3">
              {sortedHoldings.map((h, i) => {
                const isExpanded = !!expandedCardIds[h.id];
                const isPositive = h.gain >= 0;
                
                return (
                  <div
                    key={h.id || i}
                    className="glass-card overflow-hidden transition-all duration-300 border-white/5 bg-slate-900/20"
                  >
                    {/* Collapsible Card Header (tap target minimum 48px high) */}
                    <div
                      onClick={() => toggleCard(h.id)}
                      className="w-full flex justify-between items-center text-left py-3 px-4 min-h-[48px] cursor-pointer hover:bg-slate-800/20 active:bg-slate-800/30 transition-all select-none"
                    >
                      <div className="max-w-[65%]">
                        <p className="text-xs font-semibold text-white truncate" title={h.schemeName}>
                          {h.schemeName}
                        </p>
                        <p className="text-[10px] text-slate-500 truncate mt-0.5">{h.amcName}</p>
                      </div>
                      
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <p className="text-xs font-bold text-slate-200">{formatINR(h.marketValue).split('.')[0]}</p>
                          <p className={`text-[10px] font-bold mt-0.5 ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>
                            {formatPct(h.gainPct)}
                          </p>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </div>

                    {/* Collapsible Details Row */}
                    {isExpanded && (
                      <div className="px-4 pb-4 pt-2 border-t border-white/5 bg-slate-950/20 space-y-3 font-sans text-xs text-slate-400 animate-slide-down">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 font-display block">Closing Units</span>
                            <span className="font-mono text-slate-200 text-xs font-medium block mt-0.5">
                              {formatNumber(h.closingUnits, 3)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 font-display block">NAV Price</span>
                            <span className="font-mono text-slate-200 text-xs font-medium block mt-0.5">
                              {formatINR(h.navPrice)}
                              <span className="text-[9px] text-slate-500 block sm:inline sm:ml-1 font-sans">
                                ({formatDate(h.navDate)})
                              </span>
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 font-display block">Cost Value (Invested)</span>
                            <span className="font-mono text-slate-200 text-xs font-medium block mt-0.5">
                              {formatINR(h.costValue)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 font-display block">Total Gain / Loss</span>
                            <span className={`font-mono text-xs font-bold block mt-0.5 ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>
                              {formatINR(h.gain)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 font-display block">Scheme Type</span>
                            <span className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider mt-1 ${getTypeBadgeClass(h.schemeType)}`}>
                              {h.schemeType}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 font-display block">ISIN</span>
                            <span className="text-slate-300 block mt-0.5 truncate text-[10px] font-mono">
                              {h.isin || '—'}
                            </span>
                          </div>
                        </div>
                        {h.folioNumber && (
                          <div className="pt-1.5 border-t border-white/5 flex items-center gap-1.5 text-[10px] text-slate-400">
                            <Hash className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                            <span>Folio: <span className="font-mono text-slate-200">{h.folioNumber}</span></span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Toast notifications */}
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

// SKELETON COMPONENT
function SkeletonStatCard() {
  return (
    <div className="glass-card p-4 sm:p-5 animate-pulse bg-slate-900/30">
      <div className="h-3 bg-slate-800 rounded w-1/2 mb-3"></div>
      <div className="h-7 bg-slate-800 rounded w-3/4"></div>
    </div>
  );
}

function ReportSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-4 md:py-8 space-y-6 sm:space-y-8 animate-pulse font-sans">
      {/* Breadcrumb skeleton */}
      <div className="h-4 bg-slate-800 rounded w-1/4 mb-4"></div>
      
      {/* Header skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-2 w-1/2">
          <div className="h-4 bg-slate-800 rounded w-1/3"></div>
          <div className="h-8 bg-slate-800 rounded w-2/3"></div>
        </div>
        <div className="h-10 bg-slate-800 rounded w-28 shrink-0"></div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SkeletonStatCard />
        <SkeletonStatCard />
        <SkeletonStatCard />
        <SkeletonStatCard />
      </div>

      {/* Allocation & Registrar Split Skeletons */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card p-6 h-[280px] bg-slate-900/30"></div>
        <div className="glass-card p-6 h-[280px] bg-slate-900/30"></div>
      </div>

      {/* Holdings skeleton */}
      <div className="glass-card p-6 space-y-5 bg-slate-900/30">
        <div className="h-5 bg-slate-800 rounded w-1/4"></div>
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-14 bg-slate-800 rounded w-full"></div>
          ))}
        </div>
      </div>
    </div>
  );
}
