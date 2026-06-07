import React from 'react';
import { ShieldAlert, RefreshCw, Home } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ErrorBoundary] Caught error:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#070b16] text-slate-100 flex flex-col items-center justify-center p-4 text-center font-sans">
          <div className="glass-card max-w-md w-full p-6 md:p-8 flex flex-col items-center border border-red-500/10">
            <div className="p-4 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 mb-6 animate-pulse">
              <ShieldAlert className="w-12 h-12" />
            </div>
            
            <h1 className="text-xl md:text-2xl font-extrabold text-white tracking-tight mb-2">
              Something went wrong
            </h1>
            <p className="text-slate-400 text-sm mb-6 leading-relaxed">
              An unexpected interface error occurred. Your portfolio data is safe on the server.
            </p>
            
            <div className="w-full bg-slate-950/60 border border-white/5 rounded-xl p-3 mb-6 text-left overflow-auto max-h-40 scrollbar">
              <pre className="text-xs font-mono text-red-400 whitespace-pre-wrap">
                {this.state.error?.stack || this.state.error?.toString() || 'Unknown runtime error'}
              </pre>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-3 w-full">
              <button
                onClick={this.handleReset}
                className="btn-primary flex-1 flex items-center justify-center gap-2 min-h-[44px] text-sm"
              >
                <RefreshCw className="w-4 h-4" />
                Reload App
              </button>
              
              <button
                onClick={() => {
                  this.setState({ hasError: false, error: null });
                  window.location.href = '/dashboard';
                }}
                className="flex-1 flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/5 text-slate-200 transition-colors text-sm font-semibold"
              >
                <Home className="w-4 h-4" />
                Go Dashboard
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
