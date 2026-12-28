import React, { useState } from 'react';
import { Check, Dices, Shuffle, Users } from 'lucide-react';
import type { DrawPoolState, TableSlot } from '../types/shilla';
import { runSquadDraw } from '../utils/gameRules';

interface DrawViewProps {
  draw: DrawPoolState;
  onUpdateDraw: (next: DrawPoolState) => void;
  onApplyToTable: (slot: TableSlot, players: [string, string, string, string]) => void;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

export function DrawView({ draw, onUpdateDraw, onApplyToTable, onToast }: DrawViewProps) {
  const [rolling, setRolling] = useState(false);

  const filledCount = draw.pool.map((s) => s.trim()).filter(Boolean).length;

  const handleDraw = (kind: 'teams4' | 'pool8') => {
    const clean = draw.pool.map((s) => s.trim()).filter(Boolean);
    if (clean.length < 4) {
      onToast('أدخل 4 أسماء على الأقل لإجراء القرعة.', 'err');
      return;
    }
    setRolling(true);
    setTimeout(() => {
      const source = kind === 'teams4' ? clean.slice(0, 4) : clean.slice(0, 8);
      const res = runSquadDraw(source);
      onUpdateDraw({
        ...draw,
        lastSelected: res.selected,
        lastReserve: res.reserve,
        lastTeams: res.teams,
        history: [
          {
            id: `drw_${Date.now()}`,
            date: Date.now(),
            kind,
            selected: res.selected,
            reserve: res.reserve,
            teams: res.teams || undefined,
          },
          ...draw.history.slice(0, 14),
        ],
      });
      setRolling(false);
      onToast('تمت القرعة العشوائية بنجاح!', 'ok');
    }, 450);
  };

  return (
    <div className="space-y-5 animate-enter">
      <div className="lounge-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold">القرعة العشوائية للشلة</h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              أدخل من 4 إلى 8 أسماء — سيتم اختيار 4 أساسيين ووضع البقية احتياط مع تقسيم فريقين.
            </p>
          </div>
          <span className="num text-xs font-bold text-[var(--accent-gold)]">
            {filledCount} / 8 أسماء
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {draw.pool.map((val, idx) => (
            <div key={idx} className="space-y-1">
              <label className="text-[10px] text-[var(--ink-muted)] block">
                لاعب {idx + 1} {idx >= 4 ? '(اختياري)' : ''}
              </label>
              <input
                value={val}
                onChange={(e) => {
                  const next = [...draw.pool];
                  next[idx] = e.target.value;
                  onUpdateDraw({ ...draw, pool: next });
                }}
                placeholder={`اسم ${idx + 1}`}
                className="w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm"
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={rolling}
            onClick={() => handleDraw('pool8')}
            className="h-11 px-5 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Dices className={`w-4 h-4 ${rolling ? 'animate-spin' : ''}`} />
            <span>سحب 4 من الكل + احتياط</span>
          </button>
          <button
            type="button"
            disabled={rolling}
            onClick={() => handleDraw('teams4')}
            className="h-11 px-5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] font-bold text-sm flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Shuffle className="w-4 h-4" />
            <span>تقسيم أول 4 لفريقين</span>
          </button>
        </div>
      </div>

      {/* Draw Result */}
      {draw.lastTeams && (
        <div className="lounge-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--accent-emerald)]" />
              <span>نتيجة القرعة</span>
            </h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  onApplyToTable(
                    'table1',
                    [
                      draw.lastTeams![0][0],
                      draw.lastTeams![0][1],
                      draw.lastTeams![1][0],
                      draw.lastTeams![1][1],
                    ]
                  )
                }
                className="h-9 px-3 rounded-lg bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>تطبيق على ط1</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onApplyToTable(
                    'table2',
                    [
                      draw.lastTeams![0][0],
                      draw.lastTeams![0][1],
                      draw.lastTeams![1][0],
                      draw.lastTeams![1][1],
                    ]
                  )
                }
                className="h-9 px-3 rounded-lg bg-[var(--bg-subtle)] text-xs font-bold cursor-pointer"
              >
                تطبيق على ط2
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="lounge-subtle rounded-2xl p-4">
              <div className="text-xs font-bold text-[var(--accent-emerald)] mb-1">الفريق الأول</div>
              <div className="font-display text-lg font-bold">
                {draw.lastTeams[0][0]} · {draw.lastTeams[0][1]}
              </div>
            </div>
            <div className="lounge-subtle rounded-2xl p-4">
              <div className="text-xs font-bold text-[var(--accent-sky)] mb-1">الفريق الثاني</div>
              <div className="font-display text-lg font-bold">
                {draw.lastTeams[1][0]} · {draw.lastTeams[1][1]}
              </div>
            </div>
          </div>

          {draw.lastReserve.length > 0 && (
            <div className="pt-3 border-t border-[var(--border-hairline)] text-xs">
              <span className="font-bold text-[var(--ink-secondary)] ml-2">الاحتياط:</span>
              <span className="text-[var(--ink-primary)]">{draw.lastReserve.join(' · ')}</span>
            </div>
          )}
        </div>
      )}

      {draw.history.length > 0 && (
        <div className="lounge-card rounded-2xl p-4 space-y-2">
          <h3 className="font-display font-bold text-sm">آخر السحوبات</h3>
          <div className="divide-y divide-[var(--border-hairline)] text-xs">
            {draw.history.slice(0, 6).map((item) => (
              <div key={item.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{item.selected.join(' · ')}</span>
                {item.reserve.length > 0 && (
                  <span className="text-[var(--ink-muted)]">احتياط: {item.reserve.join('، ')}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
