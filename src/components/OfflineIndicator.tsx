import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2.5 rounded-xl bg-amber-500/95 border border-amber-300/40 px-4 py-3 text-xs sm:text-sm font-semibold text-white shadow-[0_10px_30px_rgba(0,0,0,0.5)] backdrop-blur-md"
    >
      <WifiOff className="w-4 h-4 shrink-0 animate-pulse text-[#07152F]" aria-hidden="true" />
      <div>
        <p className="font-bold">Offline Mode Active</p>
        <p className="text-[11px] text-amber-100 font-normal">
          Showing last cached meeting details. Live updates paused.
        </p>
      </div>
    </div>
  );
}
