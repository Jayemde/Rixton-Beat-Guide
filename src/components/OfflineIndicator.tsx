import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="bg-[#181818] border-b border-white/[0.08] px-4 py-2 text-center text-xs text-[#CCCCCC] flex items-center justify-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#FF4D6D] shrink-0" />
      <span>
        Offline mode — studio grooves, imported songs, and all 7 drum pads remain playable.
      </span>
    </div>
  );
};
