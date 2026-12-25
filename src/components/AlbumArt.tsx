import React, { useState } from 'react';
import { CoverStyle, SongTrack } from '../types/drum';

interface AlbumArtProps {
  song?: Pick<SongTrack, 'title' | 'source' | 'youtubeVideoId' | 'cover'>;
  cover?: CoverStyle;
  title?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AlbumArtProps['size']>, string> = {
  xs: 'w-9 h-9 rounded-md',
  sm: 'w-11 h-11 rounded-lg',
  md: 'w-14 h-14 rounded-lg',
  lg: 'w-full aspect-square rounded-xl',
  xl: 'w-full aspect-square rounded-2xl',
};

const DEFAULT_COVER: CoverStyle = {
  primary: '#18181B',
  secondary: '#27272A',
  accent: '#FF0033',
  motif: 'vinyl',
};

export const AlbumArt: React.FC<AlbumArtProps> = ({
  song,
  cover,
  title,
  size = 'sm',
  className = '',
}) => {
  const [thumbFailed, setThumbFailed] = useState(false);
  const resolvedCover = cover ?? song?.cover ?? DEFAULT_COVER;
  const resolvedTitle = title ?? song?.title ?? 'Track';
  const ytId = song?.youtubeVideoId;

  const sizeClass = SIZE_CLASSES[size];

  if (ytId && !thumbFailed) {
    return (
      <div
        className={`relative overflow-hidden bg-[#181818] shrink-0 ${sizeClass} ${className}`}
      >
        <img
          src={`https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`}
          alt={resolvedTitle}
          referrerPolicy="no-referrer"
          onError={() => setThumbFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden shrink-0 ${sizeClass} ${className}`}
      style={{
        background: `linear-gradient(135deg, ${resolvedCover.primary} 0%, ${resolvedCover.secondary} 100%)`,
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 120 120"
        fill="none"
        className="w-full h-full"
        preserveAspectRatio="xMidYMid slice"
      >
        {resolvedCover.motif === 'vinyl' && (
          <>
            <circle cx="60" cy="60" r="46" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
            <circle cx="60" cy="60" r="34" stroke="rgba(255,255,255,0.1)" strokeWidth="1.2" />
            <circle cx="60" cy="60" r="22" fill={resolvedCover.accent} fillOpacity="0.92" />
            <circle cx="60" cy="60" r="6" fill={resolvedCover.primary} />
          </>
        )}

        {resolvedCover.motif === 'rings' && (
          <>
            <circle cx="88" cy="34" r="44" stroke={resolvedCover.accent} strokeOpacity="0.35" strokeWidth="5" />
            <circle cx="34" cy="86" r="32" fill={resolvedCover.accent} fillOpacity="0.22" />
            <circle cx="60" cy="60" r="18" stroke="rgba(255,255,255,0.55)" strokeWidth="3" />
          </>
        )}

        {resolvedCover.motif === 'wave' && (
          <>
            <path
              d="M-10 72 Q 20 34, 60 66 T 130 56"
              stroke={resolvedCover.accent}
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path
              d="M-10 92 Q 30 58, 70 84 T 130 78"
              stroke="rgba(255,255,255,0.32)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </>
        )}

        {resolvedCover.motif === 'bars' && (
          <>
            <rect x="20" y="54" width="12" height="44" rx="6" fill={resolvedCover.accent} />
            <rect x="40" y="34" width="12" height="64" rx="6" fill="rgba(255,255,255,0.85)" />
            <rect x="60" y="46" width="12" height="52" rx="6" fill={resolvedCover.accent} fillOpacity="0.72" />
            <rect x="80" y="24" width="12" height="74" rx="6" fill="rgba(255,255,255,0.45)" />
          </>
        )}

        {resolvedCover.motif === 'prism' && (
          <>
            <polygon points="60,18 102,94 18,94" fill={resolvedCover.accent} fillOpacity="0.24" />
            <polygon points="60,34 88,86 32,86" stroke={resolvedCover.accent} strokeWidth="3.5" />
            <circle cx="60" cy="68" r="8" fill="rgba(255,255,255,0.88)" />
          </>
        )}
      </svg>
    </div>
  );
};
