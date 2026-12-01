import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  loginWithGoogleAdmin,
  loginWithUsernameAndPassword,
} from '../services/authService';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const { user, loading: authLoading, isAdmin, mustChangePassword, refreshSession } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user && isAdmin) {
      if (mustChangePassword) {
        navigate('/admin/change-password', { replace: true });
      } else {
        navigate('/admin/dashboard', { replace: true });
      }
    }
  }, [authLoading, user, isAdmin, mustChangePassword, navigate]);

  const handlePasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const result = await loginWithUsernameAndPassword(username, password);
      await refreshSession();
      if (result.requiresPasswordChange) {
        navigate('/admin/change-password', { replace: true });
      } else {
        navigate('/admin/dashboard', { replace: true });
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to sign in. Please check your credentials.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setGoogleSubmitting(true);
    try {
      await loginWithGoogleAdmin();
      await refreshSession();
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07152F] text-white flex flex-col justify-center items-center px-4 py-10 relative">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.2),rgba(56,189,248,0.05)_50%,transparent_75%)]"
      />

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-[#AFC5E9] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Public Meeting Page
          </Link>
        </div>

        <div className="rounded-2xl bg-[#0B1930]/95 backdrop-blur-md border border-[#38BDF8]/25 p-7 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-xl bg-[#2563EB]/20 border border-[#38BDF8]/35 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6 text-[#F4D77D]" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#F4D77D] tracking-wide">
                PRAYER MEETING LIVE
              </p>
              <h1 className="font-display text-xl font-bold text-white">
                Administrator Sign In
              </h1>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl bg-rose-500/10 border border-rose-400/35 px-4 py-3 flex items-start gap-2.5 text-sm text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={(e) => void handlePasswordLogin(e)} className="space-y-4">
            <div>
              <label
                htmlFor="admin-username"
                className="block text-sm font-medium text-[#AFC5E9] mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <UserIcon
                  className="w-4 h-4 text-[#AFC5E9]/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="admin-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter administrator username"
                  className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl bg-[#07152F] border border-white/15 focus:border-[#38BDF8] text-white placeholder-[#AFC5E9]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30 transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-sm font-medium text-[#AFC5E9] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-[#AFC5E9]/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-xl bg-[#07152F] border border-white/15 focus:border-[#38BDF8] text-white placeholder-[#AFC5E9]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#AFC5E9] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || googleSubmitting}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Signing In…
                </>
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/10" />
            <span className="text-xs text-[#AFC5E9]">or verified Google admin</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          <button
            type="button"
            disabled={submitting || googleSubmitting}
            onClick={() => void handleGoogleLogin()}
            className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#07152F] hover:bg-white/5 border border-[#D8B65D]/40 text-[#F4D77D] font-semibold text-sm transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            {googleSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Connecting to Google…
              </>
            ) : (
              'Sign in with Google'
            )}
          </button>

          <p className="mt-5 text-xs text-[#AFC5E9]/80 leading-relaxed text-center">
            Protected by Firebase Authentication and server-side rate limiting. Unauthorized access
            attempts are denied.
          </p>
        </div>
      </div>
    </div>
  );
}
