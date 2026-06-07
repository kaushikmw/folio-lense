import { Routes, Route, Navigate } from 'react-router-dom';
import Login         from './pages/Login';
import Dashboard     from './pages/Dashboard';
import UploadPage    from './pages/UploadPage';
import SnapshotsPage from './pages/SnapshotsPage';
import AnalyticsPage from './pages/AnalyticsPage';
import ReportPage    from './pages/ReportPage';
import ProgressPage  from './pages/ProgressPage';
import ProtectedRoute from './components/ProtectedRoute';
import useAuthStore  from './store/authStore';
import ErrorBoundary from './components/ErrorBoundary';

function Public({ children }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : children;
}

function Protected({ children }) {
  return <ProtectedRoute>{children}</ProtectedRoute>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        {/* Public routes */}
        <Route path="/login"    element={<Public><Login /></Public>} />

        {/* Protected routes */}
        <Route path="/dashboard"     element={<Protected><Dashboard /></Protected>} />
        <Route path="/upload"        element={<Protected><UploadPage /></Protected>} />
        <Route path="/snapshots"     element={<Protected><SnapshotsPage /></Protected>} />
        <Route path="/analytics"     element={<Protected><AnalyticsPage /></Protected>} />
        <Route path="/report/:id"    element={<Protected><ReportPage /></Protected>} />
        <Route path="/progress/:id"  element={<Protected><ProgressPage /></Protected>} />

        {/* Root redirect */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </ErrorBoundary>
  );
}
