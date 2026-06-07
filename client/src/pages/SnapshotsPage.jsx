import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, FileText, Calendar, Layers, IndianRupee,
  Upload, TrendingUp, Loader2, AlertTriangle, Download, Trash2
} from 'lucide-react';
import useSnapshotStore from '../store/snapshotStore';
import { exportAllSnapshots, deleteSnapshot } from '../api';
import Toast from '../components/Toast';

// ── Formatters ─────────────────────────────────────────────────────
const fmtCurrency = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(
    Number(value) || 0,
  );

const fmtDate = (dateStr) => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const fmtDateTime = (ts) => {
  if (!ts) return '—';
  const d = new Date(ts);
  return d.toLocaleString('en-IN', {
    day:    '2-digit',
    month:  'short',
    year:   'numeric',
    hour:   '2-digit',
    minute: '2-digit',
  });
};

// ── Snapshot Card ──────────────────────────────────────────────────
function SnapshotCard({ snapshot, isLatest, onViewReport, onCompare, onDelete }) {
  // All real CAS PDFs from CAMS+KFINTECH joint report contain both registrars.
  // We can't reliably detect from filename alone, so always show "CAMS+KFINTECH"
  // until the holdings aggregate is available in a future API response.
  const badge = 'CAMS+KFINTECH';

  return (
    <div className="glass-card p-5 md:p-6 relative overflow-hidden group">
      {/* Latest ribbon and Delete button */}
      <div className="absolute top-3 right-3 flex items-center gap-2 z-10">
        {isLatest && (
          <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 uppercase tracking-wider">
            Latest
          </span>
        )}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-all duration-200 min-h-[36px] min-w-[36px] flex items-center justify-center"
          title="Delete Snapshot"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Header row */}
      <div className="flex items-start gap-3 mb-4 pr-14">
        <div className="p-2.5 rounded-xl bg-indigo-600/15 text-indigo-400 flex-shrink-0">
          <FileText className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="font-bold text-white text-base truncate">
            {snapshot.investorName || 'Portfolio Snapshot'}
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              {badge}
            </span>
          </div>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="bg-slate-900/40 rounded-xl p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <Calendar className="w-3.5 h-3.5 text-indigo-400" />
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Report Date</p>
          </div>
          <p className="text-sm font-bold text-white">{fmtDate(snapshot.reportDate)}</p>
        </div>

        <div className="bg-slate-900/40 rounded-xl p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <Layers className="w-3.5 h-3.5 text-violet-400" />
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Holdings</p>
          </div>
          <p className="text-sm font-bold text-white">{snapshot.totalFolios ?? '—'} <span className="text-xs text-slate-400 font-medium">folios</span></p>
        </div>

        <div className="bg-slate-900/40 rounded-xl p-3 col-span-2">
          <div className="flex items-center gap-1.5 mb-1">
            <IndianRupee className="w-3.5 h-3.5 text-emerald-400" />
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Market Value</p>
          </div>
          <p className="text-lg font-extrabold text-emerald-400 tracking-tight">
            {fmtCurrency(snapshot.totalMarketValue)}
          </p>
        </div>
      </div>

      <p className="text-xs text-slate-500 mb-4">
        Imported {fmtDateTime(snapshot.uploadTimestamp)}
      </p>

      {/* Action buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={onViewReport}
          className="flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-indigo-600/15 border border-indigo-500/25 text-indigo-300 hover:bg-indigo-600/25 hover:text-white transition-all duration-200 text-sm font-semibold"
        >
          <FileText className="w-4 h-4" />
          View Report
        </button>
        <button
          onClick={onCompare}
          className={`flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
            isLatest
              ? 'btn-primary'
              : 'bg-slate-800/60 border border-white/5 text-slate-300 hover:bg-slate-700/60 hover:text-white'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          {isLatest ? 'View Progress' : 'Compare'}
        </button>
      </div>
    </div>
  );
}

// ── Empty State ───────────────────────────────────────────────────
function EmptyState({ onUpload }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center px-4">
      <div className="p-6 rounded-3xl bg-indigo-600/10 border border-indigo-500/15 mb-6">
        <Upload className="w-14 h-14 text-indigo-400" />
      </div>
      <h2 className="text-xl font-bold text-white mb-2">No snapshots yet</h2>
      <p className="text-slate-400 text-sm max-w-xs mb-8">
        Upload your first CAS report to start tracking your mutual fund portfolio.
      </p>
      <button
        onClick={onUpload}
        className="btn-primary flex items-center gap-2 min-h-[48px] px-6"
      >
        <Upload className="w-5 h-5" />
        Upload CAS Report
      </button>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────
export default function SnapshotsPage() {
  const navigate  = useNavigate();
  const { snapshots, isLoading, error, fetchSnapshots } = useSnapshotStore();
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    fetchSnapshots();
  }, [fetchSnapshots]);

  const handleDeleteSnapshot = async (id) => {
    const ok = window.confirm("Are you sure you want to delete this snapshot and all its holdings? This action cannot be undone.");
    if (!ok) return;

    try {
      const res = await deleteSnapshot(id);
      if (res.success) {
        setToast({ message: 'Snapshot deleted successfully.', type: 'success' });
        fetchSnapshots(); // reload the snapshots list
      } else {
        throw new Error(res.error || 'Failed to delete snapshot.');
      }
    } catch (err) {
      console.error(err);
      setToast({ message: err.message || 'Failed to delete snapshot.', type: 'error' });
    }
  };

  const handleExportAll = async () => {
    setIsExporting(true);
    try {
      const blob = await exportAllSnapshots();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const dateStr = new Date().toISOString().split('T')[0];
      a.download = `foliolens-all-snapshots-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setToast({ message: 'All snapshots exported successfully!', type: 'success' });
    } catch (err) {
      console.error(err);
      setToast({ message: err.message || 'Failed to export snapshots.', type: 'error' });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto w-full px-4 py-6 md:py-8 animate-fade-in pb-20 md:pb-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 md:mb-8">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">Snapshots</h1>
          <p className="text-slate-400 text-sm mt-1">Your CAS import history</p>
        </div>

        <div className="flex items-center gap-3">
          {!isLoading && snapshots.length > 0 && (
            <button
              onClick={handleExportAll}
              disabled={isExporting}
              className="flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-slate-900/60 border border-white/5 text-slate-300 hover:bg-slate-800 hover:text-white transition-all font-semibold text-sm disabled:opacity-50"
            >
              {isExporting ? (
                <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
              ) : (
                <Download className="w-4 h-4 text-indigo-400" />
              )}
              Export All
            </button>
          )}

          {/* Desktop upload button */}
          <button
            onClick={() => navigate('/upload')}
            className="hidden md:flex btn-primary items-center gap-2 min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            Upload
          </button>
        </div>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-20 gap-3 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
          <span className="text-sm font-semibold">Loading snapshots…</span>
        </div>
      )}

      {/* Error */}
      {!isLoading && error && (
        <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 mb-6">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !error && snapshots.length === 0 && (
        <EmptyState onUpload={() => navigate('/upload')} />
      )}

      {/* Snapshot list */}
      {!isLoading && snapshots.length > 0 && (
        <div className="space-y-4">
          {snapshots.map((snap, idx) => (
            <SnapshotCard
              key={snap.id}
              snapshot={snap}
              isLatest={idx === 0}
              onViewReport={() => navigate(`/report/${snap.id}`)}
              onCompare={()   => navigate(`/progress/${snap.id}`)}
              onDelete={()    => handleDeleteSnapshot(snap.id)}
            />
          ))}
        </div>
      )}

      {/* Mobile FAB */}
      <button
        onClick={() => navigate('/upload')}
        className="md:hidden fixed bottom-20 right-4 z-40 w-14 h-14 rounded-full btn-primary flex items-center justify-center shadow-2xl shadow-indigo-500/30"
        aria-label="Upload CAS PDF"
      >
        <Plus className="w-6 h-6" />
      </button>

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
