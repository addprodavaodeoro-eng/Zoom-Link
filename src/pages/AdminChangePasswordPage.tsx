import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  KeyRound,
  Lock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { changeAdminPassword } from '../services/authService';
import { validateStrongPassword } from '../utils/validation';

export default function AdminChangePasswordPage() {
  const navigate = useNavigate();
  const { refreshSession, logout } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checks = [
    { label: 'At least 12 characters', met: newPassword.length >= 12 },
    { label: 'One uppercase letter', met: /[A-Z]/.test(newPassword) },
    { label: 'One lowercase letter', met: /[a-z]/.test(newPassword) },
    { label: 'One number', met: /[0-9]/.test(newPassword) },
    { label: 'One special character', met: /[^A-Za-z0-9]/.test(newPassword) },
  ];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    const strength = validateStrongPassword(newPassword, [currentPassword, 'admin', 'password']);
    if (!strength.valid) {
      setError(strength.errors[0]);
      return;
    }

    setSubmitting(true);
    try {
      await changeAdminPassword(currentPassword, newPassword);
      await refreshSession();
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update password. Please verify your current password.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#07152F] text-white flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-[#0B1930]/95 border border-[#D8B65D]/35 p-7 sm:p-8 shadow-2xl">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#D8B65D]/15 border border-[#D8B65D]/35 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5 text-[#F4D77D]" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#F4D77D]">Required Security Step</p>
              <h1 className="font-display text-xl font-bold text-white">
                Set a Strong Password
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 text-xs font-medium text-[#AFC5E9] hover:text-white hover:bg-white/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Logout
          </button>
        </div>

        <p className="text-sm text-[#AFC5E9] leading-relaxed mb-5">
          Your account is using a temporary bootstrap password. Replace it with a strong, unique
          password before accessing the administrator dashboard.
        </p>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl bg-rose-500/10 border border-rose-400/35 px-4 py-3 flex items-start gap-2.5 text-sm text-rose-200"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label
              htmlFor="current-password"
              className="block text-sm font-medium text-[#AFC5E9] mb-1.5"
            >
              Current Password
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-[#AFC5E9]/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="current-password"
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl bg-[#07152F] border border-white/15 focus:border-[#38BDF8] text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="new-password"
              className="block text-sm font-medium text-[#AFC5E9] mb-1.5"
            >
              New Password
            </label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#07152F] border border-white/15 focus:border-[#38BDF8] text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
            />
          </div>

          <div>
            <label
              htmlFor="confirm-password"
              className="block text-sm font-medium text-[#AFC5E9] mb-1.5"
            >
              Confirm New Password
            </label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#07152F] border border-white/15 focus:border-[#38BDF8] text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
            />
          </div>

          <ul className="space-y-1.5 pt-1" aria-label="Password strength requirements">
            {checks.map((item) => (
              <li
                key={item.label}
                className={`flex items-center gap-2 text-xs ${
                  item.met ? 'text-[#38BDF8]' : 'text-[#AFC5E9]/75'
                }`}
              >
                <CheckCircle2
                  className={`w-3.5 h-3.5 shrink-0 ${
                    item.met ? 'text-[#38BDF8]' : 'text-white/25'
                  }`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </li>
            ))}
          </ul>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Updating Password…
              </>
            ) : (
              'Update Password & Continue'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
