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
}

interface GoldSpark {
  id: number;
  left: string;
  size: string;
  duration: string;
  delay: string;
}

const RISING_SUITS: RisingSuitItem[] = [
  { id: 1, Icon: Heart, left: '5%', size: 'w-6 h-6 sm:w-8 sm:h-8', colorDark: '#a62646', colorLight: '#8c1b37', duration: '21s', delay: '-2s' },
  { id: 2, Icon: Crown, left: '15%', size: 'w-6 h-6 sm:w-7 sm:h-7', colorDark: '#dfb14c', colorLight: '#b07b12', duration: '26s', delay: '-7s' },
  { id: 3, Icon: Spade, left: '27%', size: 'w-7 h-7 sm:w-9 sm:h-9', colorDark: '#178762', colorLight: '#0c5e42', duration: '23s', delay: '-11s' },
  { id: 4, Icon: Diamond, left: '41%', size: 'w-6 h-6 sm:w-8 sm:h-8', colorDark: '#9e2240', colorLight: '#851833', duration: '24s', delay: '-4s' },
  { id: 5, Icon: Club, left: '55%', size: 'w-7 h-7 sm:w-9 sm:h-9', colorDark: '#147a57', colorLight: '#0b543b', duration: '22s', delay: '-9s' },
  { id: 6, Icon: Heart, left: '68%', size: 'w-6 h-6 sm:w-8 sm:h-8', colorDark: '#b82d4d', colorLight: '#941e3a', duration: '27s', delay: '-14s' },
  { id: 7, Icon: Spade, left: '79%', size: 'w-6 h-6 sm:w-8 sm:h-8', colorDark: '#1a966c', colorLight: '#0e694a', duration: '25s', delay: '-17s' },
  { id: 8, Icon: Diamond, left: '90%', size: 'w-6 h-6 sm:w-7 sm:h-7', colorDark: '#dfb14c', colorLight: '#b07b12', duration: '20s', delay: '-6s' },
  { id: 9, Icon: Club, left: '34%', size: 'w-5 h-5 sm:w-6 sm:h-6', colorDark: '#0f6a4b', colorLight: '#0a4d36', duration: '29s', delay: '-19s' },
  { id: 10, Icon: Crown, left: '84%', size: 'w-5 h-5 sm:w-6 sm:h-6', colorDark: '#e8b84b', colorLight: '#a9740c', duration: '28s', delay: '-13s' },
];

const FLOATING_CARDS: FloatingGlassCard[] = [
  { id: 1, rank: 'A', Suit: Spade, left: '7%', size: 'w-14 h-20 sm:w-20 sm:h-28', tone: 'emerald', duration: '34s', delay: '-6s', blurClass: '' },
  { id: 2, rank: 'A', Suit: Heart, left: '84%', size: 'w-16 h-22 sm:w-22 sm:h-30', tone: 'burgundy', duration: '38s', delay: '-16s', blurClass: '' },
  { id: 3, rank: 'K', Suit: Diamond, left: '22%', size: 'w-12 h-17 sm:w-16 sm:h-23', tone: 'burgundy', duration: '42s', delay: '-26s', blurClass: 'opacity-80' },
  { id: 4, rank: 'Q', Suit: Club, left: '66%', size: 'w-13 h-18 sm:w-17 sm:h-24', tone: 'emerald', duration: '40s', delay: '-21s', blurClass: 'opacity-80' },
  { id: 5, rank: 'J', Suit: Heart, left: '47%', size: 'w-11 h-16 sm:w-15 sm:h-21', tone: 'gold', duration: '46s', delay: '-3s', blurClass: 'opacity-70' },
  { id: 6, rank: '10', Suit: Spade, left: '92%', size: 'w-11 h-16 sm:w-14 sm:h-20', tone: 'emerald', duration: '44s', delay: '-31s', blurClass: 'opacity-75' },
];

