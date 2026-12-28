import React from 'react';
import type { AccountAvatarId } from '../types/shilla';

interface IconProps {
  className?: string;
  active?: boolean;
}

/**
 * Shared royal metallic gradient definitions mounted once per view (via AppShell)
 * so every luxury SVG emblem renders crisp antique-gold, burgundy wine, and deep emerald finishes.
 */
export function LuxurySvgDefs() {
  return (
    <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
      <defs>
        <linearGradient id="shl-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fde69b" />
          <stop offset="42%" stopColor="#e8b84b" />
          <stop offset="100%" stopColor="#a06d12" />
        </linearGradient>
        <linearGradient id="shl-gold-soft" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f5d57a" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#be8720" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id="shl-emerald" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#35d19b" />
          <stop offset="50%" stopColor="#13855f" />
          <stop offset="100%" stopColor="#073d2b" />
        </linearGradient>
        <linearGradient id="shl-burgundy" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e04f72" />
          <stop offset="48%" stopColor="#8c1c39" />
          <stop offset="100%" stopColor="#420a1a" />
        </linearGradient>
        <linearGradient id="shl-sapphire" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6ac4ff" />
          <stop offset="52%" stopColor="#1c6fa8" />
          <stop offset="100%" stopColor="#0b2d52" />
        </linearGradient>
        <linearGradient id="shl-ivory" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f4ece0" />
          <stop offset="100%" stopColor="#a89e92" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** الصالة — Royal arched card-lounge crest */
export function LuxuryLoungeIcon({ className = 'w-6 h-6', active = false }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 13.5L14 5.5L23 13.5V22.5C23 23.3 22.3 24 21.5 24H6.5C5.7 24 5 23.3 5 22.5V13.5Z"
        fill={active ? 'url(#shl-gold)' : 'currentColor'}
        fillOpacity={active ? 0.24 : 0.14}
        stroke={active ? 'url(#shl-gold)' : 'currentColor'}
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M10.5 24V16.8C10.5 14.9 12.05 13.4 14 13.4C15.95 13.4 17.5 14.9 17.5 16.8V24"
        fill={active ? 'url(#shl-emerald)' : 'currentColor'}
        fillOpacity={active ? 0.92 : 0.24}
        stroke={active ? 'url(#shl-gold)' : 'currentColor'}
        strokeWidth="1.5"
      />
      <path
        d="M14 2.8L15.1 4.4L14 5.9L12.9 4.4L14 2.8Z"
        fill={active ? 'url(#shl-gold)' : 'currentColor'}
      />
    </svg>
  );
}

/** تركس — Sculpted faceted spade emblem */
export function LuxurySpadeIcon({ className = 'w-6 h-6', active = false }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M14 3.5C14 3.5 6 10.6 6 15.6C6 18.4 8.1 20.5 10.6 20.5C11.9 20.5 12.9 19.9 13.5 19.2L12.2 23.8C12.1 24.2 12.4 24.5 12.8 24.5H15.2C15.6 24.5 15.9 24.2 15.8 23.8L14.5 19.2C15.1 19.9 16.1 20.5 17.4 20.5C19.9 20.5 22 18.4 22 15.6C22 10.6 14 3.5 14 3.5Z"
        fill={active ? 'url(#shl-emerald)' : 'currentColor'}
        fillOpacity={active ? 1 : 0.22}
        stroke={active ? 'url(#shl-gold)' : 'currentColor'}
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path
        d="M14 6.5C14 6.5 9.2 11.4 8.8 14.8"
        stroke={active ? '#fde69b' : 'currentColor'}
        strokeOpacity={active ? 0.65 : 0.3}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** طرنيب — Regal 3-point crown with burgundy jewel inlay */
export function LuxuryCrownIcon({ className = 'w-6 h-6', active = false }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.5 19.5L6.5 9.2L11.2 13.8L14 6.5L16.8 13.8L21.5 9.2L23.5 19.5C23.6 20.3 23 21 22.2 21H5.8C5 21 4.4 20.3 4.5 19.5Z"
        fill={active ? 'url(#shl-gold)' : 'currentColor'}
        fillOpacity={active ? 0.96 : 0.22}
        stroke={active ? '#fde69b' : 'currentColor'}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <rect
        x="5.5"
        y="22.1"
        width="17"
        height="2.6"
        rx="1.3"
        fill={active ? 'url(#shl-gold)' : 'currentColor'}
        fillOpacity={active ? 0.95 : 0.38}
      />
      <circle cx="14" cy="16.5" r="2.1" fill={active ? 'url(#shl-burgundy)' : 'currentColor'} stroke={active ? '#fde69b' : 'none'} strokeWidth="0.7" />
      <circle cx="6.2" cy="7.4" r="1.5" fill={active ? 'url(#shl-gold)' : 'currentColor'} />
      <circle cx="14" cy="4.6" r="1.7" fill={active ? 'url(#shl-gold)' : 'currentColor'} />
      <circle cx="21.8" cy="7.4" r="1.5" fill={active ? 'url(#shl-gold)' : 'currentColor'} />
    </svg>
  );
}

/** الغرفة / المزامنة — Royal diamond broadcast beacon */
export function LuxurySyncIcon({ className = 'w-6 h-6', active = false }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M7.8 20.2C4.4 16.8 4.4 11.2 7.8 7.8M20.2 7.8C23.6 11.2 23.6 16.8 20.2 20.2"
        stroke={active ? 'url(#shl-emerald)' : 'currentColor'}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeOpacity={active ? 0.95 : 0.5}
      />
      <path
        d="M10.5 17.5C8.55 15.55 8.55 12.45 10.5 10.5M17.5 10.5C19.45 12.45 19.45 15.55 17.5 17.5"
        stroke={active ? 'url(#shl-gold)' : 'currentColor'}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M14 9.8L18.2 14L14 18.2L9.8 14L14 9.8Z"
        fill={active ? 'url(#shl-gold)' : 'currentColor'}
        fillOpacity={active ? 0.95 : 0.35}
        stroke={active ? '#fde69b' : 'currentColor'}
        strokeWidth="1.2"
      />
    </svg>
  );
}

