import { Navigate, useNavigate } from 'react-router-dom';
import { TrendingUp, LogOut, Palette } from 'lucide-react';
import useAuthStore from '../store/authStore';
import useThemeStore from '../store/themeStore';
import Navbar from './Navbar';
import BottomNav from './BottomNav';

export default function ProtectedRoute({ children }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const logout = useAuthStore((s) => s.logout);
  const { theme, setTheme } = useThemeStore();
  const navigate = useNavigate();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Mobile Top Bar */}
      <header className="md:hidden flex items-center justify-between px-4 h-14 border-b border-white/5 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <TrendingUp className="h-3.5 w-3.5 text-[var(--logo-icon-color)]" />
          </div>
          <span className="font-bold text-base text-white">
            Folio<span className="text-indigo-400">Lens</span>
          </span>
        </div>
        
        <div className="flex items-center gap-1">
          <button
            onClick={() => setTheme(theme === 'default' ? 'binance' : 'default')}
            className="p-2 text-slate-400 hover:text-white transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-white/5"
            title={`Switch to ${theme === 'default' ? 'Binance' : 'Default'} Theme`}
          >
            <Palette className="w-5 h-5 text-indigo-400" />
          </button>

          <button
            onClick={handleLogout}
            className="p-2 text-slate-400 hover:text-red-400 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-red-500/10"
            aria-label="Sign Out"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <Navbar />
      
      <main className="flex-1 pb-20 md:pb-0">
        {children}
      </main>
      
      <BottomNav />
    </div>
  );
}
