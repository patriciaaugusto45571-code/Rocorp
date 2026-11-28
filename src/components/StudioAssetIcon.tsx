import React from 'react';
import { StudioAssetDef } from '../three/studioAssets';

interface StudioAssetIconProps {
  asset: StudioAssetDef;
  size?: number;
}

export const StudioAssetIcon: React.FC<StudioAssetIconProps> = ({ asset, size = 34 }) => {
  const c = asset.defaultColor;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
      {asset.shapeKind === 'pine' && (
        <>
          <rect x="21" y="34" width="6" height="10" fill="#78350F" />
          <polygon points="24,6 38,24 10,24" fill={c} />
          <polygon points="24,15 41,35 7,35" fill={c} fillOpacity="0.9" />
        </>
      )}
      {asset.shapeKind === 'oak' && (
        <>
          <rect x="21" y="30" width="6" height="13" fill="#78350F" />
          <circle cx="24" cy="20" r="12" fill={c} />
          <circle cx="16" cy="23" r="7" fill={c} fillOpacity="0.88" />
          <circle cx="32" cy="23" r="7" fill={c} fillOpacity="0.88" />
        </>
      )}
      {asset.shapeKind === 'path' && (
        <path d="M10 40 C12 28, 34 26, 36 10" stroke={c} strokeWidth="9" strokeLinecap="round" fill="none" />
      )}
      {asset.shapeKind === 'dock' && (
        <>
          <polygon points="8,32 28,12 40,20 20,40" fill={c} stroke="#451A03" strokeWidth="1.5" />
          <line x1="14" y1="26" x2="26" y2="34" stroke="#451A03" strokeWidth="2" />
          <line x1="21" y1="19" x2="33" y2="27" stroke="#451A03" strokeWidth="2" />
        </>
      )}
      {asset.shapeKind === 'chest' && (
        <>
          <rect x="9" y="20" width="30" height="20" rx="2" fill={c} stroke="#FACC15" strokeWidth="2" />
          <path d="M9 20 C9 12, 39 12, 39 20" fill="#B45309" stroke="#FACC15" strokeWidth="2" />
          <rect x="21" y="18" width="6" height="8" fill="#FACC15" />
        </>
      )}
      {(asset.shapeKind === 'knight' || asset.shapeKind === 'explorer') && (
        <>
          <rect x="17" y="8" width="14" height="12" rx="2" fill="#F3C6A5" />
          <rect x="16" y="6" width="16" height="6" rx="2" fill={c} />
          <rect x="14" y="20" width="20" height="14" rx="2" fill={c} />
          <rect x="15" y="34" width="7" height="10" fill="#1E293B" />
          <rect x="26" y="34" width="7" height="10" fill="#1E293B" />
        </>
      )}
      {asset.shapeKind === 'boat' && (
        <>
          <polygon points="8,32 40,32 34,40 14,40" fill={c} />
          <line x1="24" y1="10" x2="24" y2="32" stroke="#78350F" strokeWidth="2.5" />
          <polygon points="24,10 38,28 24,28" fill="#F8FAFC" />
        </>
      )}
      {asset.shapeKind === 'ruin' && (
        <>
          <rect x="12" y="36" width="24" height="6" fill={c} />
          <rect x="20" y="10" width="8" height="26" fill={c} />
          <rect x="13" y="16" width="22" height="7" fill={c} />
        </>
      )}
      {asset.shapeKind === 'rock' && (
        <polygon points="10,36 16,16 30,14 39,28 34,38 14,38" fill={c} stroke="#CBD5E1" strokeWidth="1" />
      )}
      {asset.shapeKind === 'amphora' && (
        <>
          <ellipse cx="24" cy="28" rx="10" ry="13" fill={c} />
          <rect x="19" y="10" width="10" height="8" rx="2" fill={c} />
        </>
      )}
      {asset.shapeKind === 'house' && (
        <>
          <polygon points="24,8 42,22 6,22" fill={c} />
          <rect x="11" y="22" width="26" height="18" fill="#EFE8D8" />
          <rect x="20" y="28" width="8" height="12" fill="#78350F" />
        </>
      )}
      {asset.shapeKind === 'tower' && (
        <>
          <polygon points="24,6 35,16 13,16" fill="#2563EB" />
          <rect x="15" y="16" width="18" height="26" fill={c} />
        </>
      )}
      {asset.shapeKind === 'coin' && (
        <>
          <circle cx="24" cy="24" r="14" fill={c} stroke="#FEF08A" strokeWidth="2.5" />
          <rect x="21" y="16" width="6" height="16" rx="2" fill="#A16207" />
        </>
      )}
      {asset.shapeKind === 'crystal' && (
        <polygon points="24,6 36,24 24,42 12,24" fill={c} stroke="#E0F2FE" strokeWidth="1.5" />
      )}
      {asset.shapeKind === 'tent' && (
        <>
          <polygon points="24,10 40,24 8,24" fill="#F8FAFC" />
          <rect x="11" y="24" width="26" height="16" fill={c} />
        </>
      )}
      {asset.shapeKind === 'lamp' && (
        <>
          <rect x="22" y="16" width="4" height="26" fill={c} />
          <circle cx="24" cy="13" r="6" fill="#FACC15" />
        </>
      )}
      {asset.shapeKind === 'platform' && (
        <polygon points="8,24 24,16 40,24 24,32" fill={c} stroke="#94A3B8" strokeWidth="1.5" />
      )}
      {asset.shapeKind === 'fence' && (
        <>
          <rect x="12" y="14" width="5" height="24" fill={c} />
          <rect x="31" y="14" width="5" height="24" fill={c} />
          <rect x="8" y="20" width="32" height="4" fill={c} />
          <rect x="8" y="29" width="32" height="4" fill={c} />
        </>
      )}
      {asset.shapeKind === 'campfire' && (
        <>
          <polygon points="24,10 34,30 14,30" fill={c} />
          <rect x="11" y="31" width="26" height="6" rx="2" fill="#78716C" />
        </>
      )}
      {asset.shapeKind === 'bridge' && (
        <>
          <rect x="6" y="22" width="36" height="8" rx="2" fill={c} />
          <rect x="10" y="30" width="6" height="10" fill="#64748B" />
          <rect x="32" y="30" width="6" height="10" fill="#64748B" />
        </>
      )}
      {asset.shapeKind === 'flag' && (
        <>
          <rect x="14" y="8" width="4" height="34" fill="#CBD5E1" />
          <polygon points="18,10 38,16 18,24" fill={c} />
        </>
      )}
    </svg>
  );
};
