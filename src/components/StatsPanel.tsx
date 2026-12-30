import React, { useMemo } from 'react';
import { Award, Crown, Flame, Gamepad2, Medal, TrendingUp, Trophy } from 'lucide-react';
import type { ArchiveGameKey, ArchiveRecord } from '../types/shilla';
import { computeSeasonStats } from '../utils/statsAndRounds';

const GAME_LABELS: Record<ArchiveGameKey, string> = {
  trix: 'تركس عادي',
  complex: 'كمبلكس',
  syrian: 'سوري 41',
  classic: 'طرنيب عادي',
  baloot: 'بلوت',
  free: 'عدّاد حر',
};

const GAME_COLORS: Record<ArchiveGameKey, string> = {
  trix: 'var(--accent-emerald)',
  complex: 'var(--accent-gold)',
  syrian: 'var(--accent-rose)',
  classic: 'var(--accent-sky)',
  baloot: 'var(--accent-amethyst)',
  free: '#34d399',
};

export function StatsPanel({ archive }: { archive: ArchiveRecord[] }) {
  const stats = useMemo(() => computeSeasonStats(archive), [archive]);

  if (stats.totalMatches === 0) {
    return (
      <div className="lounge-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--accent-gold-soft)] text-[var(--accent-gold)] flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-bold text-sm">إحصائيات الشلة وبطل الموسم</h3>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              أرشف أول مباراة ليظهر لك تلقائياً ترتيب الأبطال، أعلى رقم قياسي، ومخطط النقاط.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const maxGameCount = Math.max(1, ...Object.values(stats.gameCounts));
  const chartPoints = stats.recentScores;
  const maxChartScore = Math.max(50, ...chartPoints.map((p) => p.score));

  const svgPoints = chartPoints
    .map((p, idx) => {
      const x =
        chartPoints.length === 1
          ? 160
          : 20 + (idx / (chartPoints.length - 1)) * 280;
      const y = 76 - Math.round((p.score / maxChartScore) * 58);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="space-y-3">
      {/* KPI summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="lounge-card rounded-2xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
            <span>بطل الموسم</span>
            <Crown className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
          </div>
          <div className="font-display font-bold text-base truncate text-[var(--accent-gold)]">
            {stats.topChampion?.name || '—'}
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)] num">
            {stats.topChampion ? `${stats.topChampion.wins} فوز` : '0'}
          </div>
        </div>

        <div className="lounge-card rounded-2xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
            <span>أعلى رقم قياسي</span>
            <Flame className="w-3.5 h-3.5 text-[var(--accent-rose)]" />
          </div>
          <div className="font-display font-bold text-base num text-[var(--accent-emerald)]">
            {stats.highestScoreRecord ? `+${stats.highestScoreRecord.score}` : '0'}
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)] truncate">
            {stats.highestScoreRecord
              ? `${stats.highestScoreRecord.player} · ${GAME_LABELS[stats.highestScoreRecord.game]}`
              : '—'}
          </div>
        </div>

        <div className="lounge-card rounded-2xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
            <span>اللعبة المفضلة</span>
            <Gamepad2 className="w-3.5 h-3.5 text-[var(--accent-amethyst)]" />
          </div>
          <div className="font-display font-bold text-base truncate">
            {stats.mostPlayedGame ? GAME_LABELS[stats.mostPlayedGame.game] : '—'}
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)] num">
            {stats.mostPlayedGame ? `${stats.mostPlayedGame.count} مباريات` : '0'}
          </div>
        </div>

        <div className="lounge-card rounded-2xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
            <span>إجمالي الجلسات</span>
            <TrendingUp className="w-3.5 h-3.5 text-[var(--accent-sky)]" />
          </div>
          <div className="font-display font-bold text-base num">{stats.totalMatches}</div>
          <div className="text-[11px] text-[var(--ink-secondary)] num">
            {stats.totalRounds} جولة مسجّلة
          </div>
        </div>
      </div>

      {/* Leaderboard & Visual Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Leaderboard */}
        <div className="lounge-card rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm">ترتيب الشلة</h3>
            <span className="text-[11px] text-[var(--ink-muted)]">حسب الانتصارات</span>
          </div>
          <div className="space-y-1.5">
            {stats.leaderboard.slice(0, 5).map((p, idx) => (
              <div
                key={p.name}
                className="lounge-subtle rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {idx === 0 ? (
                    <Trophy className="w-4 h-4 text-[var(--accent-gold)] shrink-0" />
                  ) : idx === 1 ? (
                    <Medal className="w-4 h-4 text-slate-400 shrink-0" />
                  ) : idx === 2 ? (
                    <Award className="w-4 h-4 text-amber-700 shrink-0" />
                  ) : (
                    <span className="w-4 text-center num text-[var(--ink-muted)]">{idx + 1}</span>
                  )}
                  <span className="font-bold truncate">{p.name}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0 num">
                  <span className="text-[var(--accent-gold)] font-bold">{p.wins} فوز</span>
                  <span className="text-[var(--ink-muted)]">{p.winRate}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Game Breakdown + Trend Sparkline */}
        <div className="lounge-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm">توزيع الألعاب ومسار القمة</h3>
            <span className="text-[11px] text-[var(--ink-muted)] num">{chartPoints.length} آخر</span>
          </div>

          <div className="space-y-2">
            {(Object.keys(GAME_LABELS) as ArchiveGameKey[]).map((g) => {
              const count = stats.gameCounts[g];
              const pct = Math.round((count / maxGameCount) * 100);
              return (
                <div key={g} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[var(--ink-secondary)]">{GAME_LABELS[g]}</span>
                    <span className="num text-[var(--ink-muted)]">{count}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: GAME_COLORS[g] }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {chartPoints.length >= 2 && (
            <div className="pt-2 border-t border-[var(--border-hairline)]">
              <svg viewBox="0 0 320 90" className="w-full h-20 overflow-visible" role="img" aria-label="مسار أعلى النقاط">
                <polyline
                  fill="none"
                  stroke="var(--accent-gold)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={svgPoints}
                />
                {chartPoints.map((p, idx) => {
                  const x = 20 + (idx / (chartPoints.length - 1)) * 280;
                  const y = 76 - Math.round((p.score / maxChartScore) * 58);
                  return (
                    <g key={idx}>
                      <circle cx={x} cy={y} r="4" fill="var(--accent-gold)" />
                      <title>{`${p.winner}: ${p.score}`}</title>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
