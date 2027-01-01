import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  FileJson,
  FileSpreadsheet,
  Palette,
  RotateCcw,
  Search,
  Share2,
  Smartphone,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ArchiveGameKey, ArchiveRecord, DebtItem, ShillaAppState, ThemePalette } from '../types/shilla';
import { buildArchiveCsv } from '../utils/gameRules';
import { downloadTextFile } from '../utils/storage';
import { PWAInstallButton } from './PWAControls';
import { StatsPanel } from './StatsPanel';
import { VoiceSettingsCard } from './VoiceSettingsCard';
import { usePWAInstall } from '../hooks/usePWAInstall';

const PALETTE_OPTIONS: Array<{ id: ThemePalette; name: string; desc: string; swatch: string }> = [
  { id: 'emerald', name: 'زمردي ملكي', desc: 'الأخضر المخملي مع الذهبي', swatch: 'linear-gradient(135deg,#0b241d,#1fa97a,#e8b339)' },
  { id: 'ruby', name: 'ياقوتي ليلي', desc: 'العنابي الدافئ مع الذهبي', swatch: 'linear-gradient(135deg,#280b15,#e35e79,#f0b754)' },
  { id: 'sapphire', name: 'كحلي ذهبي', desc: 'الأزرق العميق الفاخر', swatch: 'linear-gradient(135deg,#0b1c36,#3ea2e5,#efc052)' },
  { id: 'amoled', name: 'أموليد صافي', desc: 'أسود نقي لتوفير البطارية', swatch: 'linear-gradient(135deg,#000000,#18181b,#e8b339)' },
];

const GAME_NAMES: Record<ArchiveGameKey, string> = {
  trix: 'تركس عادي',
  complex: 'تركس كمبلكس',
  syrian: 'طرنيب سوري 41',
  classic: 'طرنيب عادي',
  baloot: 'بلوت',
  free: 'عدّاد حر',
};

