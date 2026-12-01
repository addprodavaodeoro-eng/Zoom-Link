import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Video,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  KeyRound,
  Hash,
} from 'lucide-react';
import { DEFAULT_MEETING_SETTINGS, type MeetingSettings } from '../config/defaults';
import { subscribeToMeetingSettings } from '../services/meetingService';
import { isValidZoomUrl } from '../utils/validation';
import { Toast, type ToastMessage } from '../components/Toast';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { OfflineIndicator } from '../components/OfflineIndicator';

async function copyTextToClipboard(value: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fall through to legacy selection copy
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export default function PublicLandingPage() {
  const [meeting, setMeeting] = useState<MeetingSettings>(DEFAULT_MEETING_SETTINGS);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCounter, setRetryCounter] = useState<number>(0);
  const [copiedField, setCopiedField] = useState<'id' | 'passcode' | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);

    const unsubscribe = subscribeToMeetingSettings(
      (snapshotState) => {
        setMeeting(snapshotState.data);
        setLoading(false);
        setError(null);
      },
      (errMessage) => {
        setError(errMessage);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [retryCounter]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text });
  }, []);

  const handleCopy = async (field: 'id' | 'passcode', value: string, label: string) => {
    const ok = await copyTextToClipboard(value);
    if (ok) {
      setCopiedField(field);
      showToast('success', `${label} copied to clipboard.`);
      window.setTimeout(() => {
        setCopiedField((current) => (current === field ? null : current));
      }, 2000);
    } else {
      showToast('error', `Unable to copy ${label.toLowerCase()}. Please copy it manually.`);
    }
  };

  const urlIsValid = isValidZoomUrl(meeting.zoomUrl);

  return (
    <div className="min-h-screen bg-[#07152F] text-white flex flex-col relative overflow-x-hidden selection:bg-[#38BDF8]/30">
      {/* Ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[500px] bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.22),rgba(56,189,248,0.06)_45%,transparent_75%)]"
      />

      {/* Top Bar */}
      <header className="relative z-10 border-b border-white/10 bg-[#07152F]/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded"
          >
            ZOOM LINK
          </Link>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton />
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#D8B65D]/40 bg-[#0B1930] hover:bg-[#D8B65D]/15 text-[#F4D77D] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              Admin Portal
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content: Streamlined to the 5 core elements requested */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-2xl rounded-3xl bg-[#0B1930]/95 border border-[#38BDF8]/30 p-8 sm:p-12 shadow-[0_24px_70px_rgba(0,0,0,0.5)] backdrop-blur-xl">
          <div className="text-center mb-8">
            <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#2563EB]/20 border border-[#38BDF8]/40 text-[#38BDF8] text-xs font-bold tracking-widest uppercase mb-4">
              ZOOM LINK PORTAL
            </span>

            {loading ? (
              <div role="status" aria-live="polite" className="space-y-3 my-4">
                <div className="h-8 w-3/4 mx-auto rounded-lg bg-white/10 animate-pulse" />
              </div>
            ) : error ? (
              <div
                role="alert"
                className="rounded-2xl bg-rose-500/10 border border-rose-400/35 p-5 my-4 text-left"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    className="w-5 h-5 text-rose-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-white mb-1">
                      Unable to retrieve meeting information
                    </p>
                    <p className="text-xs text-[#AFC5E9] mb-3">{error}</p>
                    <button
                      type="button"
                      onClick={() => setRetryCounter((c) => c + 1)}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      Retry
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <h1
                className="font-display text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-snug"
                style={{ textWrap: 'balance' }}
              >
                {meeting.topic}
              </h1>
            )}
          </div>

          {!error && (
            <div className="space-y-6">
              {/* 3. JOIN ZOOM MEETING button */}
              <div>
                {loading ? (
                  <div className="h-16 w-full rounded-2xl bg-white/10 animate-pulse" />
                ) : urlIsValid ? (
                  <a
                    href={meeting.zoomUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-3 min-h-[60px] px-8 py-4 rounded-2xl bg-gradient-to-r from-[#2563EB] via-[#1D4ED8] to-[#2563EB] hover:from-[#38BDF8] hover:to-[#2563EB] text-white font-display font-bold text-lg tracking-wide border border-[#38BDF8]/50 shadow-[0_12px_40px_rgba(37,99,235,0.48)] hover:shadow-[0_16px_45px_rgba(56,189,248,0.5)] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D77D]"
                  >
                    <Video className="w-6 h-6 text-[#F4D77D]" aria-hidden="true" />
                    JOIN ZOOM MEETING
                    <ExternalLink className="w-5 h-5 opacity-90" aria-hidden="true" />
                  </a>
                ) : (
                  <div
                    role="alert"
                    className="w-full flex items-center justify-center gap-2.5 min-h-[56px] px-6 py-4 rounded-2xl bg-amber-500/10 border border-amber-400/40 text-[#F4D77D] text-sm font-semibold"
                  >
                    <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
                    Invalid Zoom Meeting URL configured.
                  </div>
                )}
              </div>

              {/* 4. Meeting ID & 5. Passcode Cards */}
              <div className="grid sm:grid-cols-2 gap-4 pt-2">
                {/* Meeting ID */}
                <div className="rounded-2xl bg-[#07152F]/90 border border-[#38BDF8]/25 p-5 flex flex-col justify-between gap-4 shadow-inner">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#AFC5E9] mb-1.5">
                      <Hash className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                      <span>Meeting ID</span>
                    </div>
                    {loading ? (
                      <div className="h-8 w-32 rounded bg-white/10 animate-pulse" />
                    ) : (
                      <p
                        data-testid="public-meeting-id"
                        className="font-mono-tabular text-xl sm:text-2xl font-bold text-white tracking-wider truncate"
                      >
                        {meeting.meetingId}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleCopy('id', meeting.meetingId, 'Meeting ID')}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-3 py-2 rounded-xl bg-[#0B1930] hover:bg-[#2563EB]/25 border border-[#38BDF8]/35 text-white text-xs font-bold transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                  >
                    {copiedField === 'id' ? (
                      <>
                        <Check className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                        COPIED
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                        COPY MEETING ID
                      </>
                    )}
                  </button>
                </div>

                {/* Passcode */}
                <div className="rounded-2xl bg-[#07152F]/90 border border-[#D8B65D]/30 p-5 flex flex-col justify-between gap-4 shadow-inner">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#AFC5E9] mb-1.5">
                      <KeyRound className="w-4 h-4 text-[#D8B65D]" aria-hidden="true" />
                      <span>Passcode</span>
                    </div>
                    {loading ? (
                      <div className="h-8 w-20 rounded bg-white/10 animate-pulse" />
                    ) : (
                      <p
                        data-testid="public-passcode"
                        className="font-mono-tabular text-xl sm:text-2xl font-bold text-[#F4D77D] tracking-wider truncate"
                      >
                        {meeting.passcode}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleCopy('passcode', meeting.passcode, 'Passcode')}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-3 py-2 rounded-xl bg-[#0B1930] hover:bg-[#D8B65D]/20 border border-[#D8B65D]/40 text-[#F4D77D] text-xs font-bold transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                  >
                    {copiedField === 'passcode' ? (
                      <>
                        <Check className="w-4 h-4 text-[#F4D77D]" aria-hidden="true" />
                        COPIED
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-[#D8B65D]" aria-hidden="true" />
                        COPY PASSCODE
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#07152F] py-6">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#AFC5E9]">
          <p className="font-bold text-white tracking-wide">ZOOM LINK</p>
          <div className="flex items-center gap-4">
            <span>Real-Time Meeting Portal</span>
            <span aria-hidden="true">·</span>
            <Link
              to="/admin/login"
              className="text-[#F4D77D] hover:text-white font-medium transition-colors"
            >
              Administrator Sign In
            </Link>
          </div>
        </div>
      </footer>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
      <OfflineIndicator />
    </div>
  );
}
