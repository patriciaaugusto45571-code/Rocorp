import React, { useState } from 'react';
import { GameDefinition } from '../types/rocorp';

interface GameIconArtProps {
  game: GameDefinition;
  className?: string;
}

export const GameIconArt: React.FC<GameIconArtProps> = ({ game, className = '' }) => {
  const [imgError, setImgError] = useState(false);

  if (game.thumbnailUrl && !imgError) {
    return (
      <img
        src={game.thumbnailUrl}
        alt={game.title}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`object-cover w-full h-full select-none ${className}`}
      />
    );
  }

  // Bespoke isometric low-poly SVG emblem art (zero emojis) for remaining games & AI-generated games
  const p = game.iconPreset?.primaryHex || '#2563EB';
  const s = game.iconPreset?.secondaryHex || '#0F172A';
  const motif = game.iconPreset?.motif || 'village';

  return (
    <div
      className={`relative w-full h-full overflow-hidden flex items-center justify-center ${className}`}
      style={{
        background: `linear-gradient(145deg, ${p} 0%, #0B1120 68%, ${s} 100%)`,
      }}
    >
      <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
        {/* Isometric Low-Poly Ground Diamond */}
        <polygon points="60,18 104,44 60,70 16,44" fill={p} fillOpacity="0.35" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
        <polygon points="16,44 60,70 60,100 16,74" fill="#0F172A" fillOpacity="0.65" />
        <polygon points="104,44 60,70 60,100 104,74" fill="#1E293B" fillOpacity="0.75" />

        {motif === 'obby' && (
          <>
            <polygon points="34,56 54,46 66,53 46,63" fill="#FACC15" />
            <polygon points="56,42 76,32 88,39 68,49" fill="#38BDF8" />
            <polygon points="44,28 64,18 76,25 56,35" fill="#FFFFFF" />
          </>
        )}

        {motif === 'forest' && (
          <>
            <polygon points="40,68 48,34 56,68" fill="#15803D" />
            <polygon points="62,72 72,28 82,72" fill="#22C55E" />
            <polygon points="50,76 60,40 70,76" fill="#16A34A" />
            <polygon points="60,52 66,60 60,68 54,60" fill="#38BDF8" />
          </>
        )}

        {motif === 'volcano' && (
          <>
            <polygon points="26,80 50,32 70,32 94,80" fill="#57534E" />
            <polygon points="50,32 70,32 64,44 56,44" fill="#F97316" />
            <polygon points="56,22 64,22 68,32 52,32" fill="#FACC15" fillOpacity="0.8" />
          </>
        )}

        {motif === 'city' && (
          <>
            <rect x="28" y="34" width="16" height="44" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.2" />
            <rect x="50" y="22" width="20" height="56" fill="#0F172A" stroke="#3B82F6" strokeWidth="1.5" />
            <rect x="76" y="40" width="16" height="38" fill="#1E293B" stroke="#60A5FA" strokeWidth="1.2" />
            <rect x="55" y="30" width="4" height="4" fill="#38BDF8" />
            <rect x="62" y="30" width="4" height="4" fill="#38BDF8" />
            <rect x="55" y="40" width="4" height="4" fill="#38BDF8" />
          </>
        )}

        {motif === 'arctic' && (
          <>
            <polygon points="30,68 46,36 62,68" fill="#E0F2FE" />
            <polygon points="52,72 72,30 92,72" fill="#BAE6FD" />
            <circle cx="60" cy="64" r="10" fill="#06B6D4" stroke="#FFFFFF" strokeWidth="2" />
          </>
        )}

        {motif !== 'obby' && motif !== 'forest' && motif !== 'volcano' && motif !== 'city' && motif !== 'arctic' && (
          <>
            {/* Classic low-poly alpine structure & hill */}
            <polygon points="34,64 60,36 86,64" fill={p} stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" />
            <rect x="42" y="64" width="36" height="22" fill="#F8FAFC" fillOpacity="0.92" />
            <rect x="55" y="70" width="10" height="16" fill="#0F172A" />
          </>
        )}
      </svg>
    </div>
  );
};