/** الأرشيف — Royal velvet ledger book with gold clasp */
export function LuxuryArchiveIcon({ className = 'w-6 h-6', active = false }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect
        x="5.5"
        y="4.5"
        width="17"
        height="19"
        rx="3.2"
        fill={active ? 'url(#shl-burgundy)' : 'currentColor'}
        fillOpacity={active ? 0.92 : 0.16}
        stroke={active ? 'url(#shl-gold)' : 'currentColor'}
        strokeWidth="1.65"
      />
      <path d="M10 4.5V23.5" stroke={active ? '#fde69b' : 'currentColor'} strokeOpacity={active ? 0.72 : 0.35} strokeWidth="1.2" />
      <path
        d="M13 10H19M13 14H19M13 18H16.8"
        stroke={active ? '#fde69b' : 'currentColor'}
        strokeWidth="1.65"
        strokeLinecap="round"
      />
      <circle cx="19" cy="18" r="1.2" fill={active ? 'url(#shl-gold)' : 'currentColor'} />
    </svg>
  );
}

/** تركس كمبلكس — Layered royal golden twin cards */
export function LuxuryComplexIcon({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect
        x="5"
        y="7.5"
        width="14.5"
        height="19"
        rx="3"
        transform="rotate(-10 5 7.5)"
        fill="url(#shl-burgundy)"
        stroke="url(#shl-gold)"
        strokeWidth="1.5"
      />
      <rect
        x="12.5"
        y="5.5"
        width="14.5"
        height="19.5"
        rx="3"
        transform="rotate(6 12.5 5.5)"
        fill="url(#shl-emerald)"
        stroke="url(#shl-gold)"
        strokeWidth="1.6"
      />
      <path
        d="M19.2 11.2L22.2 15.2L19.2 19.2L16.2 15.2L19.2 11.2Z"
        fill="url(#shl-gold)"
      />
    </svg>
  );
}

