import { NavLink, useNavigate } from 'react-router-dom';
import { TrendingUp, LayoutDashboard, Upload, BookOpen, BarChart3, LogOut, User } from 'lucide-react';
import useAuthStore from '../store/authStore';

const NAV_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/upload',    label: 'Upload',    icon: Upload },
  { to: '/snapshots', label: 'Snapshots', icon: BookOpen },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
];

export default function Navbar() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="hidden md:flex glass sticky top-0 z-50 border-b border-white/5 px-6 h-16 items-center justify-between">
      {/* Logo */}
      <NavLink to="/dashboard" className="flex items-center gap-2 flex-shrink-0">
        <div className="h-8 w-8 rounded-lg bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
          <TrendingUp className="h-4 w-4 text-white" />
        </div>
        <span className="font-bold text-xl tracking-tight text-white">
          Folio<span className="text-indigo-400">Lens</span>
        </span>
      </NavLink>

      {/* Nav links */}
      <div className="flex items-center gap-1">
        {NAV_LINKS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 min-h-[44px] ${
                isActive
                  ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`
            }
          >
            <Icon className="w-4 h-4" />
            {label}
          </NavLink>
        ))}
      </div>

      {/* User + Logout */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 bg-slate-900/60 pl-2 pr-4 py-1.5 rounded-full border border-white/5">
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.username}
              className="w-7 h-7 rounded-full border border-indigo-500/30"
            />
          ) : (
            <div className="w-7 h-7 rounded-full bg-indigo-600/20 text-indigo-400 flex items-center justify-center border border-indigo-500/20">
              <User className="w-4 h-4" />
            </div>
          )}
          <span className="text-sm font-medium text-slate-300 max-w-[140px] truncate">
            {user?.displayName || user?.username || 'User'}
          </span>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center justify-center min-h-[44px] min-w-[44px] p-2 rounded-xl bg-slate-900/40 border border-white/5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 hover:border-red-500/20 transition-all duration-200"
          title="Sign Out"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </div>
    </nav>
  );
}
