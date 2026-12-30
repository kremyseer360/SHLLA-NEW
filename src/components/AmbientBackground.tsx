import React from 'react';
import { Club, Crown, Diamond, Heart, Spade } from 'lucide-react';

interface RisingSuitItem {
  id: number;
  Icon: React.FC<{ className?: string; fill?: string; strokeWidth?: number }>;
  left: string;
  size: string;
  colorDark: string;
  colorLight: string;
  duration: string;
  delay: string;
  desktopOnly?: boolean;
}

interface FloatingGlassCard {
  id: number;
  rank: string;
  Suit: React.FC<{ className?: string; fill?: string; strokeWidth?: number }>;
  left: string;
  size: string;
  tone: 'burgundy' | 'emerald' | 'gold';
  duration: string;
  delay: string;
  blurClass: string;
  desktopOnly?: boolean;
}

interface GoldSpark {
  id: number;
  left: string;
  size: string;
  duration: string;
  delay: string;
  desktopOnly?: boolean;
}

const RISING_SUITS: RisingSuitItem[] = [
  { id: 1, Icon: Heart, left: '6%', size: 'w-6 h-6 sm:w-8 sm:h-8', colorDark: '#a62646', colorLight: '#8c1b37', duration: '24s', delay: '-2s' },
  { id: 2, Icon: Crown, left: '19%', size: 'w-6 h-6 sm:w-7 sm:h-7', colorDark: '#dfb14c', colorLight: '#b07b12', duration: '28s', delay: '-7s', desktopOnly: true },
  { id: 3, Icon: Spade, left: '29%', size: 'w-7 h-7 sm:w-9 sm:h-9', colorDark: '#178762', colorLight: '#0c5e42', duration: '26s', delay: '-11s' },
  { id: 4, Icon: Diamond, left: '44%', size: 'w-6 h-6 sm:w-8 sm:h-8', colorDark: '#9e2240', colorLight: '#851833', duration: '27s', delay: '-4s', desktopOnly: true },
  { id: 5, Icon: Club, left: '56%', size: 'w-7 h-7 sm:w-9 sm:h-9', colorDark: '#147a57', colorLight: '#0b543b', duration: '25s', delay: '-9s' },
  { id: 6, Icon: Heart, left: '70%', size: 'w-6 h-6 sm:w-8 sm:h-8', colorDark: '#b82d4d', colorLight: '#941e3a', duration: '29s', delay: '-14s', desktopOnly: true },
  { id: 7, Icon: Spade, left: '80%', size: 'w-6 h-6 sm:w-8 sm:h-8', colorDark: '#1a966c', colorLight: '#0e694a', duration: '27s', delay: '-17s' },
  { id: 8, Icon: Diamond, left: '91%', size: 'w-6 h-6 sm:w-7 sm:h-7', colorDark: '#dfb14c', colorLight: '#b07b12', duration: '23s', delay: '-6s', desktopOnly: true },
];

const FLOATING_CARDS: FloatingGlassCard[] = [
  { id: 1, rank: 'A', Suit: Spade, left: '7%', size: 'w-14 h-20 sm:w-20 sm:h-28', tone: 'emerald', duration: '36s', delay: '-6s', blurClass: '' },
  { id: 2, rank: 'A', Suit: Heart, left: '82%', size: 'w-15 h-21 sm:w-22 sm:h-30', tone: 'burgundy', duration: '40s', delay: '-16s', blurClass: '' },
  { id: 3, rank: 'K', Suit: Diamond, left: '24%', size: 'w-12 h-17 sm:w-16 sm:h-23', tone: 'burgundy', duration: '44s', delay: '-26s', blurClass: 'opacity-80', desktopOnly: true },
  { id: 4, rank: 'Q', Suit: Club, left: '66%', size: 'w-13 h-18 sm:w-17 sm:h-24', tone: 'emerald', duration: '42s', delay: '-21s', blurClass: 'opacity-80', desktopOnly: true },
  { id: 5, rank: 'J', Suit: Heart, left: '47%', size: 'w-11 h-16 sm:w-15 sm:h-21', tone: 'gold', duration: '46s', delay: '-3s', blurClass: 'opacity-70' },
];

