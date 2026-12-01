import { useState } from 'react';
import { Download, Sparkles, X, Share2, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState<boolean>(false);
  const [installing, setInstalling] = useState<boolean>(false);

  if (isInstalled) {
    return null;
  }

  // If not installable via beforeinstallprompt and not iOS, we can still show a friendly prompt or helper,
  // but per standard PWA UX, if neither installable prompt nor iOS, we can either hide or show prompt.
  // Actually, displaying the button for both installable and iOS (and even as a general install button) ensures users always have access.
  const handleInstallClick = async () => {
    if (isInstallable) {
      setInstalling(true);
      await install();
      setInstalling(false);
    } else if (isIOS) {
      setShowIOSModal(true);
    } else {
      // General desktop fallback or instruction
      setShowIOSModal(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        disabled={installing}
        className="group relative inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#38BDF8] hover:to-[#2563EB] text-white text-xs sm:text-sm font-bold tracking-wide border border-[#38BDF8]/40 shadow-[0_8px_25px_rgba(37,99,235,0.35)] hover:shadow-[0_12px_35px_rgba(56,189,248,0.45)] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] disabled:opacity-50 whitespace-nowrap shrink-0"
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-xl bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.15),transparent)] opacity-0 group-hover:opacity-100 transition-opacity"
        />
        <Download className="w-4 h-4 text-[#F4D77D] shrink-0" aria-hidden="true" />
        <span>INSTALL APP</span>
        <Sparkles className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
      </button>

      {/* iOS & Browser Installation Guide Modal */}
      {showIOSModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fadeIn"
        >
          <div className="relative w-full max-w-md rounded-3xl bg-[#0B1930] border border-[#38BDF8]/40 p-6 sm:p-8 shadow-[0_24px_70px_rgba(0,0,0,0.7)] text-white">
            <button
              type="button"
              onClick={() => setShowIOSModal(false)}
              className="absolute top-5 right-5 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="p-3 rounded-2xl bg-[#2563EB]/20 border border-[#38BDF8]/40 text-[#38BDF8]">
                <Smartphone className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <h3 id="pwa-modal-title" className="font-display text-lg font-bold text-white">
                  Install ZOOM LINK
                </h3>
                <p className="text-xs text-[#AFC5E9]">Add to your device home screen</p>
              </div>
            </div>

            {isIOS ? (
              <div className="space-y-4 text-sm text-[#AFC5E9]">
                <p className="text-white font-medium">
                  Follow these quick steps in Safari to install ZOOM LINK on your iPhone or iPad:
                </p>
                <ol className="space-y-3 pl-2">
                  <li className="flex items-start gap-3">
                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#2563EB]/30 border border-[#38BDF8]/40 text-[#38BDF8] text-xs font-bold shrink-0">
                      1
                    </span>
                    <div>
                      <span>Tap the </span>
                      <span className="inline-flex items-center gap-1 text-[#F4D77D] font-semibold">
                        <Share2 className="w-4 h-4 inline" aria-hidden="true" /> Share
                      </span>
                      <span> button in your Safari browser toolbar at the bottom or top.</span>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#2563EB]/30 border border-[#38BDF8]/40 text-[#38BDF8] text-xs font-bold shrink-0">
                      2
                    </span>
                    <div>
                      <span>Scroll down the sheet and select </span>
                      <span className="text-white font-semibold">Add to Home Screen</span>.
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#2563EB]/30 border border-[#38BDF8]/40 text-[#38BDF8] text-xs font-bold shrink-0">
                      3
                    </span>
                    <div>
                      <span>Tap </span>
                      <span className="text-white font-semibold">Add</span>
                      <span> in the top right corner. You're all set!</span>
                    </div>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-4 text-sm text-[#AFC5E9]">
                <p className="text-white font-medium">
                  Install ZOOM LINK for quick access and offline availability:
                </p>
                <div className="rounded-2xl bg-[#07152F] border border-white/10 p-4 space-y-2">
                  <p className="text-xs text-white">
                    • In Chrome or Edge, click the install icon (<Download className="w-3.5 h-3.5 inline text-[#38BDF8]" />) in your browser address bar.
                  </p>
                  <p className="text-xs text-white">
                    • Alternatively, open your browser menu and select <strong>Install App</strong> or <strong>Add to Home screen</strong>.
                  </p>
                </div>
              </div>
            )}

            <div className="mt-8 pt-4 border-t border-white/10 flex justify-end">
              <button
                type="button"
                onClick={() => setShowIOSModal(false)}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs sm:text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