const GOLD_SPARKS: GoldSpark[] = [
  { id: 1, left: '10%', size: 'w-1 h-1', duration: '14s', delay: '-1s' },
  { id: 2, left: '22%', size: 'w-1.5 h-1.5', duration: '18s', delay: '-8s' },
  { id: 3, left: '36%', size: 'w-1 h-1', duration: '16s', delay: '-4s' },
  { id: 4, left: '49%', size: 'w-1 h-1', duration: '20s', delay: '-12s' },
  { id: 5, left: '62%', size: 'w-1.5 h-1.5', duration: '15s', delay: '-6s' },
  { id: 6, left: '74%', size: 'w-1 h-1', duration: '19s', delay: '-10s' },
  { id: 7, left: '86%', size: 'w-1 h-1', duration: '17s', delay: '-3s' },
  { id: 8, left: '94%', size: 'w-1.5 h-1.5', duration: '21s', delay: '-14s' },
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
 * Luxury VIP playing-card lounge animated background:
 * - Deep emerald baize & royal burgundy velvet ambient pools
 * - Fine card-table diamond lattice fading into AMOLED obsidian
 * - Translucent 3D-drifting playing cards (A♠, A♥, K♦, Q♣, J♥, 10♠)
 * - Rising classic card suits & gentle antique-gold dust motes
 */
export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
    >
      {/* Drifting Velvet Ambient Light Wells (Deep Green + Burgundy + Gold) */}
      <div
        className="aurora-orb-a absolute -top-36 -right-28 w-[54vw] h-[54vw] max-w-[780px] max-h-[780px] rounded-full blur-[115px]"
        style={{ background: 'radial-gradient(circle, var(--aurora-1) 0%, transparent 68%)' }}
      />
      <div
        className="aurora-orb-b absolute -bottom-40 -left-28 w-[56vw] h-[56vw] max-w-[820px] max-h-[820px] rounded-full blur-[120px]"
        style={{ background: 'radial-gradient(circle, var(--aurora-2) 0%, transparent 68%)' }}
      />
      <div
        className="aurora-orb-c absolute top-[24%] left-[26%] w-[42vw] h-[42vw] max-w-[600px] max-h-[600px] rounded-full blur-[125px]"
        style={{ background: 'radial-gradient(circle, var(--aurora-3) 0%, transparent 72%)' }}
      />
      <div
        className="aurora-orb-d absolute bottom-[10%] right-[14%] w-[44vw] h-[44vw] max-w-[640px] max-h-[640px] rounded-full blur-[125px]"
        style={{ background: 'radial-gradient(circle, var(--aurora-4) 0%, transparent 70%)' }}
      />

      {/* Classic Royal Playing-Card Diamond Weave Lattice (faded softly at edges) */}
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

      {/* Subtle Floating 3D Glass Playing Cards */}
      {FLOATING_CARDS.map(({ id, rank, Suit, left, size, tone, duration, delay, blurClass }) => {
        const styleTone = CARD_TONE_CLASS[tone];
        return (
          <div
            key={id}
            className={`luxury-card-rise absolute -bottom-36 ${size} ${blurClass}`}
            style={{
              left,
              ['--dur' as string]: duration,
              ['--delay' as string]: delay,
            }}
          >
            <div
              className={`w-full h-full rounded-2xl border backdrop-blur-[2px] p-1.5 sm:p-2 flex flex-col justify-between shadow-[0_18px_36px_-18px_rgba(0,0,0,0.75)] ${styleTone.card}`}
            >
              {/* Inner hairline royal border */}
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
      {RISING_SUITS.map(({ id, Icon, left, size, colorDark, colorLight, duration, delay }) => (
        <span
          key={id}
          className={`suit-rise absolute -bottom-16 ${size}`}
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

      {/* Gentle Antique-Gold Dust Motes */}
      {GOLD_SPARKS.map(({ id, left, size, duration, delay }) => (
        <span
          key={id}
          className={`gold-mote absolute -bottom-4 ${size} rounded-full bg-[#e8b84b] shadow-[0_0_8px_rgba(232,184,75,0.65)]`}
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