const GOLD_SPARKS: GoldSpark[] = [
  { id: 1, left: '12%', size: 'w-1 h-1', duration: '18s', delay: '-1s' },
  { id: 2, left: '34%', size: 'w-1.5 h-1.5', duration: '22s', delay: '-8s' },
  { id: 3, left: '58%', size: 'w-1 h-1', duration: '20s', delay: '-4s', desktopOnly: true },
  { id: 4, left: '74%', size: 'w-1 h-1', duration: '23s', delay: '-10s' },
  { id: 5, left: '89%', size: 'w-1.5 h-1.5', duration: '24s', delay: '-14s', desktopOnly: true },
];

const CARD_TONE_CLASS: Record<FloatingGlassCard['tone'], { card: string; ink: string }> = {
  burgundy: {
    card: 'bg-gradient-to-br from-[#4d1022]/32 via-[#2b0914]/22 to-[#120409]/18 border-[#c44564]/35 dark:from-[#5c1228]/42 dark:via-[#310a16]/30 dark:to-[#130408]/22 dark:border-[#d45d78]/32',
    ink: 'text-[#8c1b37] dark:text-[#e36c86]',
  },
  emerald: {
    card: 'bg-gradient-to-br from-[#0e4a36]/28 via-[#082c20]/20 to-[#041410]/16 border-[#1f966e]/32 dark:from-[#0f523b]/40 dark:via-[#082e22]/28 dark:to-[#04140f]/20 dark:border-[#24a87b]/30',
    ink: 'text-[#0c5e42] dark:text-[#35c493]',
  },
  gold: {
    card: 'bg-gradient-to-br from-[#614712]/24 via-[#2b1e07]/18 to-[#120d03]/14 border-[#d9a838]/38 dark:from-[#694d14]/34 dark:via-[#2e2108]/24 dark:to-[#120d03]/18 dark:border-[#e8b84b]/34',
    ink: 'text-[#9e6d0b] dark:text-[#f0c762]',
  },
};

/**
 * 60fps Mobile-Safe Luxury VIP Playing-Card Background:
 * - Zero heavy `filter: blur(120px)` layers (uses pure radial-gradients instead!)
 * - Zero nested `backdrop-filter` on moving cards (prevents iOS/Android GPU thrashing)
 * - Strict layout/paint containment so scrolling never stalls
 */
