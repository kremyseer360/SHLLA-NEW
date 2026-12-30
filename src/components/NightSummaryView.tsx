import React, { useMemo, useState } from 'react';
import { Copy, Crown, Flame, ImageDown, MoonStar, Sparkles, Trophy } from 'lucide-react';
import type { ArchiveRecord } from '../types/shilla';
import { generateResultsCardDataUrl } from '../utils/canvasExport';
import { buildNightSummary, formatNightSummaryText, type NightSummaryRange } from '../utils/newGames';

interface NightSummaryViewProps {
  archive: ArchiveRecord[];
  squadName: string;
  onOpenWheelForLoser: (loserName: string) => void;
  onOpenPreview: (dataUrl: string, title: string) => void;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

const RANGE_OPTIONS: Array<{ id: NightSummaryRange; label: string }> = [
  { id: 'today', label: 'اليوم' },
  { id: 'last24h', label: 'آخر 24 ساعة' },
  { id: 'week', label: 'الأسبوع' },
  { id: 'all', label: 'الكل' },
];

export function NightSummaryView({
  archive,
  squadName,
  onOpenWheelForLoser,
  onOpenPreview,
  onToast,
}: NightSummaryViewProps) {
  const [range, setRange] = useState<NightSummaryRange>('today');
  const [exporting, setExporting] = useState(false);

  const summary = useMemo(() => buildNightSummary(archive, range), [archive, range]);

  const handleCopyWhatsApp = () => {
    const text = formatNightSummaryText(summary, squadName || 'شِلّة بلس');
    navigator.clipboard?.writeText(text).catch(() => {});
    onToast('تم نسخ ملخص السهرة للمشاركة على واتساب', 'ok');
  };

  const handleExportCard = async () => {
    if (summary.totalMatches === 0) {
      onToast('لا توجد مباريات مؤرشفة في هذه الفترة بعد', 'info');
      return;
    }
    setExporting(true);
    try {
      const rangeLabel = RANGE_OPTIONS.find((r) => r.id === range)?.label || 'اليوم';
      const dataUrl = await generateResultsCardDataUrl({
        title: `ملخص سهرة ${squadName || 'الشلة'}`,
        subtitle: `${rangeLabel} · ${summary.totalMatches} مباريات · ${summary.totalRounds} جولة`,
        badgeText: summary.topGame ? `🔥 ${summary.topGame.label}` : 'شِلّة بلس',
        rows: summary.standings.slice(0, 6).map((p, idx) => ({
          label: `#${idx + 1} ${p.name}`,
          value: `${p.wins} فوز / ${p.losses} خسارة`,
          highlight: idx === 0,
          negative: p.netPoints < 0,
        })),
        footer: summary.victim ? `ضحية السهرة: ${summary.victim.name} 😅 · شِلّة بلس` : 'شِلّة بلس · جلسة ولا أروع',
      });
      if (dataUrl) {
        onOpenPreview(dataUrl, 'بطاقة ملخص السهرة');
      } else {
        onToast('تعذر توليد بطاقة الصورة', 'err');
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5 animate-enter">
      {/* Header + Filter Chips */}
      <div className="lounge-card rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold flex items-center gap-2">
              <MoonStar className="w-5 h-5 text-[var(--accent-gold)]" />
              <span>ملخص نهاية السهرة</span>
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              يجمع كل مباريات الفترة تلقائياً في بطاقة جاهزة للمشاركة على واتساب.
            </p>
          </div>
          <div className="flex gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              disabled={summary.totalMatches === 0}
              className="h-9 px-3.5 rounded-xl bg-[var(--accent-emerald-soft)] border border-[var(--accent-emerald)]/35 text-[var(--accent-emerald)] text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>نسخ للواتساب</span>
            </button>
            <button
              type="button"
              onClick={handleExportCard}
              disabled={summary.totalMatches === 0 || exporting}
              className="h-9 px-3.5 rounded-xl btn-gold-3d text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <ImageDown className="w-3.5 h-3.5" />
              <span>{exporting ? 'جاري التصميم...' : 'بطاقة صورة'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`h-9 px-3.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                range === opt.id
                  ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] border-[var(--accent-gold)]'
                  : 'bg-[var(--bg-subtle)] border-transparent text-[var(--ink-secondary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {summary.totalMatches === 0 ? (
        <div className="lounge-card rounded-3xl p-10 text-center space-y-2">
          <MoonStar className="w-10 h-10 text-[var(--accent-gold)] mx-auto opacity-60" />
          <div className="font-display font-bold text-base">ما في مباريات مؤرشفة بهالفترة</div>
          <p className="text-xs text-[var(--ink-muted)] max-w-sm mx-auto">
            اضغط زر «أرشفة» بعد أي جيم تركس أو طرنيب أو بلوت، ورح ينجمع لك هون ملخص كامل تلقائياً — أو جرّب اختيار «الكل».
          </p>
        </div>
      ) : (
        <>
          {/* Spotlight KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="lounge-card rounded-2xl p-4 border border-[var(--accent-gold)]/45 space-y-1.5">
              <div className="text-[11px] font-bold text-[var(--accent-gold)] flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5" />
                <span>نجم السهرة</span>
              </div>
              <div className="font-display font-extrabold text-xl truncate">{summary.mvp?.name || '—'}</div>
              <div className="text-xs text-[var(--ink-secondary)]">
                {summary.mvp ? (
                  <>
                    <span className="num">{summary.mvp.wins}</span> فوز · <span className="num">{summary.mvp.winRate}%</span>
                  </>
                ) : ''}
              </div>
            </div>

            <div className="lounge-card rounded-2xl p-4 border border-[var(--accent-rose)]/35 space-y-1.5">
              <div className="text-[11px] font-bold text-[var(--accent-rose)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>أكثر خسارة / الضحية</span>
              </div>
              <div className="font-display font-extrabold text-xl truncate">{summary.victim?.name || 'لا يوجد'}</div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--ink-secondary)]">
                  {summary.victim ? (
                    <>
                      <span className="num">{summary.victim.losses}</span> خسارة
                    </>
                  ) : 'الكل متعادل'}
                </span>
                {summary.victim && (
                  <button
                    type="button"
                    onClick={() => onOpenWheelForLoser(summary.victim!.name)}
                    className="h-7 px-2.5 rounded-lg bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] text-[10px] font-bold cursor-pointer"
                  >
                    🎡 عجلة الأحكام
                  </button>
                )}
              </div>
            </div>

            <div className="lounge-card rounded-2xl p-4 border border-[var(--accent-emerald)]/35 space-y-1.5">
              <div className="text-[11px] font-bold text-[var(--accent-emerald)] flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" />
                <span>إحصائيات الليلة</span>
              </div>
              <div className="font-display font-extrabold text-xl">
                <span className="num">{summary.totalMatches}</span>{' '}
                <span>{summary.totalMatches === 1 ? 'مباراة' : 'مباريات'}</span>
              </div>
              <div className="text-xs text-[var(--ink-secondary)]">
                <span className="num">{summary.totalRounds}</span> جولة · {summary.topGame?.label || '—'}
              </div>
            </div>
          </div>

          {/* Cumulative Standings */}
          <div className="lounge-card rounded-3xl p-5 space-y-3">
            <h3 className="font-display font-bold text-sm flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[var(--accent-gold)]" />
              <span>ترتيب السهرة التراكمي</span>
            </h3>
            <div className="divide-y divide-[var(--border-hairline)]">
              {summary.standings.map((p, idx) => (
                <div key={p.name} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg text-xs font-extrabold num flex items-center justify-center shrink-0 ${
                        idx === 0
                          ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold truncate">{p.name}</div>
                      <div className="text-[11px] text-[var(--ink-muted)]">
                        <span className="num">{p.matches}</span> {p.matches === 1 ? 'مباراة' : 'مباريات'} · نسبة الفوز <span className="num">{p.winRate}%</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <div className="text-xs font-extrabold flex items-center justify-end gap-1">
                      <span className="text-[var(--accent-emerald)]"><span className="num">{p.wins}</span> ف</span>
                      <span className="text-[var(--ink-muted)]">/</span>
                      <span className="text-[var(--accent-rose)]"><span className="num">{p.losses}</span> خ</span>
                    </div>
                    <div dir="ltr" className="text-[11px] num text-[var(--ink-secondary)]">
                      {p.netPoints >= 0 ? `+${p.netPoints}` : p.netPoints}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Game breakdown */}
          {summary.gameBreakdown.length > 0 && (
            <div className="lounge-card rounded-3xl p-5 space-y-2.5">
              <h3 className="font-display font-bold text-sm">الألعاب اللي انلعبت</h3>
              <div className="flex flex-wrap gap-2">
                {summary.gameBreakdown.map((g) => (
                  <span
                    key={g.key}
                    className="h-9 px-3.5 rounded-xl lounge-subtle text-xs font-bold flex items-center gap-2"
                  >
                    <span>{g.label}</span>
                    <span className="num text-[var(--accent-gold)]">{g.count}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
