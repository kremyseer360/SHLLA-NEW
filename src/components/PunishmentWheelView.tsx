import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Plus, RotateCcw, Sparkles, Trash2, Trophy } from 'lucide-react';
import { computeWheelSpin, DEFAULT_PUNISHMENTS } from '../utils/newGames';
import { playSfx } from '../utils/sfx';
import { GoldConfettiBurst } from './AppleEffects';

interface PunishmentWheelViewProps {
  players: string[];
  initialLoser?: string | null;
  punishments: string[];
  onUpdatePunishments: (next: string[]) => void;
  sfxEnabled?: boolean;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

const SLICE_COLORS = [
  '#0e4532',
  '#5a152a',
  '#1b365d',
  '#4d360d',
  '#183c34',
  '#471439',
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeSlice(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
}

export function PunishmentWheelView({
  players,
  initialLoser,
  punishments,
  onUpdatePunishments,
  sfxEnabled = true,
  onToast,
}: PunishmentWheelViewProps) {
  const items = punishments.length >= 2 ? punishments : DEFAULT_PUNISHMENTS;
  const [selectedLoser, setSelectedLoser] = useState<string>(initialLoser || players[0] || '');
  useEffect(() => {
    if (players.length > 0 && selectedLoser && !players.includes(selectedLoser)) {
      setSelectedLoser(players[0]);
    }
  }, [players, selectedLoser]);
  const [customLoser, setCustomLoser] = useState('');
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);
  const [newPunishment, setNewPunishment] = useState('');
  const timerRef = useRef<number | null>(null);

  const activeLoserName = customLoser.trim() || selectedLoser || players[0] || 'الخاسر';

  const slices = useMemo(() => {
    const seg = 360 / items.length;
    return items.map((text, idx) => {
      const start = idx * seg;
      const end = (idx + 1) * seg;
      const mid = start + seg / 2;
      const labelPos = polarToCartesian(160, 160, 102, mid);
      const short = text.length > 15 ? `${text.slice(0, 14)}…` : text;
      return {
        text,
        short,
        path: describeSlice(160, 160, 148, start, end),
        color: SLICE_COLORS[idx % SLICE_COLORS.length],
        mid,
        labelPos,
      };
    });
  }, [items]);

  const handleSpin = () => {
    if (spinning || items.length < 2) return;
    setResult(null);
    setSpinning(true);
    playSfx('tap', sfxEnabled);

    const { winnerIndex, nextAngle } = computeWheelSpin(rotation, items.length, Math.random(), 6);
    setRotation(nextAngle);

    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setSpinning(false);
      setResult(items[winnerIndex]);
      setConfettiKey((k) => k + 1);
      playSfx('win', sfxEnabled);
    }, 3650);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPunishment.trim();
    if (!trimmed) return;
    if (items.length >= 16) {
      onToast('الحد الأقصى 16 حكماً في العجلة', 'info');
      return;
    }
    onUpdatePunishments([...items, trimmed]);
    setNewPunishment('');
    playSfx('save', sfxEnabled);
    onToast('تمت إضافة الحكم للعجلة', 'ok');
  };

  const handleDelete = (idx: number) => {
    if (items.length <= 2) {
      onToast('لازم يضل حكمين على الأقل بالعجلة', 'info');
      return;
    }
    onUpdatePunishments(items.filter((_, i) => i !== idx));
  };

  const handleCopyResult = () => {
    if (!result) return;
    const msg = `🎡 عجلة الأحكام — شِلّة بلس\n😅 على: ${activeLoserName}\n🔥 الحكم: ${result}`;
    navigator.clipboard?.writeText(msg).catch(() => {});
    onToast('تم نسخ الحكم للمشاركة على واتساب', 'ok');
  };

  return (
    <div className="space-y-5 animate-enter">
      <GoldConfettiBurst burstKey={confettiKey} />

      {/* Loser selector */}
      <div className="lounge-card rounded-3xl p-5 space-y-3">
        <div>
          <h2 className="font-display text-xl font-extrabold flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--accent-gold)]" />
            <span>عجلة أحكام الخاسر</span>
          </h2>
          <p className="text-xs text-[var(--ink-muted)] mt-1">
            اختر الخاسر ودوّر العجلة — وتقدر تعدّل قائمة الأحكام على مزاج شلتكم.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {players.map((p) => {
            const active = !customLoser.trim() && selectedLoser === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setCustomLoser('');
                  setSelectedLoser(p);
                }}
                className={`h-9 px-3.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-rose-soft)] border-[var(--accent-rose)] text-[var(--accent-rose)]'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)]'
                }`}
              >
                {p}
              </button>
            );
          })}
          <input
            value={customLoser}
            onChange={(e) => setCustomLoser(e.target.value)}
            placeholder="أو اسم آخر..."
            className="h-9 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs w-36"
          />
        </div>
      </div>

      {/* Wheel centerpiece */}
      <div className="lounge-card rounded-3xl p-5 sm:p-6 flex flex-col items-center gap-5">
        <div className="relative w-[290px] h-[290px] sm:w-[330px] sm:h-[330px] flex items-center justify-center">
          {/* Top Pointer Needle */}
          <div
            aria-hidden="true"
            className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[24px] border-t-[#f5d37d] drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)]"
          />

          {/* Outer gold bezel */}
          <div className="w-full h-full rounded-full p-2 bg-gradient-to-br from-[#f3c85c] via-[#b8841b] to-[#6d142e] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.75)]">
            <div className="w-full h-full rounded-full overflow-hidden bg-[#0a1412]">
              <svg
                viewBox="0 0 320 320"
                className="w-full h-full"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: spinning ? 'transform 3.6s cubic-bezier(0.16, 0.88, 0.22, 1)' : 'none',
                }}
              >
                {slices.map((s, idx) => (
                  <g key={idx}>
                    <path d={s.path} fill={s.color} stroke="rgba(232,184,75,0.45)" strokeWidth="1.5" />
                    <text
                      x={s.labelPos.x}
                      y={s.labelPos.y}
                      fill="#f8eed2"
                      fontSize={items.length > 10 ? '9.5' : '10.5'}
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${s.mid - 90}, ${s.labelPos.x}, ${s.labelPos.y})`}
                    >
                      {s.short}
                    </text>
                  </g>
                ))}
                <circle cx="160" cy="160" r="24" fill="#13110d" stroke="#f5d37d" strokeWidth="3" />
                <text x="160" y="161" fill="#f5d37d" fontSize="14" textAnchor="middle" dominantBaseline="middle">
                  👑
                </text>
              </svg>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSpin}
          disabled={spinning}
          className="h-12 px-8 rounded-2xl btn-gold-3d font-display font-extrabold text-sm flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Sparkles className="w-4 h-4" />
          <span>{spinning ? 'العجلة عم تدور...' : `دوّر العجلة لـ ${activeLoserName}`}</span>
        </button>

        {result && (
          <div className="w-full max-w-md rounded-2xl p-4 bg-[var(--accent-gold-soft)] border border-[var(--accent-gold)]/45 text-center space-y-2.5 animate-reveal-panel">
            <div className="text-[11px] font-bold text-[var(--accent-gold)] flex items-center justify-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              <span>الحكم على {activeLoserName}</span>
            </div>
            <div className="font-display font-extrabold text-lg text-[var(--ink-primary)]">{result}</div>
            <button
              type="button"
              onClick={handleCopyResult}
              className="h-9 px-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
              <span>نسخ الحكم للواتساب</span>
            </button>
          </div>
        )}
      </div>

      {/* Custom punishments manager */}
      <div className="lounge-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold text-sm">قائمة الأحكام ({items.length})</h3>
          <button
            type="button"
            onClick={() => {
              onUpdatePunishments(DEFAULT_PUNISHMENTS);
              onToast('تمت استعادة الأحكام الافتراضية', 'info');
            }}
            className="text-[11px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--accent-gold)] flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>استعادة الافتراضي</span>
          </button>
        </div>

        <form onSubmit={handleAdd} className="flex gap-2">
          <input
            value={newPunishment}
            onChange={(e) => setNewPunishment(e.target.value)}
            placeholder="أضف حكماً جديداً من عندكم..."
            className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm"
          />
          <button
            type="submit"
            className="h-10 px-4 rounded-xl bg-[var(--accent-emerald-soft)] border border-[var(--accent-emerald)]/35 text-[var(--accent-emerald)] text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة</span>
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {items.map((text, idx) => (
            <div
              key={`${idx}_${text}`}
              className="lounge-subtle rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
            >
              <span className="truncate font-medium">{text}</span>
              <button
                type="button"
                onClick={() => handleDelete(idx)}
                className="w-7 h-7 rounded-lg text-[var(--ink-muted)] hover:text-[var(--accent-rose)] flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="حذف الحكم"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
