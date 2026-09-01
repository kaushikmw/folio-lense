import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { TrendingUp, Loader2 } from 'lucide-react';
import useAuthStore from '../store/authStore';

export default function Login() {
  const [localError, setLocalError] = useState('');
  
  const navigate = useNavigate();
  const { googleLogin, error, isLoading, clearError } = useAuthStore();

  useEffect(() => {
    clearError();
    setLocalError('');
  }, [clearError]);

  const handleGoogleSuccess = async (credentialResponse) => {
    try {
      const success = await googleLogin(credentialResponse.credential);
      if (success) {
        navigate('/dashboard');
      }
    } catch (err) {
      setLocalError('Authentication failed. Please try again.');
    }
  };

  const handleGoogleError = () => {
    setLocalError('Google Sign-In failed. Please try again.');
  };

  return (
    <div className="min-h-screen w-full relative flex items-center justify-center p-4 overflow-hidden bg-slate-950">
      {/* Dynamic Background Blobs */}
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-indigo-600/10 blur-[120px] pointer-events-none animate-pulse" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] rounded-full bg-violet-600/10 blur-[120px] pointer-events-none animate-pulse" style={{ animationDelay: '2s' }} />

      <div className="w-full max-w-md animate-scale-in z-10">
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-8">
          <div className="h-12 w-12 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20 mb-3 animate-glow">
            <TrendingUp className="h-6 w-6 text-[var(--logo-icon-color)]" />
          </div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-white">
            Folio<span className="text-indigo-400">Lens</span>
          </h1>
          <p className="text-slate-400 text-sm mt-1 font-sans">
            Track your mutual fund portfolio with clarity
          </p>
        </div>

        {/* Card */}
        <div className="glass p-8 rounded-2xl border border-white/10 shadow-2xl relative overflow-hidden flex flex-col items-center">
          <h2 className="text-2xl font-bold text-white mb-2 text-center">Sign In</h2>
          <p className="text-slate-400 text-sm mb-6 text-center">
            Log in to your account securely via Google
          </p>

          {(error || localError) && (
            <div className="w-full mb-6 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm text-center">
              {localError || error}
            </div>
          )}

          {isLoading ? (
            <div className="flex flex-col items-center py-6 gap-3">
              <Loader2 className="h-8 w-8 text-indigo-500 animate-spin" />
              <span className="text-slate-400 text-sm">Verifying with Google...</span>
            </div>
          ) : (
            /* Google Login Component */
            <div className="flex justify-center w-full py-4 transition-all duration-300 hover:scale-[1.02]">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={handleGoogleError}
                theme="filled_dark"
                shape="pill"
                size="large"
                width="320"
              />
            </div>
          )}

          <div className="mt-8 text-xs text-slate-500 text-center max-w-xs">
            By signing in, you agree to our Terms of Service. Authentication is handled securely through Google.
          </div>
        </div>
      </div>
    </div>
  );
}