/** طرنيب سوري 41 — Sculpted burgundy wine heart jewel */
export function LuxuryHeartIcon({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 26.5C16 26.5 5.5 19.8 5.5 12.2C5.5 8.5 8.4 5.8 11.8 5.8C13.8 5.8 15.3 6.8 16 8.2C16.7 6.8 18.2 5.8 20.2 5.8C23.6 5.8 26.5 8.5 26.5 12.2C26.5 19.8 16 26.5 16 26.5Z"
        fill="url(#shl-burgundy)"
        stroke="url(#shl-gold)"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M10.2 10.6C9.5 11.4 9.3 12.6 9.7 13.7"
        stroke="#fde69b"
        strokeOpacity="0.7"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** طرنيب عادي — Faceted royal sapphire-gold diamond gem */
export function LuxuryDiamondIcon({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 3.5L26 16L16 28.5L6 16L16 3.5Z"
        fill="url(#shl-sapphire)"
        stroke="url(#shl-gold)"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M16 8.2L21.5 16L16 23.8L10.5 16L16 8.2Z"
        fill="#fde69b"
        fillOpacity="0.16"
        stroke="#fde69b"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
    </svg>
  );
}

/** نادي / سباتي — Royal emerald clover club */
export function LuxuryClubIcon({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="16" cy="10.2" r="5" fill="url(#shl-emerald)" stroke="url(#shl-gold)" strokeWidth="1.4" />
      <circle cx="10.4" cy="17.2" r="4.8" fill="url(#shl-emerald)" stroke="url(#shl-gold)" strokeWidth="1.4" />
      <circle cx="21.6" cy="17.2" r="4.8" fill="url(#shl-emerald)" stroke="url(#shl-gold)" strokeWidth="1.4" />
      <path d="M16 17.5L13.4 26.5H18.6L16 17.5Z" fill="url(#shl-gold)" />
    </svg>
  );
}

/** جوهرة / حساب مميز */
export function LuxuryGemIcon({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M9.5 6.5H22.5L27 13L16 26.5L5 13L9.5 6.5Z"
        fill="url(#shl-burgundy)"
        stroke="url(#shl-gold)"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path d="M5.5 13H26.5M12.5 6.5L16 26M19.5 6.5L16 26" stroke="#fde69b" strokeOpacity="0.45" strokeWidth="1" />
    </svg>
  );
}

export const AVATAR_OPTIONS: Array<{ id: AccountAvatarId; label: string; bg: string }> = [
  { id: 'crown', label: 'التاج', bg: 'from-[#422a08] via-[#261705] to-[#120b03]' },
  { id: 'spade', label: 'السباتي', bg: 'from-[#0d4633] via-[#07291e] to-[#04140f]' },
  { id: 'heart', label: 'الكبة', bg: 'from-[#5c1228] via-[#310a16] to-[#14040a]' },
  { id: 'diamond', label: 'الديناري', bg: 'from-[#10385e] via-[#092038] to-[#04101c]' },
  { id: 'club', label: 'البستوني', bg: 'from-[#104230] via-[#08241a] to-[#04120d]' },
  { id: 'gem', label: 'الياقوتة', bg: 'from-[#4d102a] via-[#290818] to-[#12040a]' },
];

export function AccountAvatarGlyph({
  avatar,
  size = 'md',
}: {
  avatar: AccountAvatarId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const opt = AVATAR_OPTIONS.find((a) => a.id === avatar) || AVATAR_OPTIONS[0];
  const dims =
    size === 'xs'
      ? 'w-6 h-6 rounded-lg'
      : size === 'sm'
        ? 'w-8 h-8 rounded-xl'
        : size === 'lg'
          ? 'w-14 h-14 rounded-2xl'
          : 'w-10 h-10 rounded-xl';
  const iconSize =
    size === 'xs'
      ? 'w-4 h-4'
      : size === 'sm'
        ? 'w-5 h-5'
        : size === 'lg'
          ? 'w-8 h-8'
          : 'w-6 h-6';

  return (
    <div
      className={`${dims} shrink-0 bg-gradient-to-br ${opt.bg} border border-[#e8b84b]/45 flex items-center justify-center shadow-[0_1px_0_rgba(253,230,155,0.28)_inset,0_6px_14px_-6px_rgba(0,0,0,0.85)]`}
    >
      {avatar === 'spade' && <LuxurySpadeIcon active className={iconSize} />}
      {avatar === 'heart' && <LuxuryHeartIcon className={iconSize} />}
      {avatar === 'diamond' && <LuxuryDiamondIcon className={iconSize} />}
      {avatar === 'club' && <LuxuryClubIcon className={iconSize} />}
      {avatar === 'gem' && <LuxuryGemIcon className={iconSize} />}
      {avatar === 'crown' && <LuxuryCrownIcon active className={iconSize} />}
    </div>
  );
}
