import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  LogOut,
  ExternalLink,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  KeyRound,
  Video,
  Hash,
  Type,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DEFAULT_MEETING_SETTINGS, type MeetingSettings } from '../config/defaults';
import {
  initializeDefaultMeetingIfMissing,
  saveMeetingSettings,
  subscribeToMeetingSettings,
  getZoomAdminSettings,
  saveZoomAdminSettings,
  testZoomAdminConnection,
  triggerZoomAdminSync,
} from '../services/meetingService';
import { changeAdminPassword } from '../services/authService';
import {
  formatUpdatedTimestamp,
  validateMeetingInput,
  validateStrongPassword,
  type ValidationErrors,
} from '../utils/validation';
import { Toast, type ToastMessage } from '../components/Toast';

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const { user, isPasswordProvider, logout } = useAuth();

  const [savedMeeting, setSavedMeeting] = useState<MeetingSettings>(DEFAULT_MEETING_SETTINGS);
  const [docExists, setDocExists] = useState<boolean>(true);
  const [loadingData, setLoadingData] = useState<boolean>(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [topic, setTopic] = useState('');
  const [zoomUrl, setZoomUrl] = useState('');
  const [meetingId, setMeetingId] = useState('');
  const [passcode, setPasscode] = useState('');
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<ValidationErrors>({});
  const [saving, setSaving] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Zoom integration state
  const [zoomAccountId, setZoomAccountId] = useState('');
  const [zoomClientId, setZoomClientId] = useState('');
  const [zoomClientSecret, setZoomClientSecret] = useState('');
  const [zoomWebhookSecret, setZoomWebhookSecret] = useState('');
  const [savingZoom, setSavingZoom] = useState(false);
  const [testingZoom, setTestingZoom] = useState(false);
  const [syncingZoom, setSyncingZoom] = useState(false);
  const [zoomBanner, setZoomBanner] = useState<{ type: 'success' | 'error' | 'warning'; text: string } | null>(null);

  // Password change state for password-based admin accounts
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordBanner, setPasswordBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setLoadingData(true);
    const unsubscribe = subscribeToMeetingSettings(
      (snapshotState) => {
        setSavedMeeting(snapshotState.data);
        setDocExists(snapshotState.exists);
        setLoadingData(false);
        setDataError(null);

        if (!hasUnsavedEdits) {
          setTopic(snapshotState.data.topic);
          setZoomUrl(snapshotState.data.zoomUrl);
          setMeetingId(snapshotState.data.meetingId);
          setPasscode(snapshotState.data.passcode);
        }
      },
      (errMessage) => {
        setDataError(errMessage);
        setLoadingData(false);
      }
    );
    return () => unsubscribe();
  }, [hasUnsavedEdits]);

  useEffect(() => {
    getZoomAdminSettings()
      .then((data) => {
        if (data.zoomAccountId) setZoomAccountId(data.zoomAccountId);
        if (data.zoomClientId) setZoomClientId(data.zoomClientId);
        if (data.zoomWebhookSecret) setZoomWebhookSecret(data.zoomWebhookSecret);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleFieldChange = (
    setter: (v: string) => void,
    field: keyof ValidationErrors,
    value: string
  ) => {
    setter(value);
    setHasUnsavedEdits(true);
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleResetForm = () => {
    setTopic(savedMeeting.topic);
    setZoomUrl(savedMeeting.zoomUrl);
    setMeetingId(savedMeeting.meetingId);
    setPasscode(savedMeeting.passcode);
    setFieldErrors({});
    setHasUnsavedEdits(false);
    setBanner(null);
  };

  const handleInitializeDefault = async () => {
    setInitializing(true);
    setBanner(null);
    try {
      await initializeDefaultMeetingIfMissing();
      setHasUnsavedEdits(false);
      setBanner({
        type: 'success',
        text: 'Default prayer meeting settings initialized in Cloud Firestore.',
      });
      setToast({
        id: Date.now(),
        type: 'success',
        text: 'Default meeting settings initialized.',
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to initialize meeting settings.';
      setBanner({ type: 'error', text: msg });
    } finally {
      setInitializing(false);
    }
  };

  const handleSaveChanges = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const validation = validateMeetingInput({
      topic,
      zoomUrl,
      meetingId,
      passcode,
    });

    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setBanner({
        type: 'error',
        text: 'Please correct the highlighted validation errors before saving.',
      });
      return;
    }

    setSaving(true);
    try {
      const updated = await saveMeetingSettings(validation.sanitized);
      setSavedMeeting(updated);
      setTopic(updated.topic);
      setZoomUrl(updated.zoomUrl);
      setMeetingId(updated.meetingId);
      setPasscode(updated.passcode);
      setFieldErrors({});
      setHasUnsavedEdits(false);
      setBanner({
        type: 'success',
        text: 'Meeting details saved to Cloud Firestore and synchronized with the public page.',
      });
      setToast({
        id: Date.now(),
        type: 'success',
        text: 'Meeting settings updated live.',
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to save changes to Cloud Firestore.';
      setBanner({ type: 'error', text: msg });
      setToast({ id: Date.now(), type: 'error', text: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveZoom = async (e: FormEvent) => {
    e.preventDefault();
    setZoomBanner(null);
    setSavingZoom(true);
    try {
      await saveZoomAdminSettings({
        zoomAccountId,
        zoomClientId,
        zoomClientSecret: zoomClientSecret.trim() ? zoomClientSecret : undefined,
        zoomWebhookSecret,
      });
      setZoomBanner({ type: 'success', text: 'Zoom API credentials saved securely.' });
      setToast({ id: Date.now(), type: 'success', text: 'Zoom settings updated.' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save Zoom settings.';
      setZoomBanner({ type: 'error', text: msg });
    } finally {
      setSavingZoom(false);
    }
  };

  const handleTestZoom = async () => {
    setZoomBanner(null);
    setTestingZoom(true);
    try {
      const res = await testZoomAdminConnection();
      setZoomBanner({ type: 'success', text: res.message || 'Zoom connection test successful.' });
      setToast({ id: Date.now(), type: 'success', text: 'Zoom connection verified.' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Zoom connection test failed.';
      setZoomBanner({ type: 'error', text: msg });
    } finally {
      setTestingZoom(false);
    }
  };

  const handleSyncZoom = async () => {
    setZoomBanner(null);
    setSyncingZoom(true);
    try {
      const res = await triggerZoomAdminSync();
      setZoomBanner({ type: 'success', text: res.message || 'Zoom synchronization complete.' });
      setToast({ id: Date.now(), type: 'success', text: 'Meeting synced with Zoom PMI.' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Zoom synchronization failed.';
      setZoomBanner({ type: 'error', text: msg });
    } finally {
      setSyncingZoom(false);
    }
  };

  const handlePasswordUpdate = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordBanner(null);

    if (newPassword !== confirmNewPassword) {
      setPasswordBanner({
        type: 'error',
        text: 'New password and confirmation do not match.',
      });
      return;
    }

    const strength = validateStrongPassword(newPassword, [currentPassword, 'admin', 'password']);
    if (!strength.valid) {
      setPasswordBanner({ type: 'error', text: strength.errors[0] });
      return;
    }

    setChangingPassword(true);
    try {
      await changeAdminPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordBanner({
        type: 'success',
        text: 'Administrator password updated successfully.',
      });
      setToast({
        id: Date.now(),
        type: 'success',
        text: 'Administrator password updated.',
      });
    } catch (err) {
      setPasswordBanner({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to update password. Confirm your current password is correct.',
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#07152F] text-white flex flex-col">
      {/* Admin Top Bar */}
      <header className="border-b border-white/10 bg-[#0B1930]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#2563EB]/20 border border-[#38BDF8]/35 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#F4D77D]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-bold text-white truncate">
                ZOOM LINK
              </p>
              <p className="text-xs text-[#AFC5E9] truncate">
                Administrator Dashboard · {user?.email ?? 'Authenticated Admin'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 hover:border-[#38BDF8]/40 text-xs sm:text-sm font-medium text-[#AFC5E9] hover:text-white transition-colors whitespace-nowrap"
            >
              View Public Page
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl border border-[#D8B65D]/40 bg-[#07152F] hover:bg-[#D8B65D]/15 text-[#F4D77D] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Initialization Alert if Firestore doc does not exist yet */}
        {!loadingData && !docExists && !dataError && (
          <div className="rounded-2xl bg-[#0B1930] border border-[#D8B65D]/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-[#F4D77D] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Firestore Meeting Document Not Yet Initialized
                </h2>
                <p className="text-sm text-[#AFC5E9] mt-0.5">
                  Save your settings below or initialize the default meeting configuration in
                  Cloud Firestore now.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={initializing}
              onClick={() => void handleInitializeDefault()}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#D8B65D] hover:bg-[#F4D77D] text-[#07152F] text-sm font-bold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {initializing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Initializing…
                </>
              ) : (
                'Initialize Default Meeting'
              )}
            </button>
          </div>
        )}

        {/* Overview Panel */}
        <section aria-labelledby="overview-heading">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <h1 id="overview-heading" className="font-display text-2xl font-bold text-white">
              Overview & Live Configuration
            </h1>
            <div className="flex items-center gap-2 text-xs sm:text-sm text-[#AFC5E9]">
              <Clock className="w-4 h-4 text-[#D8B65D]" aria-hidden="true" />
              <span className="font-mono-tabular">
                Last Updated: {formatUpdatedTimestamp(savedMeeting.updatedAt)}
              </span>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-[#0B1930] border border-white/10 p-5">
              <p className="text-xs font-medium text-[#AFC5E9] mb-1.5">Active Topic</p>
              <p className="font-display text-base font-semibold text-white line-clamp-2">
                {loadingData ? 'Loading…' : savedMeeting.topic}
              </p>
            </div>

            <div className="rounded-2xl bg-[#0B1930] border border-white/10 p-5">
              <p className="text-xs font-medium text-[#AFC5E9] mb-1.5">Meeting ID</p>
              <p className="font-mono-tabular text-lg font-semibold text-[#38BDF8]">
                {loadingData ? '…' : savedMeeting.meetingId}
              </p>
            </div>

            <div className="rounded-2xl bg-[#0B1930] border border-white/10 p-5">
              <p className="text-xs font-medium text-[#AFC5E9] mb-1.5">Passcode</p>
              <p className="font-mono-tabular text-lg font-semibold text-[#F4D77D]">
                {loadingData ? '…' : savedMeeting.passcode}
              </p>
            </div>

            <div className="rounded-2xl bg-[#0B1930] border border-white/10 p-5">
              <p className="text-xs font-medium text-[#AFC5E9] mb-1.5">Firestore Sync</p>
              <p className="text-sm font-semibold text-white">
                {dataError
                  ? 'Connection Error'
                  : docExists
                    ? 'Synchronized Live'
                    : 'Awaiting Initial Save'}
              </p>
              <p className="text-xs text-[#AFC5E9] mt-1 truncate">
                {savedMeeting.zoomUrl}
              </p>
            </div>
          </div>
        </section>

        {/* Zoom Integration & Personal Meeting ID (PMI) Sync Section */}
        <section aria-labelledby="zoom-integration-heading" className="rounded-2xl bg-[#0B1930]/95 border border-[#38BDF8]/30 p-6 sm:p-8 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2.5">
                <Video className="w-5 h-5 text-[#38BDF8]" aria-hidden="true" />
                <h2 id="zoom-integration-heading" className="font-display text-xl font-bold text-white">
                  Zoom Personal Meeting ID (PMI) Automatic Sync
                </h2>
              </div>
              <p className="text-sm text-[#AFC5E9] mt-1">
                Synchronize meeting topic and access details automatically with Zoom PMI <strong className="text-white font-mono">821 584 2111</strong> every 5 minutes.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={testingZoom}
                onClick={() => void handleTestZoom()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#07152F] hover:bg-[#2563EB]/25 border border-[#38BDF8]/40 text-[#38BDF8] text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {testingZoom ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Test Connection
              </button>
              <button
                type="button"
                disabled={syncingZoom}
                onClick={() => void handleSyncZoom()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 shadow-md"
              >
                {syncingZoom ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                Sync Now
              </button>
            </div>
          </div>

          {savedMeeting.passcodeWarning && (
            <div role="alert" className="mb-6 rounded-xl bg-amber-500/15 border border-amber-400/40 p-4 text-sm text-amber-200 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Passcode Synchronization Notice</p>
                <p className="text-xs text-amber-100 mt-0.5">
                  Zoom API did not return meeting password details during the last sync. Your existing passcode has been safely retained. You can update it manually anytime.
                </p>
              </div>
            </div>
          )}

          {savedMeeting.syncStatus === 'error' && savedMeeting.lastSyncError && (
            <div role="alert" className="mb-6 rounded-xl bg-rose-500/15 border border-rose-400/40 p-4 text-sm text-rose-200 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Last Synchronization Error</p>
                <p className="text-xs text-rose-100 mt-0.5 font-mono">{savedMeeting.lastSyncError}</p>
              </div>
            </div>
          )}

          {zoomBanner && (
            <div className={`mb-6 rounded-xl px-4 py-3 border flex items-start gap-2.5 text-sm ${
              zoomBanner.type === 'success' ? 'bg-[#38BDF8]/10 border-[#38BDF8]/35 text-white' : 'bg-rose-500/10 border-rose-400/35 text-rose-200'
            }`}>
              <span>{zoomBanner.text}</span>
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-4 mb-6">
            <div className="rounded-xl bg-[#07152F] border border-white/10 p-4">
              <p className="text-xs text-[#AFC5E9]">Sync Status</p>
              <p className="text-sm font-bold text-white mt-1 capitalize flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${
                  savedMeeting.syncStatus === 'success' ? 'bg-emerald-400 animate-pulse' :
                  savedMeeting.syncStatus === 'warning' ? 'bg-amber-400' :
                  savedMeeting.syncStatus === 'error' ? 'bg-rose-400' : 'bg-gray-400'
                }`} />
                {savedMeeting.syncStatus || 'Idle'}
              </p>
            </div>

            <div className="rounded-xl bg-[#07152F] border border-white/10 p-4">
              <p className="text-xs text-[#AFC5E9]">Last Successful Sync</p>
              <p className="text-sm font-mono-tabular font-semibold text-white mt-1">
                {savedMeeting.lastSyncedAt ? formatUpdatedTimestamp(new Date(savedMeeting.lastSyncedAt)) : 'Never'}
              </p>
            </div>

            <div className="rounded-xl bg-[#07152F] border border-white/10 p-4">
              <p className="text-xs text-[#AFC5E9]">Background Cron</p>
              <p className="text-sm font-semibold text-[#38BDF8] mt-1">Active (Every 5 mins)</p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSaveZoom(e)} className="space-y-4 pt-4 border-t border-white/10">
            <h3 className="font-display text-sm font-bold text-white uppercase tracking-wider">
              Zoom Server-to-Server OAuth Credentials
            </h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#AFC5E9] mb-1">Zoom Account ID</label>
                <input
                  type="text"
                  value={zoomAccountId}
                  onChange={(e) => setZoomAccountId(e.target.value)}
                  placeholder="Enter Account ID"
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#07152F] border border-white/15 focus:border-[#38BDF8] text-white text-sm focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#AFC5E9] mb-1">Zoom Client ID</label>
                <input
                  type="text"
                  value={zoomClientId}
                  onChange={(e) => setZoomClientId(e.target.value)}
                  placeholder="Enter Client ID"
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#07152F] border border-white/15 focus:border-[#38BDF8] text-white text-sm focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#AFC5E9] mb-1">Zoom Client Secret</label>
                <input
                  type="password"
                  value={zoomClientSecret}
                  onChange={(e) => setZoomClientSecret(e.target.value)}
                  placeholder="••••••••••••••••"
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#07152F] border border-white/15 focus:border-[#38BDF8] text-white text-sm focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#AFC5E9] mb-1">Webhook Secret Token</label>
                <input
                  type="text"
                  value={zoomWebhookSecret}
                  onChange={(e) => setZoomWebhookSecret(e.target.value)}
                  placeholder="Enter Webhook Secret Token"
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#07152F] border border-white/15 focus:border-[#38BDF8] text-white text-sm focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingZoom}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs sm:text-sm transition-colors disabled:opacity-50"
              >
                {savingZoom ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Zoom Settings
              </button>
            </div>
          </form>
        </section>

        {/* Main Editor + Security Split */}
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Meeting Editor Form */}
          <section
            aria-labelledby="editor-heading"
            className="lg:col-span-7 rounded-2xl bg-[#0B1930]/95 border border-[#38BDF8]/25 p-6 sm:p-8 shadow-xl"
          >
            <div className="flex items-center justify-between gap-4 mb-6">
              <div>
                <h2 id="editor-heading" className="font-display text-xl font-bold text-white">
                  Edit Meeting Information
                </h2>
                <p className="text-sm text-[#AFC5E9] mt-1">
                  Updates validate on the server and reflect immediately on the public landing page.
                </p>
              </div>
              {hasUnsavedEdits && (
                <span className="text-xs font-medium text-[#F4D77D] whitespace-nowrap">
                  Unsaved changes
                </span>
              )}
            </div>

            {banner && (
              <div
                role={banner.type === 'error' ? 'alert' : 'status'}
                className={`mb-6 rounded-xl px-4 py-3 border flex items-start gap-2.5 text-sm ${
                  banner.type === 'success'
                    ? 'bg-[#38BDF8]/10 border-[#38BDF8]/35 text-white'
                    : 'bg-rose-500/10 border-rose-400/35 text-rose-200'
                }`}
              >
                {banner.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{banner.text}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSaveChanges(e)} className="space-y-5">
              <div>
                <label
                  htmlFor="edit-topic"
                  className="flex items-center gap-2 text-sm font-medium text-[#AFC5E9] mb-1.5"
                >
                  <Type className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                  Edit Meeting Topic
                </label>
                <input
                  id="edit-topic"
                  type="text"
                  required
                  maxLength={140}
                  value={topic}
                  onChange={(e) => handleFieldChange(setTopic, 'topic', e.target.value)}
                  placeholder="Prayer Meeting Live 3:30AM"
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#07152F] border border-white/15 focus:border-[#38BDF8] text-white placeholder-[#AFC5E9]/45 text-sm focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                />
                {fieldErrors.topic && (
                  <p className="mt-1.5 text-xs text-rose-300">{fieldErrors.topic}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="edit-zoom-url"
                  className="flex items-center gap-2 text-sm font-medium text-[#AFC5E9] mb-1.5"
                >
                  <Video className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                  Edit Zoom Meeting URL
                </label>
                <input
                  id="edit-zoom-url"
                  type="url"
                  required
                  maxLength={500}
                  value={zoomUrl}
                  onChange={(e) => handleFieldChange(setZoomUrl, 'zoomUrl', e.target.value)}
                  placeholder="https://us02web.zoom.us/j/8215842111"
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#07152F] border border-white/15 focus:border-[#38BDF8] text-white placeholder-[#AFC5E9]/45 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                />
                {fieldErrors.zoomUrl ? (
                  <p className="mt-1.5 text-xs text-rose-300">{fieldErrors.zoomUrl}</p>
                ) : (
                  <p className="mt-1.5 text-xs text-[#AFC5E9]/75">
                    Must use HTTPS on an approved Zoom meeting domain (zoom.us).
                  </p>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="edit-meeting-id"
                    className="flex items-center gap-2 text-sm font-medium text-[#AFC5E9] mb-1.5"
                  >
                    <Hash className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                    Edit Meeting ID
                  </label>
                  <input
                    id="edit-meeting-id"
                    type="text"
                    required
                    maxLength={32}
                    value={meetingId}
                    onChange={(e) => handleFieldChange(setMeetingId, 'meetingId', e.target.value)}
                    placeholder="821 584 2111"
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#07152F] border border-white/15 focus:border-[#38BDF8] text-white placeholder-[#AFC5E9]/45 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                  />
                  {fieldErrors.meetingId && (
                    <p className="mt-1.5 text-xs text-rose-300">{fieldErrors.meetingId}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="edit-passcode"
                    className="flex items-center gap-2 text-sm font-medium text-[#AFC5E9] mb-1.5"
                  >
                    <KeyRound className="w-4 h-4 text-[#D8B65D]" aria-hidden="true" />
                    Edit Passcode
                  </label>
                  <input
                    id="edit-passcode"
                    type="text"
                    required
                    maxLength={32}
                    value={passcode}
                    onChange={(e) => handleFieldChange(setPasscode, 'passcode', e.target.value)}
                    placeholder="13"
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#07152F] border border-white/15 focus:border-[#38BDF8] text-white placeholder-[#AFC5E9]/45 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                  />
                  {fieldErrors.passcode && (
                    <p className="mt-1.5 text-xs text-rose-300">{fieldErrors.passcode}</p>
                  )}
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="submit"
                  disabled={saving || loadingData}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      Saving Changes…
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" aria-hidden="true" />
                      Save Changes
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!hasUnsavedEdits || saving}
                  onClick={handleResetForm}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl border border-white/15 hover:bg-white/5 text-[#AFC5E9] hover:text-white text-sm font-medium transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  Revert Edits
                </button>
              </div>
            </form>
          </section>

          {/* Security & Password Management */}
          <section
            aria-labelledby="security-heading"
            className="lg:col-span-5 rounded-2xl bg-[#0B1930]/95 border border-[#D8B65D]/25 p-6 sm:p-8 shadow-xl"
          >
            <div className="flex items-center gap-2.5 mb-2">
              <KeyRound className="w-5 h-5 text-[#F4D77D]" aria-hidden="true" />
              <h2 id="security-heading" className="font-display text-lg font-bold text-white">
                Administrator Security
              </h2>
            </div>

            {isPasswordProvider ? (
              <>
                <p className="text-sm text-[#AFC5E9] leading-relaxed mb-5">
                  Rotate your administrator password anytime. Passwords must be at least 12
                  characters with uppercase, lowercase, numeric, and special characters.
                </p>

                {passwordBanner && (
                  <div
                    role={passwordBanner.type === 'error' ? 'alert' : 'status'}
                    className={`mb-4 rounded-xl px-4 py-3 border flex items-start gap-2.5 text-sm ${
                      passwordBanner.type === 'success'
                        ? 'bg-[#38BDF8]/10 border-[#38BDF8]/35 text-white'
                        : 'bg-rose-500/10 border-rose-400/35 text-rose-200'
                    }`}
                  >
                    <span>{passwordBanner.text}</span>
                  </div>
                )}

                <form onSubmit={(e) => void handlePasswordUpdate(e)} className="space-y-4">
                  <div>
                    <label
                      htmlFor="dash-current-pw"
                      className="block text-xs font-medium text-[#AFC5E9] mb-1.5"
                    >
                      Current Password
                    </label>
                    <input
                      id="dash-current-pw"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#07152F] border border-white/15 focus:border-[#38BDF8] text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="dash-new-pw"
                      className="block text-xs font-medium text-[#AFC5E9] mb-1.5"
                    >
                      New Strong Password
                    </label>
                    <input
                      id="dash-new-pw"
                      type="password"
                      autoComplete="new-password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#07152F] border border-white/15 focus:border-[#38BDF8] text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="dash-confirm-pw"
                      className="block text-xs font-medium text-[#AFC5E9] mb-1.5"
                    >
                      Confirm New Password
                    </label>
                    <input
                      id="dash-confirm-pw"
                      type="password"
                      autoComplete="new-password"
                      required
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#07152F] border border-white/15 focus:border-[#38BDF8] text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={changingPassword}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#D8B65D]/40 bg-[#07152F] hover:bg-[#D8B65D]/15 text-[#F4D77D] font-semibold text-sm transition-colors disabled:opacity-60"
                  >
                    {changingPassword ? 'Updating Password…' : 'Change Password'}
                  </button>
                </form>
              </>
            ) : (
              <div className="space-y-4 mt-3">
                <p className="text-sm text-[#AFC5E9] leading-relaxed">
                  You are signed in via verified Google Authentication (
                  <span className="text-white font-medium">{user?.email}</span>). Account password
                  and two-factor security are managed directly by your Google Workspace / Google
                  account.
                </p>
                <div className="rounded-xl bg-[#07152F] border border-white/10 p-4 text-xs text-[#AFC5E9] space-y-1.5">
                  <p className="text-white font-semibold">Active Session Safeguards</p>
                  <p>· Firebase ID Token verified on server endpoints</p>
                  <p>· Firestore Security Rules enforce verified admin writes</p>
                  <p>· HTTPS Zoom domain allowlist enforced server-side</p>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
