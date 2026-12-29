import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Crown, Sparkles, TrendingDown, X } from 'lucide-react';
import type { KingdomSummary } from '../utils/statsAndRounds';

/**
 * Apple-style Dynamic Island notification capsule anchored smoothly near the top safe area.
 */
export function DynamicIslandToast({
  msg,
  tone,
}: {
  msg: string;
  tone: 'ok' | 'err' | 'info';
}) {
  const accentRing =
    tone === 'ok'
      ? 'border-emerald-400/45 shadow-[0_14px_38px_-10px_rgba(16,185,129,0.45)]'
      : tone === 'err'
        ? 'border-rose-400/45 shadow-[0_14px_38px_-10px_rgba(244,63,94,0.48)]'
        : 'border-[#e8b84b]/40 shadow-[0_14px_38px_-10px_rgba(232,184,75,0.34)]';

  const iconBg =
    tone === 'ok'
      ? 'bg-emerald-500/20 text-emerald-300'
      : tone === 'err'
        ? 'bg-rose-500/20 text-rose-300'
        : 'bg-[#e8b84b]/20 text-[#f3cb6b]';

  return (
    <div
      key={`${tone}-${msg}`}
      role="status"
      aria-live="polite"
      className={`fixed top-[max(0.65rem,env(safe-area-inset-top))] left-1/2 z-[90] max-w-[92vw] min-w-[180px] px-3.5 py-2 rounded-full bg-[#070a0b]/94 text-[#f3f4f6] border backdrop-blur-2xl flex items-center justify-center gap-2 pointer-events-none animate-dynamic-island ${accentRing}`}
    >
      <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${iconBg}`}>
        {tone === 'ok' ? (
          <CheckCircle2 className="w-3.5 h-3.5" />
        ) : tone === 'err' ? (
          <AlertTriangle className="w-3.5 h-3.5" />
        ) : (
          <Sparkles className="w-3.5 h-3.5" />
        )}
      </span>
      <span className="text-xs font-bold leading-snug text-center">{msg}</span>
    </div>
  );
}

/**
 * Smooth rolling number animation (Apple odometer feel) with cubic ease-out.
 */
export function RollingNumber({
  value,
  format = (n) => (n > 0 ? `+${n}` : String(n)),
  className = '',
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const [display, setDisplay] = useState<number>(value);
  const prevRef = useRef<number>(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    if (start === end) {
      setDisplay(end);
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      prevRef.current = end;
      setDisplay(end);
      return;
    }

    const duration = 420;
    let raf = 0;
    const t0 = performance.now();

    const tick = (now: number) => {
      const elapsed = now - t0;
      const p = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const next = Math.round(start + (end - start) * eased);
      setDisplay(next);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevRef.current = end;
        setDisplay(end);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      prevRef.current = end;
    };
  }, [value]);

  return (
    <span dir="ltr" className={`num tabular-nums ${className}`}>
      {format(display)}
    </span>
  );
}

interface ConfettiPiece {
  id: number;
  left: string;
  color: string;
  width: number;
  height: number;
  driftX: string;
  rot: string;
  dur: string;
  delay: string;
}

const CONFETTI_COLORS = ['#f2c863', '#e8b84b', '#1ea878', '#38d39f', '#fff3d1', '#d94664'];

/**
 * Lightweight gold/emerald celebration confetti overlay triggered when burstKey increments.
 */
export function GoldConfettiBurst({ burstKey }: { burstKey: number }) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (burstKey <= 0) return;
    setActive(true);
    const t = setTimeout(() => setActive(false), 3400);
    return () => clearTimeout(t);
  }, [burstKey]);

  const pieces = useMemo<ConfettiPiece[]>(() => {
    if (!active) return [];
    return Array.from({ length: 28 }, (_, i) => {
      // Deterministic pseudo-random spread per burstKey
      const seed = ((i + 1) * 97 + burstKey * 31) % 100;
      const leftPct = 4 + (i * 92) / 27;
      const drift = ((seed % 60) - 30) * 2.1;
      const rot = 340 + (seed % 5) * 140;
      const dur = 2.1 + (seed % 9) * 0.14;
      const delay = (i % 7) * 0.06;
      return {
        id: i,
        left: `${leftPct.toFixed(1)}%`,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        width: i % 3 === 0 ? 10 : 7,
        height: i % 2 === 0 ? 5 : 11,
        driftX: `${drift.toFixed(0)}px`,
        rot: `${rot}deg`,
        dur: `${dur.toFixed(2)}s`,
        delay: `${delay.toFixed(2)}s`,
      };
    });
  }, [active, burstKey]);

  if (!active || pieces.length === 0) return null;

  return (
    <div
      key={burstKey}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[85] overflow-hidden"
    >
      {pieces.map((p) => (
        <span
          key={p.id}
          className="absolute top-0 rounded-xs animate-confetti"
          style={
            {
              left: p.left,
              width: p.width,
              height: p.height,
              backgroundColor: p.color,
              boxShadow: `0 0 8px ${p.color}66`,
              '--cf-x': p.driftX,
              '--cf-r': p.rot,
              '--cf-dur': p.dur,
              '--cf-delay': p.delay,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/**
 * Compact frosted summary banner shown when a kingdom concludes.
 */
export function KingdomSummaryBanner({
  summary,
  onClose,
}: {
  summary: KingdomSummary | null;
  onClose: () => void;
}) {
  if (!summary) return null;

  return (
    <div className="rounded-2xl p-3.5 bg-gradient-to-br from-[#231907]/92 via-[#0f1715]/92 to-[#092019]/92 border border-[#e8b84b]/40 shadow-[0_18px_40px_-18px_rgba(232,184,75,0.4)] animate-reveal-panel gold-shimmer-card">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#f3cb6b]">
            <Crown className="w-3.5 h-3.5 shrink-0" />
            <span>انتهت مملكة {summary.ownerName}</span>
            {summary.nextOwnerName && (
              <span className="text-[#c5d0dc] font-normal">
                · نبدأ مع {summary.nextOwnerName}
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            {summary.starName && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 font-bold">
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>نجم المملكة: {summary.starName}</span>
                <span dir="ltr" className="num inline-block">
                  {summary.starDelta > 0 ? `+${summary.starDelta}` : summary.starDelta}
                </span>
              </span>
            )}
            {summary.heaviestName && summary.heaviestDelta < 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200 font-bold">
                <TrendingDown className="w-3 h-3 shrink-0" />
                <span>أكثر خصم: {summary.heaviestName}</span>
                <span dir="ltr" className="num inline-block">{summary.heaviestDelta}</span>
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 flex items-center justify-center shrink-0 cursor-pointer transition"
          aria-label="إغلاق ملخص المملكة"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
