import React from 'react';
import { SurfacePadId } from '../types/drum';

interface PadSilhouetteProps {
  padId: SurfacePadId;
  color: string;
  className?: string;
}

/**
 * Custom vector silhouettes faithfully matching the printed artwork
 * on the Rixton 7-pad roll-up electronic drum kit.
 */
export const PadSilhouette: React.FC<PadSilhouetteProps> = ({ padId, color, className = 'w-11 h-11' }) => {
  switch (padId) {
    case 'hihat':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          {/* Rod */}
          <line x1="32" y1="8" x2="32" y2="52" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
          {/* Top cymbal */}
          <ellipse cx="32" cy="24" rx="20" ry="6.5" fill={color} fillOpacity="0.88" />
          <ellipse cx="32" cy="22.5" rx="6.5" ry="2.6" fill="#171A21" fillOpacity="0.45" />
          {/* Bottom cymbal */}
          <path d="M13 28.5 C19 33, 45 33, 51 28.5" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
          {/* Tripod base */}
          <path d="M32 45 L21 56 M32 45 L43 56 M25 56 L39 56" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'crash':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          {/* Tilted crash cymbal */}
          <g transform="rotate(-14 32 32)">
            <line x1="32" y1="14" x2="32" y2="50" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
            <ellipse cx="32" cy="27" rx="23" ry="8" fill={color} fillOpacity="0.9" />
            <ellipse cx="32" cy="25" rx="7.5" ry="3.2" fill="#171A21" fillOpacity="0.38" />
            <ellipse cx="32" cy="27" rx="15" ry="4.5" stroke="#171A21" strokeOpacity="0.28" strokeWidth="1.4" />
          </g>
        </svg>
      );

    case 'snare':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          {/* Snare drum shell */}
          <rect x="10" y="21" width="44" height="22" rx="4" fill={color} fillOpacity="0.88" />
          {/* Top rim ellipse */}
          <ellipse cx="32" cy="21" rx="22" ry="6.5" fill={color} stroke="#171A21" strokeWidth="2.2" />
          <ellipse cx="32" cy="21" rx="16.5" ry="4" fill="#171A21" fillOpacity="0.22" />
          {/* Bottom rim curve */}
          <path d="M10 43 C10 47.5, 54 47.5, 54 43" stroke={color} strokeWidth="3" strokeLinecap="round" />
          {/* Tension rods / lugs */}
          <line x1="17" y1="25" x2="17" y2="42" stroke="#171A21" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="27" y1="27" x2="27" y2="44" stroke="#171A21" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="37" y1="27" x2="37" y2="44" stroke="#171A21" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="47" y1="25" x2="47" y2="42" stroke="#171A21" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'tom1':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          {/* High Tom shell */}
          <rect x="13" y="20" width="38" height="24" rx="4" fill={color} fillOpacity="0.88" />
          <ellipse cx="32" cy="20" rx="19" ry="6" fill={color} stroke="#171A21" strokeWidth="2.2" />
          <ellipse cx="32" cy="20" rx="14" ry="3.6" fill="#171A21" fillOpacity="0.2" />
          <path d="M13 44 C13 48.5, 51 48.5, 51 44" stroke={color} strokeWidth="3" strokeLinecap="round" />
          {/* Side lugs */}
          <circle cx="21" cy="33" r="2.2" fill="#171A21" />
          <circle cx="32" cy="34.5" r="2.2" fill="#171A21" />
          <circle cx="43" cy="33" r="2.2" fill="#171A21" />
        </svg>
      );

    case 'tom2':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          {/* Mid Tom shell (slightly wider/deeper than Tom 1) */}
          <rect x="11" y="18" width="42" height="27" rx="4.5" fill={color} fillOpacity="0.88" />
          <ellipse cx="32" cy="18" rx="21" ry="6.5" fill={color} stroke="#171A21" strokeWidth="2.2" />
          <ellipse cx="32" cy="18" rx="15.5" ry="4" fill="#171A21" fillOpacity="0.2" />
          <path d="M11 45 C11 50, 53 50, 53 45" stroke={color} strokeWidth="3" strokeLinecap="round" />
          {/* Side lugs */}
          <line x1="20" y1="25" x2="20" y2="41" stroke="#171A21" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="32" y1="26" x2="32" y2="43" stroke="#171A21" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="44" y1="25" x2="44" y2="41" stroke="#171A21" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'ride':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          {/* Ride cymbal with pronounced bell */}
          <line x1="32" y1="12" x2="32" y2="52" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="32" cy="29" rx="24" ry="8.5" fill={color} fillOpacity="0.9" />
          <path d="M24 27 C24 21.5, 40 21.5, 40 27" fill={color} stroke="#171A21" strokeWidth="1.8" />
          <ellipse cx="32" cy="29.5" rx="16.5" ry="5" stroke="#171A21" strokeOpacity="0.28" strokeWidth="1.4" />
        </svg>
      );

    case 'tom3':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          {/* Floor Tom with standing legs */}
          <line x1="16" y1="34" x2="12" y2="56" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
          <line x1="48" y1="34" x2="52" y2="56" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
          <line x1="32" y1="44" x2="32" y2="57" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
          <rect x="14" y="13" width="36" height="32" rx="4" fill={color} fillOpacity="0.88" />
          <ellipse cx="32" cy="13" rx="18" ry="5.8" fill={color} stroke="#171A21" strokeWidth="2.2" />
          <ellipse cx="32" cy="13" rx="13" ry="3.5" fill="#171A21" fillOpacity="0.2" />
          <path d="M14 45 C14 49, 50 49, 50 45" stroke={color} strokeWidth="2.8" strokeLinecap="round" />
          <line x1="22" y1="20" x2="22" y2="40" stroke="#171A21" strokeWidth="2" strokeLinecap="round" />
          <line x1="42" y1="20" x2="42" y2="40" stroke="#171A21" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
};
