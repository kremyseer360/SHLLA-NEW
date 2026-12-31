import React, { useState } from 'react';
import { Archive, Plus, RotateCcw, Share2, Trash2, Trophy, Undo2, UserPlus } from 'lucide-react';
import type { FreeCounterState } from '../types/shilla';
import { computeFreeStandings, pickFreeWinner } from '../utils/newGames';
import { playSfx } from '../utils/sfx';
import { GoldConfettiBurst } from './AppleEffects';
import { AnnounceButton } from './AnnounceButton';

interface FreeCounterViewProps {
  state: FreeCounterState;
  onUpdate: (next: FreeCounterState) => void;
  onArchive: () => void;
  onShare: () => void;
  onOpenWheelForLoser: (loserName: string) => void;
  sfxEnabled?: boolean;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

const GAME_PRESETS = ['أونو', 'دومينو', 'كوتشينة', 'بلياردو', 'فيفا / بلايستيشن', 'عدّاد حر'];
const STEP_PRESETS = [-10, -5, -1, 1, 5, 10];

export function FreeCounterView({
  state,
  onUpdate,
  onArchive,
  onShare,
  onOpenWheelForLoser,
  sfxEnabled = true,
  onToast,
}: FreeCounterViewProps) {
  const [newPlayer, setNewPlayer] = useState('');
  const [customDeltas, setCustomDeltas] = useState<Record<number, string>>({});
  const [targetInput, setTargetInput] = useState(state.target ? String(state.target) : '');
  const [confettiKey, setConfettiKey] = useState(0);

  const standings = computeFreeStandings(state.players, state.scores, state.winRule);
  const winner = pickFreeWinner(state.players, state.scores, state.winRule, state.target);
  const lastPlace = standings.length >= 2 ? standings[standings.length - 1] : null;

  const applyDelta = (idx: number, delta: number) => {
    if (!Number.isFinite(delta) || delta === 0) return;
    const nextScores = [...state.scores];
    nextScores[idx] = (nextScores[idx] ?? 0) + delta;
    const deltas = state.players.map((_, i) => (i === idx ? delta : 0));
    const nextWinner = pickFreeWinner(state.players, nextScores, state.winRule, state.target);

    onUpdate({
      ...state,
      scores: nextScores,
      history: [
        ...state.history,
        {
          id: `fc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: Date.now(),
          label: `${state.players[idx]} (${delta > 0 ? `+${delta}` : delta})`,
          deltas,
          snapshot: { scores: [...state.scores] },
        },
      ],
    });

    if (nextWinner && !winner) {
      setConfettiKey((k) => k + 1);
      playSfx('win', sfxEnabled);
      onToast(`مبروك الفوز لـ ${nextWinner}!`, 'ok');
    } else {
      playSfx('tap', sfxEnabled);
    }
  };

  const handleAddPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newPlayer.trim();
    if (!name) return;
    if (state.players.length >= 8) {
      onToast('الحد الأقصى 8 لاعبين', 'info');
      return;
    }
    onUpdate({
      ...state,
      players: [...state.players, name],
      scores: [...state.scores, 0],
    });
    setNewPlayer('');
    onToast(`تمت إضافة ${name}`, 'ok');
  };

  const handleRemovePlayer = (idx: number) => {
    if (state.players.length <= 2) {
      onToast('لازم يكون في لاعبين على الأقل', 'info');
      return;
    }
    onUpdate({
      ...state,
      players: state.players.filter((_, i) => i !== idx),
      scores: state.scores.filter((_, i) => i !== idx),
    });
  };

  const handleUndo = () => {
    if (!state.history.length) return;
    const last = state.history[state.history.length - 1];
    const snap = last.snapshot as { scores: number[] } | undefined;
    const nextScores =
      snap && snap.scores.length === state.players.length
        ? snap.scores
        : state.scores.map((s, i) => s - (last.deltas[i] ?? 0));
    onUpdate({
      ...state,
      scores: nextScores,
      history: state.history.slice(0, -1),
    });
    playSfx('undo', sfxEnabled);
  };

  return (
    <div className="space-y-5 animate-enter">
      <GoldConfettiBurst burstKey={confettiKey} />

      {/* Header & settings */}
      <div className="lounge-card rounded-3xl p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-extrabold">{state.title || 'عدّاد عام حر'}</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              لأي لعبة تانية بين الشلة (2 إلى 8 لاعبين) · {state.history.length} حركة
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={state.history.length === 0}
              className="h-9 px-3 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>تراجع</span>
            </button>
            <AnnounceButton
              gameTitle={state.title || 'العدّاد الحر'}
              names={state.players}
              scores={state.scores}
              winRule={state.winRule}
              winnerName={winner}
              onToast={onToast}
              className="h-9 rounded-xl px-3"
            />
            <button
              type="button"
              onClick={onShare}
              className="h-9 px-3 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onArchive}
              disabled={state.history.length === 0}
              className="h-9 px-3 rounded-xl bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>أرشفة</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdate({
                  ...state,
                  scores: state.players.map(() => 0),
                  history: [],
                });
                onToast('تم تصفير جميع النقاط', 'info');
              }}
              className="h-9 w-9 rounded-xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] flex items-center justify-center cursor-pointer"
              aria-label="تصفير النقاط"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Game presets */}
        <div className="flex flex-wrap gap-1.5">
          {GAME_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onUpdate({ ...state, title: preset })}
              className={`h-8 px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                state.title === preset
                  ? 'bg-[var(--accent-gold-soft)] border-[var(--accent-gold)] text-[var(--accent-gold)]'
                  : 'bg-[var(--bg-subtle)] border-transparent text-[var(--ink-secondary)]'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        {/* Rule + Target */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <div className="flex p-0.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
            {([
              { id: 'high', label: 'الأعلى يفوز' },
              { id: 'low', label: 'الأقل يفوز' },
            ] as const).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onUpdate({ ...state, winRule: r.id })}
                className={`h-8 px-3 rounded-lg text-xs font-bold cursor-pointer ${
                  state.winRule === r.id
                    ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)]'
                    : 'text-[var(--ink-secondary)]'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-[var(--ink-secondary)]">هدف:</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              value={targetInput}
              onChange={(e) => {
                setTargetInput(e.target.value);
                const num = Number(e.target.value);
                onUpdate({ ...state, target: num > 0 ? Math.round(num) : null });
              }}
              placeholder="بدون"
              className="w-20 h-9 px-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs text-center num"
            />
          </div>
        </div>

        {winner && (
          <div className="rounded-2xl p-3 bg-[var(--accent-gold-soft)] border border-[var(--accent-gold)]/45 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold">
              <Trophy className="w-4 h-4 text-[var(--accent-gold)]" />
              <span>الفائز: {winner}!</span>
            </div>
            {lastPlace && (
              <button
                type="button"
                onClick={() => onOpenWheelForLoser(lastPlace.name)}
                className="h-8 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--accent-gold)]/40 text-xs font-bold cursor-pointer"
              >
                🎡 عجلة الأحكام لـ {lastPlace.name}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Player cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {state.players.map((player, idx) => {
          const rankInfo = standings.find((s) => s.index === idx);
          const isLeader = rankInfo?.rank === 1 && state.history.length > 0;
          return (
            <div
              key={idx}
              className={`lounge-card rounded-2xl p-4 space-y-3 border ${
                isLeader ? 'border-[var(--accent-gold)]/55' : 'border-transparent'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {state.history.length > 0 && (
                    <span
                      className={`w-6 h-6 rounded-lg text-[11px] font-extrabold num flex items-center justify-center shrink-0 ${
                        isLeader
                          ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {rankInfo?.rank}
                    </span>
                  )}
                  <input
                    value={player}
                    onChange={(e) => {
                      const nextPlayers = [...state.players];
                      nextPlayers[idx] = e.target.value;
                      onUpdate({ ...state, players: nextPlayers });
                    }}
                    className="font-display font-bold text-sm bg-transparent border-b border-transparent focus:border-[var(--accent-gold)] outline-none min-w-0 w-full"
                    aria-label={`اسم اللاعب ${idx + 1}`}
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span dir="ltr" className="font-display font-extrabold text-2xl num text-[var(--ink-primary)]">
                    {state.scores[idx] ?? 0}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemovePlayer(idx)}
                    className="w-7 h-7 rounded-lg text-[var(--ink-muted)] hover:text-[var(--accent-rose)] flex items-center justify-center cursor-pointer"
                    aria-label={`حذف ${player}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-6 gap-1">
                {STEP_PRESETS.map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() => applyDelta(idx, delta)}
                    dir="ltr"
                    className={`h-9 rounded-lg text-xs font-extrabold num cursor-pointer active:scale-95 transition ${
                      delta > 0
                        ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                        : 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]'
                    }`}
                  >
                    {delta > 0 ? `+${delta}` : delta}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = Number(customDeltas[idx]);
                  if (!Number.isFinite(val) || val === 0) return;
                  applyDelta(idx, Math.round(val));
                  setCustomDeltas((prev) => ({ ...prev, [idx]: '' }));
                }}
                className="flex gap-1.5"
              >
                <input
                  type="number"
                  inputMode="numeric"
                  value={customDeltas[idx] ?? ''}
                  onChange={(e) => setCustomDeltas((prev) => ({ ...prev, [idx]: e.target.value }))}
                  placeholder="مقدار مخصص (مثل 25 أو -15)"
                  className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs"
                />
                <button
                  type="submit"
                  className="h-9 px-3 rounded-xl bg-[var(--accent-gold-soft)] border border-[var(--accent-gold)]/35 text-[var(--accent-gold)] text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>تطبيق</span>
                </button>
              </form>
            </div>
          );
        })}
      </div>

      {/* Add player */}
      {state.players.length < 8 && (
        <form onSubmit={handleAddPlayer} className="lounge-card rounded-2xl p-4 flex gap-2">
          <input
            value={newPlayer}
            onChange={(e) => setNewPlayer(e.target.value)}
            placeholder="إضافة لاعب جديد (حتى 8)..."
            className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm"
          />
          <button
            type="submit"
            className="h-10 px-4 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>إضافة</span>
          </button>
        </form>
      )}
    </div>
  );
}
