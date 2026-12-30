import React from 'react';
import { Crown, Heart, Sparkles, Store } from 'lucide-react';

export function CreditsBanner() {
  return (
    <section
      dir="ltr"
      aria-label="Application Credits"
      className="pt-2 pb-1 animate-stagger"
      style={{ animationDelay: '380ms' }}
    >
      <div className="credits-animated-frame relative rounded-[28px] p-[1.5px] shadow-[0_20px_50px_-24px_rgba(0,0,0,0.65)]">
        <div className="credits-sweep relative overflow-hidden rounded-[26.5px] bg-[linear-gradient(145deg,rgba(255,252,246,0.96)_0%,rgba(238,247,242,0.95)_52%,rgba(249,238,242,0.96)_100%)] dark:bg-[linear-gradient(145deg,#07231a_0%,#0b0f11_52%,#260a14_100%)] px-5 py-6 sm:px-8 sm:py-7 text-center">
          {/* Soft ambient glowing orbs */}
          <div
            aria-hidden="true"
            className="credits-orb pointer-events-none absolute -top-12 -left-10 w-36 h-36 rounded-full bg-emerald-500/20 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="credits-orb pointer-events-none absolute -bottom-14 -right-10 w-40 h-40 rounded-full bg-rose-500/20 blur-2xl"
            style={{ animationDelay: '-4.5s' }}
          />
          <div
            aria-hidden="true"
            className="credits-orb pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-24 rounded-full bg-amber-400/12 blur-3xl"
            style={{ animationDelay: '-2.2s' }}
          />

          {/* Floating card suits in corners */}
          <span
            aria-hidden="true"
            className="credits-suit-bob pointer-events-none absolute top-3.5 left-4 text-lg sm:text-xl text-emerald-700/25 dark:text-[#35c493]/30 select-none"
            style={{ ['--sr' as string]: '-12deg', ['--sd' as string]: '6.5s' }}
          >
            ♠
          </span>
          <span
            aria-hidden="true"
            className="credits-suit-bob pointer-events-none absolute top-3.5 right-4 text-lg sm:text-xl text-rose-700/25 dark:text-[#e05677]/32 select-none"
            style={{ ['--sr' as string]: '14deg', ['--sd' as string]: '7.6s', animationDelay: '-1.8s' }}
          >
            ♥
          </span>
          <span
            aria-hidden="true"
            className="credits-suit-bob pointer-events-none absolute bottom-3 left-5 text-base sm:text-lg text-amber-700/25 dark:text-[#e8b84b]/28 select-none"
            style={{ ['--sr' as string]: '8deg', ['--sd' as string]: '8.2s', animationDelay: '-3.1s' }}
          >
            ♦
          </span>
          <span
            aria-hidden="true"
            className="credits-suit-bob pointer-events-none absolute bottom-3 right-5 text-base sm:text-lg text-emerald-800/22 dark:text-[#e8b84b]/26 select-none"
            style={{ ['--sr' as string]: '-10deg', ['--sd' as string]: '7.1s', animationDelay: '-0.9s' }}
          >
            ♣
          </span>

          {/* Content */}
          <div className="relative z-10 flex flex-col items-center">
            {/* Glowing Crown / Store crest */}
            <div className="credits-crown-pulse mb-3.5 w-12 h-12 rounded-2xl bg-gradient-to-br from-[#f6d374] via-[#d99d24] to-[#7a1632] p-[1px]">
              <div className="w-full h-full rounded-[15px] bg-[#0b1f18] flex items-center justify-center">
                <Crown className="w-5 h-5 text-[#f6d374]" />
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.22em] text-[#8f6410] dark:text-[#e8b84b]/90 mb-1.5">
              <Sparkles className="w-3 h-3" />
              <span>App Created By</span>
              <Sparkles className="w-3 h-3" />
            </div>

            <h3 className="credits-brand-text font-display text-2xl sm:text-3xl font-black tracking-tight leading-tight flex items-center justify-center gap-2">
              <Store className="w-5 h-5 sm:w-6 sm:h-6 text-[#b57d0e] dark:text-[#f2cc6b] shrink-0" />
              <span>Tech Zone Store</span>
            </h3>

            {/* Divider line */}
            <div className="my-4 flex items-center justify-center gap-2 w-full max-w-[240px]">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#b57d0e]/45 to-[#b57d0e]/70 dark:via-[#e8b84b]/35 dark:to-[#e8b84b]/75" />
              <span className="text-[11px] text-[#b57d0e] dark:text-[#e8b84b]">✦</span>
              <span className="h-px flex-1 bg-gradient-to-l from-transparent via-[#b57d0e]/45 to-[#b57d0e]/70 dark:via-[#e8b84b]/35 dark:to-[#e8b84b]/75" />
            </div>

            {/* Creator & Special Thanks rows */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-3.5 w-full">
              <div className="w-full sm:w-auto px-4 py-2 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-[#e8b84b]/25 backdrop-blur-md">
                <span className="block text-[9px] font-semibold uppercase tracking-[0.18em] text-[var(--ink-muted)]">
                  Developed By
                </span>
                <span className="block text-sm sm:text-[15px] font-extrabold text-[var(--ink-primary)] tracking-wide mt-0.5">
                  Karem Yseer
                </span>
              </div>

              <div className="w-full sm:w-auto px-4 py-2 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-[#e05677]/28 backdrop-blur-md">
                <span className="inline-flex items-center justify-center gap-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-rose)]">
                  <Heart className="w-2.5 h-2.5 fill-current" />
                  <span>Special Thanks To</span>
                </span>
                <span className="block text-sm sm:text-[15px] font-extrabold text-[var(--ink-primary)] tracking-wide mt-0.5">
                  Ghaith Serawan
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
