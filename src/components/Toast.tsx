import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const isSuccess = toast.type === 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-50 max-w-sm w-[calc(100vw-3rem)] sm:w-auto"
    >
      <div
        className={`flex items-center gap-3 px-4 py-3.5 rounded-xl border backdrop-blur-md shadow-2xl transition-all duration-200 ${
          isSuccess
            ? 'bg-[#0B1930]/95 border-[#38BDF8]/40 text-white shadow-[0_8px_30px_rgba(56,189,248,0.18)]'
            : 'bg-[#0B1930]/95 border-rose-400/40 text-white shadow-[0_8px_30px_rgba(244,63,94,0.18)]'
        }`}
      >
        {isSuccess ? (
          <CheckCircle2 className="w-5 h-5 text-[#38BDF8] shrink-0" aria-hidden="true" />
        ) : (
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" aria-hidden="true" />
        )}
        <p className="text-sm font-medium text-white pr-2">{toast.text}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="ml-auto p-1 rounded-lg text-[#AFC5E9] hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