interface ArchiveViewProps {
  state: ShillaAppState;
  onPaletteChange: (palette: ThemePalette) => void;
  onToggleSfx: () => void;
  onDeleteArchive: (id: string) => void;
  onShareArchiveRecord: (record: ArchiveRecord) => void;
  onAddDebt: (debt: Omit<DebtItem, 'id' | 'createdAt' | 'settled'>) => void;
  onToggleDebt: (id: string) => void;
  onDeleteDebt: (id: string) => void;
  onImportBackup: (data: Partial<ShillaAppState>) => void;
  onResetTables: () => void;
  onClearLocalArchive: () => void;
  onFactoryReset: () => void;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

export function ArchiveView({
  state,
  onPaletteChange,
  onToggleSfx,
  onDeleteArchive,
  onShareArchiveRecord,
  onAddDebt,
  onToggleDebt,
  onDeleteDebt,
  onImportBackup,
  onResetTables,
  onClearLocalArchive,
  onFactoryReset,
  onToast,
}: ArchiveViewProps) {
  const { isInstalled } = usePWAInstall();
  const [filterGame, setFilterGame] = useState<'all' | ArchiveGameKey>('all');
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'archive' | 'debts' | 'android'>('archive');
  const [confirmAction, setConfirmAction] = useState<'tables' | 'archive' | 'factory' | null>(null);

  // Debt form
  const activePlayers = state.tables[state.activeTable]?.players || state.tables.table1.players;
  const [from, setFrom] = useState(activePlayers[0]);
  const [to, setTo] = useState(activePlayers[1]);
  useEffect(() => {
    if (!activePlayers.includes(from)) setFrom(activePlayers[0] || '');
    if (!activePlayers.includes(to)) setTo(activePlayers[1] || activePlayers[0] || '');
  }, [activePlayers, from, to]);
  const [item, setItem] = useState('شاورما / كولا');
  const [amount, setAmount] = useState('');

  const importRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.archive.filter((rec) => {
      if (filterGame !== 'all' && rec.game !== filterGame) return false;
      if (!q) return true;
      return (
        rec.title.toLowerCase().includes(q) ||
        rec.winnerName.toLowerCase().includes(q) ||
        rec.participants.join(' ').toLowerCase().includes(q)
      );
    });
  }, [state.archive, filterGame, query]);

  const handleExportCsv = () => {
    const csv = buildArchiveCsv(
      filtered.map((r) => ({
        date: new Date(r.date).toLocaleDateString('ar-EG'),
        game: GAME_NAMES[r.game],
        table: r.table === 'table1' ? 'طاولة 1' : 'طاولة 2',
        mode: r.modeLabel,
        participants: r.participants.join(' | '),
        scores: r.scores.join(' | '),
        winner: r.winnerName,
        rounds: r.rounds,
        summary: r.summary,
      }))
    );
    downloadTextFile('shilla-plus-archive.csv', csv, 'text/csv;charset=utf-8');
    onToast('تم تصدير ملف CSV محمي لإكسل', 'ok');
  };

  const handleExportJson = () => {
    downloadTextFile(
      `shilla-plus-backup-v${state.version}.json`,
      JSON.stringify(state, null, 2),
      'application/json'
    );
    onToast('تم حفظ النسخة الاحتياطية JSON', 'ok');
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<ShillaAppState>;
        if (!parsed || typeof parsed !== 'object') throw new Error('bad');
        onImportBackup(parsed);
        onToast('تم استيراد النسخة الاحتياطية بنجاح', 'ok');
      } catch {
        onToast('ملف النسخة الاحتياطية غير صالح', 'err');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5 animate-enter">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          {[
            { id: 'archive', label: `الأرشيف (${state.archive.length})` },
            { id: 'debts', label: `العزايم (${state.debts.filter((d) => !d.settled).length})` },
            { id: 'android', label: 'الإعدادات' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'archive' | 'debts' | 'android')}
              className={`h-9 px-3.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                tab === t.id
                  ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--accent-emerald)]" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="h-9 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
            <span>JSON</span>
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="h-9 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>استيراد</span>
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportFile(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {tab === 'archive' && (
        <div className="space-y-4">
          <StatsPanel archive={state.archive} />

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[var(--ink-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="بحث باسم لاعب أو فائز..."
                className="w-full h-10 pr-9 pl-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'trix', 'complex', 'syrian', 'classic', 'baloot', 'free'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setFilterGame(g)}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                    filterGame === g
                      ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                      : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {g === 'all' ? 'الكل' : GAME_NAMES[g]}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="lounge-card rounded-2xl p-10 text-center space-y-1.5">
              <div className="font-display font-bold text-sm">لا توجد مباريات مؤرشفة بعد</div>
              <div className="text-xs text-[var(--ink-muted)]">
                اضغط زر «أرشفة» داخل أي لعبة لحفظ نتيجتها هنا مع إمكانية مشاركتها كصورة.
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filtered.map((rec) => (
                <div key={rec.id} className="lounge-card rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-[var(--accent-gold)] font-semibold">
                        {GAME_NAMES[rec.game]} · {rec.table === 'table1' ? 'ط1' : 'ط2'} · {rec.modeLabel}
                      </div>
                      <h3 className="font-display font-bold text-sm mt-0.5">{rec.title}</h3>
                      <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                        {new Date(rec.date).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onShareArchiveRecord(rec)}
                        className="w-8 h-8 rounded-lg bg-[var(--bg-subtle)] flex items-center justify-center cursor-pointer"
                        aria-label="مشاركة النتيجة كصورة"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteArchive(rec.id)}
                        className="w-8 h-8 rounded-lg bg-[var(--bg-subtle)] text-[var(--ink-muted)] hover:text-[var(--accent-rose)] flex items-center justify-center cursor-pointer"
                        aria-label="حذف السجل"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="lounge-subtle rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--accent-emerald)]">الفائز: {rec.winnerName}</span>
                    <span className="num text-[var(--ink-secondary)]">{rec.scores.join(' | ')}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'debts' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!from.trim() || !to.trim() || !item.trim()) return;
              onAddDebt({
                from: from.trim(),
                to: to.trim(),
                item: item.trim(),
                amount: amount.trim(),
              });
              setAmount('');
            }}
            className="lounge-card rounded-2xl p-4 space-y-3"
          >
            <h3 className="font-display font-bold text-sm">إضافة عزيمة أو حساب بين الشلة</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="على من؟" className="h-10 px-3 rounded-xl bg-[var(--bg-subtle)] text-sm" />
              <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="لمن؟" className="h-10 px-3 rounded-xl bg-[var(--bg-subtle)] text-sm" />
              <input value={item} onChange={(e) => setItem(e.target.value)} placeholder="العزيمة (شاورما/قهوة)" className="h-10 px-3 rounded-xl bg-[var(--bg-subtle)] text-sm" />
              <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="المبلغ (اختياري)" className="h-10 px-3 rounded-xl bg-[var(--bg-subtle)] text-sm" />
            </div>
            <button type="submit" className="h-10 px-5 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] text-xs font-bold cursor-pointer">
              إضافة للسجل
            </button>
          </form>

          {state.debts.length === 0 ? (
            <div className="lounge-card rounded-2xl p-8 text-center text-xs text-[var(--ink-muted)]">
              لا توجد عزايم أو حسابات مسجلة حالياً.
            </div>
          ) : (
            <div className="lounge-card rounded-2xl divide-y divide-[var(--border-hairline)]">
              {state.debts.map((d) => (
                <div key={d.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className={d.settled ? 'line-through opacity-55' : ''}>
                    <span className="font-bold">{d.from}</span>
                    <span className="mx-1.5 text-[var(--ink-muted)]">←</span>
                    <span className="font-bold">{d.to}</span>
                    <span className="mx-2 text-[var(--ink-muted)]">·</span>
                    <span>{d.item}</span>
                    {d.amount && <span className="mr-1.5 num text-[var(--accent-gold)]">({d.amount})</span>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleDebt(d.id)}
                      className={`h-8 px-3 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
                        d.settled
                          ? 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                          : 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{d.settled ? 'إلغاء' : 'تم السداد'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDebt(d.id)}
                      className="w-8 h-8 rounded-lg bg-[var(--bg-subtle)] text-[var(--ink-muted)] hover:text-[var(--accent-rose)] flex items-center justify-center cursor-pointer"
                      aria-label="حذف"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'android' && (
        <div className="space-y-4">
          {/* Theme Palette Presets */}
          <div className="lounge-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Palette className="w-5 h-5 text-[var(--accent-gold)]" />
                <div>
                  <h3 className="font-display font-bold text-sm">ألوان التطبيق (ثيمات مخملية جاهزة)</h3>
                  <p className="text-[11px] text-[var(--ink-muted)]">ألوان مشبّعة ومريحة للعين على شاشات AMOLED</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleSfx}
                className={`h-9 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer ${
                  state.sfxEnabled
                    ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)]/30 text-[var(--accent-emerald)]'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-muted)]'
                }`}
              >
                {state.sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>{state.sfxEnabled ? 'الأصوات مفعّلة' : 'الأصوات مكتومة'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {PALETTE_OPTIONS.map((opt) => {
                const active = state.palette === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onPaletteChange(opt.id)}
                    className={`rounded-2xl p-3 border text-right transition cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-gold-soft)] border-[var(--accent-gold)]'
                        : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div
                      className="h-9 rounded-xl mb-2.5 border border-white/10"
                      style={{ background: opt.swatch }}
                    />
                    <div className="font-bold text-xs flex items-center justify-between">
                      <span>{opt.name}</span>
                      {active && <Check className="w-3.5 h-3.5 text-[var(--accent-gold)]" />}
                    </div>
                    <div className="text-[10px] text-[var(--ink-muted)] mt-0.5">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Arabic Voice Announcer Settings */}
          <VoiceSettingsCard onToast={onToast} />

          {/* App Install & Version Info (hidden when already installed / running inside APK or IPA) */}
          {!isInstalled && (
            <div className="lounge-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--accent-gold-soft)] text-[var(--accent-gold)] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base">
                    تثبيت شِلّة بلس على هاتفك
                  </h3>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5 leading-relaxed">
                    ثبّت التطبيق للوصول السريع من الشاشة الرئيسية وتشغيله حتى بدون إنترنت · الإصدار <span className="num">v{state.version}</span>.
                  </p>
                </div>
              </div>
              <PWAInstallButton />
            </div>
          )}

          {/* Data Management (Safe In-App Confirmation) */}
          <div className="lounge-card rounded-2xl p-5 space-y-3.5 border border-[var(--accent-rose)]/20">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] flex items-center justify-center shrink-0">
                <RotateCcw className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display font-bold text-sm">إدارة البيانات والجلسات</h3>
                <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                  اختر بدء سهرة جديدة بتصفير الطاولات الحالية فقط، أو تنظيف السجلات المحلية.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmAction('tables')}
                className="p-3.5 rounded-xl bg-[var(--accent-gold-soft)] border border-[var(--accent-gold)]/35 text-right space-y-1 hover:border-[var(--accent-gold)] transition cursor-pointer"
              >
                <div className="font-bold text-xs text-[var(--accent-gold)]">بدء سهرة جديدة</div>
                <div className="text-[10px] text-[var(--ink-secondary)]">
                  يصفر الطاولات والبلوت والعدّاد الحر ويحفظ الأرشيف والأسماء.
                </div>
              </button>

              <button
                type="button"
                onClick={() => setConfirmAction('archive')}
                disabled={state.archive.length === 0}
                className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-right space-y-1 hover:border-[var(--accent-rose)]/50 disabled:opacity-45 transition cursor-pointer"
              >
                <div className="font-bold text-xs text-[var(--ink-primary)]">مسح الأرشيف المحلي</div>
                <div className="text-[10px] text-[var(--ink-muted)]">
                  يحذف قائمة المباريات المحفوظة على هذا الجهاز (<span className="num">{state.archive.length}</span>).
                </div>
              </button>

              <button
                type="button"
                onClick={() => setConfirmAction('factory')}
                className="p-3.5 rounded-xl bg-[var(--accent-rose-soft)] border border-[var(--accent-rose)]/35 text-right space-y-1 hover:border-[var(--accent-rose)] transition cursor-pointer"
              >
                <div className="font-bold text-xs text-[var(--accent-rose)]">إعادة ضبط كامل</div>
                <div className="text-[10px] text-[var(--ink-secondary)]">
                  يرجّع التطبيق للحالة الافتراضية على هذا الجهاز.
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Safe In-App Confirmation Modal */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-3xl glass-bar border border-[var(--border-strong)] p-5 space-y-4 animate-enter">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </span>
              <div className="space-y-1">
                <h3 className="font-display font-extrabold text-base">
                  {confirmAction === 'tables'
                    ? 'تصفير الطاولات الحالية؟'
                    : confirmAction === 'archive'
                      ? 'مسح الأرشيف المحلي؟'
                      : 'إعادة ضبط التطبيق بالكامل؟'}
                </h3>
                <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                  {confirmAction === 'tables'
                    ? 'رح تبدأ جلسة جديدة على طاولة 1 وطاولة 2 والبلوت والعدّاد الحر. الأرشيف، العزايم، وأسماء اللاعبين بيضلوا محفوظين.'
                    : confirmAction === 'archive'
                      ? 'رح يتم مسح المباريات المؤرشفة محلياً من هذا الجهاز. يمكنك تصدير نسخة احتياطية JSON قبل المسح.'
                      : 'رح تنمسح البيانات المحلية وترجع الإعدادات الافتراضية (الألوان ووضع الشاشة بيضلوا مثل ما هم).'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="h-10 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  const act = confirmAction;
                  setConfirmAction(null);
                  if (act === 'tables') onResetTables();
                  else if (act === 'archive') onClearLocalArchive();
                  else onFactoryReset();
                }}
                className={`h-10 rounded-xl text-xs font-bold cursor-pointer ${
                  confirmAction === 'tables'
                    ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)]'
                    : 'bg-[var(--accent-rose)] text-white'
                }`}
              >
                تأكيد
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