export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
      style={{ contain: 'strict', transform: 'translateZ(0)' }}
    >
      {/* Pure radial-gradient velvet ambient pools (visually rich, near-zero GPU cost) */}
      <div
        className="absolute -top-[18vw] -right-[14vw] w-[72vw] h-[72vw] max-w-[920px] max-h-[920px] rounded-full"
        style={{ background: 'radial-gradient(circle, var(--aurora-1) 0%, transparent 66%)' }}
      />
      <div
        className="absolute -bottom-[20vw] -left-[14vw] w-[74vw] h-[74vw] max-w-[960px] max-h-[960px] rounded-full"
        style={{ background: 'radial-gradient(circle, var(--aurora-2) 0%, transparent 66%)' }}
      />
      <div
        className="absolute top-[22%] left-[20%] w-[56vw] h-[56vw] max-w-[740px] max-h-[740px] rounded-full"
        style={{ background: 'radial-gradient(circle, var(--aurora-3) 0%, transparent 70%)' }}
      />
      <div
        className="hidden sm:block absolute bottom-[8%] right-[12%] w-[54vw] h-[54vw] max-w-[720px] max-h-[720px] rounded-full"
        style={{ background: 'radial-gradient(circle, var(--aurora-4) 0%, transparent 68%)' }}
      />

      {/* Classic Royal Playing-Card Diamond Weave Lattice */}
      <div
        className="absolute inset-0 opacity-[0.04] dark:opacity-[0.075]"
        style={{
          backgroundImage: `
            linear-gradient(135deg, rgba(232,184,75,0.45) 1px, transparent 1px),
            linear-gradient(225deg, rgba(232,184,75,0.45) 1px, transparent 1px)
          `,
          backgroundSize: '56px 56px',
          maskImage: 'radial-gradient(ellipse 85% 75% at 50% 48%, rgba(0,0,0,0.85) 0%, transparent 78%)',
          WebkitMaskImage: 'radial-gradient(ellipse 85% 75% at 50% 48%, rgba(0,0,0,0.85) 0%, transparent 78%)',
        }}
      />

      {/* Fine Table Baize Micro-Vignette for Spotlight Depth */}
      <div
        className="absolute inset-0 dark:opacity-100 opacity-0"
        style={{
          background:
            'radial-gradient(ellipse 90% 80% at 50% 45%, transparent 42%, rgba(0,0,0,0.68) 100%)',
        }}
      />

      {/* Floating Playing Cards (no backdrop-blur for zero GPU composite lag) */}
      {FLOATING_CARDS.map(({ id, rank, Suit, left, size, tone, duration, delay, blurClass, desktopOnly }) => {
        const styleTone = CARD_TONE_CLASS[tone];
        return (
          <div
            key={id}
            className={`luxury-card-rise absolute -bottom-36 ${size} ${blurClass} ${desktopOnly ? 'hidden sm:block' : ''}`}
            style={{
              left,
              ['--dur' as string]: duration,
              ['--delay' as string]: delay,
            }}
          >
            <div
              className={`w-full h-full rounded-2xl border p-1.5 sm:p-2 flex flex-col justify-between shadow-[0_14px_26px_-18px_rgba(0,0,0,0.6)] ${styleTone.card}`}
            >
              <div className="w-full h-full rounded-[10px] border border-[#e8b84b]/20 flex flex-col justify-between p-1 sm:p-1.5">
                <div className={`flex items-center gap-0.5 leading-none font-display font-bold text-[10px] sm:text-xs ${styleTone.ink}`}>
                  <span>{rank}</span>
                  <Suit className="w-2.5 h-2.5 sm:w-3 sm:h-3" fill="currentColor" strokeWidth={1.5} />
                </div>
                <div className={`self-center ${styleTone.ink}`}>
                  <Suit className="w-5 h-5 sm:w-7 sm:h-7" fill="currentColor" strokeWidth={1.4} />
                </div>
                <div className={`self-end rotate-180 flex items-center gap-0.5 leading-none font-display font-bold text-[10px] sm:text-xs ${styleTone.ink}`}>
                  <span>{rank}</span>
                  <Suit className="w-2.5 h-2.5 sm:w-3 sm:h-3" fill="currentColor" strokeWidth={1.5} />
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* Rising Classic Playing-Card Suits & Crowns */}
      {RISING_SUITS.map(({ id, Icon, left, size, colorDark, colorLight, duration, delay, desktopOnly }) => (
        <span
          key={id}
          className={`suit-rise absolute -bottom-16 ${size} ${desktopOnly ? 'hidden sm:block' : ''}`}
          style={{
            left,
            ['--dur' as string]: duration,
            ['--delay' as string]: delay,
            ['--suit-c-dark' as string]: colorDark,
            ['--suit-c-light' as string]: colorLight,
          }}
        >
          <Icon
            className="w-full h-full suit-color-token"
            fill="currentColor"
            strokeWidth={1.5}
          />
        </span>
      ))}

      {/* Gentle Antique-Gold Dust Motes (no animated box-shadow) */}
      {GOLD_SPARKS.map(({ id, left, size, duration, delay, desktopOnly }) => (
        <span
          key={id}
          className={`gold-mote absolute -bottom-4 ${size} rounded-full bg-[#e8b84b] ${desktopOnly ? 'hidden sm:block' : ''}`}
          style={{
            left,
            ['--dur' as string]: duration,
            ['--delay' as string]: delay,
          }}
        />
      ))}
    </div>
  );
}
