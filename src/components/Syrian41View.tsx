import React, { useState } from 'react';
import { Archive, RotateCcw, Share2, Trophy, Undo2 } from 'lucide-react';
import type { SyrianState } from '../types/shilla';
import { calculateSyrianRound, getSyrianMinBid } from '../utils/gameRules';
import {
  deleteHistoryEntry,
  editHistoryEntry,
  evaluateSyrianWinner,
  getDealerIndex,
} from '../utils/statsAndRounds';
import { playSfx } from '../utils/sfx';
import { DealerBadge, RoundHistoryList, Scoreboard4 } from './ScoreWidgets';
import { AnnounceButton } from './AnnounceButton';

interface Syrian41ViewProps {
  players: [string, string, string, string];
  teams: [string, string];
  state: SyrianState;
  onUpdate: (next: SyrianState) => void;
  onOpenAdjust: (playerIdx: number) => void;
  onArchive: () => void;
  onShare: () => void;
  onChallengeEvent: (id: 'ch_sy45', playerName: string) => void;
  sfxEnabled?: boolean;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

export function Syrian41View({
  players,
  teams,
  state,
  onUpdate,
  onOpenAdjust,
  onArchive,
  onShare,
  onChallengeEvent,
  sfxEnabled = true,
  onToast,
}: Syrian41ViewProps) {
  const [bids, setBids] = useState<[number, number, number, number]>([3, 3, 3, 2]);
  const [won, setWon] = useState<[boolean, boolean, boolean, boolean]>([true, true, true, true]);
  const [doubled, setDoubled] = useState<[boolean, boolean, boolean, boolean]>([false, false, false, false]);

  const totalBids = bids[0] + bids[1] + bids[2] + bids[3];

  const handleSaveRound = () => {
    const res = calculateSyrianRound({
      currentScores: state.scores,
      bids,
      won,
      doubled,
      target: state.target,
    });
    if (!res.ok) {
      onToast(res.error || 'تحقق من الطلبات', 'err');
      return;
    }

    const snapshot = {
      scores: [...state.scores],
      winnerTeam: state.winnerTeam,
    };

    onUpdate({
      ...state,
      started: true,
      scores: res.nextScores,
      winnerTeam: res.winnerTeam,
      history: [
        ...state.history,
        {
          id: `sy_${Date.now()}`,
          timestamp: Date.now(),
          label: `جولة ${state.history.length + 1} (مجموع الطلبات ${res.totalBids})`,
          deltas: res.deltas,
          snapshot,
        },
      ],
    });

    if (res.playersOver45.length > 0) {
      onChallengeEvent('ch_sy45', players[res.playersOver45[0]]);
    }

    // Reset bids to minimum allowed for next round
    setBids([
      getSyrianMinBid(res.nextScores[0]),
      getSyrianMinBid(res.nextScores[1]),
      getSyrianMinBid(res.nextScores[2]),
      getSyrianMinBid(res.nextScores[3]),
    ] as [number, number, number, number]);
    setDoubled([false, false, false, false]);
    setWon([true, true, true, true]);

    if (res.winnerTeam !== null) {
      playSfx('win', sfxEnabled);
      onToast(`مبروك الفوز لـ ${teams[res.winnerTeam]}!`, 'ok');
    } else {
      playSfx('save', sfxEnabled);
      onToast('تم تسجيل الجولة بنجاح', 'ok');
    }
  };

  if (!state.started && state.history.length === 0) {
    return (
      <div className="max-w-2xl mx-auto animate-enter">
        <div className="lounge-card rounded-3xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-2xl font-extrabold">طرنيب سوري 41</h2>
            <p className="text-sm text-[var(--ink-muted)] mt-1">
              حساب فردي ضمن شراكتين ({players[0]}+{players[1]}) ضد ({players[2]}+{players[3]}).
            </p>
          </div>
          <div className="lounge-subtle rounded-2xl p-4 text-xs text-[var(--ink-secondary)] space-y-1.5 leading-relaxed">
            <div>· أقل طلب حسب الرصيد: 30+ → 3 · 40+ → 4 · 50+ → 5.</div>
            <div>· مجموع الطلبات أقل من 11 يعتبر «فرطت» ولا يُحتسب.</div>
            <div>· الفوز يتطلب وصول أحد اللاعبين إلى 41 بشرط أن يكون رصيد شريكه أكبر من صفر.</div>
          </div>
          <button
            type="button"
            onClick={() => onUpdate({ ...state, started: true, scores: [0, 0, 0, 0], history: [], winnerTeam: null })}
            className="w-full h-12 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm cursor-pointer"
          >
            ابدأ جلسة طرنيب سوري 41
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-enter">
      {state.winnerTeam !== null && (
        <div className="rounded-2xl p-4 bg-[var(--accent-gold-soft)] border border-[var(--accent-gold)]/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-[var(--accent-gold)]" />
            <div>
              <div className="font-display font-bold text-base">
                انتهت اللعبة — الفائز: {teams[state.winnerTeam]}
              </div>
              <div className="text-xs text-[var(--ink-secondary)]">
                أحد اللاعبين بلغ {state.target}+ ورصيد شريكه موجب.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onShare}
              className="h-9 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--accent-gold)] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>بطاقة التتويج</span>
            </button>
            <button
              type="button"
              onClick={onArchive}
              className="h-9 px-4 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] text-xs font-bold cursor-pointer"
            >
              أرشفة النتيجة
            </button>
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="lounge-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-sm font-display font-bold">
          <span>جولة {state.history.length + 1} · <span className="text-xs text-[var(--ink-muted)] font-sans">الهدف 41</span></span>
          <DealerBadge dealerName={players[getDealerIndex(state.history.length, 4)]} roundNumber={state.history.length + 1} />
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!state.history.length}
            onClick={() => {
              const last = state.history[state.history.length - 1];
              const snap = last.snapshot as { scores: [number, number, number, number]; winnerTeam: number | null };
              onUpdate({ ...state, scores: snap.scores, winnerTeam: snap.winnerTeam, history: state.history.slice(0, -1) });
            }}
            className="h-8 px-2.5 rounded-lg bg-[var(--bg-subtle)] text-xs font-semibold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>تراجع</span>
          </button>
          <AnnounceButton
            gameTitle="طرنيب سوري 41"
            names={[...players]}
            scores={[...state.scores]}
            winnerName={state.winnerTeam !== null ? teams[state.winnerTeam] : null}
            onToast={onToast}
          />
          <button type="button" onClick={onShare} className="h-8 px-2.5 rounded-lg bg-[var(--bg-subtle)] text-xs cursor-pointer" aria-label="مشاركة">
            <Share2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={onArchive} className="h-8 px-2.5 rounded-lg bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] text-xs font-semibold flex items-center gap-1 cursor-pointer">
            <Archive className="w-3.5 h-3.5" />
            <span>أرشفة</span>
          </button>
          <button
            type="button"
            onClick={() => onUpdate({ ...state, started: false, scores: [0, 0, 0, 0], history: [], winnerTeam: null })}
            className="h-8 px-2.5 rounded-lg bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] text-xs cursor-pointer"
            aria-label="إعادة ضبط"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <Scoreboard4
        players={players}
        teams={teams}
        scores={state.scores}
        mode="teams"
        onAdjustPlayer={onOpenAdjust}
      />

      {/* Round Input */}
      <div className="lounge-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-sm">تسجيل طلبات الجولة</h3>
          <span className={`num text-sm font-bold ${totalBids >= 11 ? 'text-[var(--accent-emerald)]' : 'text-[var(--accent-rose)]'}`}>
            المجموع: {totalBids} {totalBids < 11 ? '(فرطت)' : '✓'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {players.map((p, idx) => {
            const minBid = getSyrianMinBid(state.scores[idx]);
            const previewPts = (won[idx] ? (bids[idx] === 13 ? 26 : bids[idx]) : (bids[idx] === 13 ? -16 : -bids[idx])) * (doubled[idx] ? 2 : 1);
            return (
              <div key={idx} className="lounge-subtle rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-sm">{p}</div>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      شراكة {idx < 2 ? 'أ' : 'ب'} · أقل طلب {minBid}
                    </div>
                  </div>
                  <div className={`num font-bold text-sm ${previewPts >= 0 ? 'text-[var(--accent-emerald)]' : 'text-[var(--accent-rose)]'}`}>
                    {previewPts > 0 ? `+${previewPts}` : previewPts}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...bids] as [number, number, number, number];
                        next[idx] = Math.max(minBid, next[idx] - 1);
                        setBids(next);
                      }}
                      className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-bold cursor-pointer"
                    >
                      −
                    </button>
                    <span className="num w-8 text-center font-bold text-base">{bids[idx]}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...bids] as [number, number, number, number];
                        next[idx] = Math.min(13, Math.max(minBid, next[idx] + 1));
                        setBids(next);
                      }}
                      className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...won] as [boolean, boolean, boolean, boolean];
                        next[idx] = !next[idx];
                        setWon(next);
                      }}
                      className={`h-9 px-3 rounded-lg text-xs font-bold cursor-pointer ${
                        won[idx]
                          ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                          : 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]'
                      }`}
                    >
                      {won[idx] ? 'أخذ ✓' : 'خسر ✕'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...doubled] as [boolean, boolean, boolean, boolean];
                        next[idx] = !next[idx];
                        setDoubled(next);
                      }}
                      className={`h-9 px-2.5 rounded-lg text-xs font-bold cursor-pointer ${
                        doubled[idx]
                          ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)]'
                          : 'bg-[var(--bg-surface)] text-[var(--ink-muted)]'
                      }`}
                    >
                      ×2
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleSaveRound}
          disabled={totalBids < 11}
          className="w-full h-12 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm disabled:opacity-45 cursor-pointer"
        >
          حفظ جولة طرنيب سوري 41
        </button>
      </div>

      {/* Editable Round Ledger */}
      <RoundHistoryList
        history={state.history}
        labels={players}
        teams={teams}
        defaultGroupByTeam={true}
        onEdit={(id, newDeltas, newNote) => {
          const res = editHistoryEntry(state.history, id, newDeltas, 4, newNote);
          const nextScores = res.scores as [number, number, number, number];
          onUpdate({
            ...state,
            history: res.history,
            scores: nextScores,
            winnerTeam: evaluateSyrianWinner(nextScores, state.target),
          });
          playSfx('save', sfxEnabled);
          onToast('تم تعديل الجولة وإعادة حساب المجموع', 'ok');
        }}
        onDelete={(id) => {
          const res = deleteHistoryEntry(state.history, id, 4);
          const nextScores = res.scores as [number, number, number, number];
          onUpdate({
            ...state,
            history: res.history,
            scores: nextScores,
            winnerTeam: evaluateSyrianWinner(nextScores, state.target),
          });
          playSfx('undo', sfxEnabled);
          onToast('تم حذف الجولة وإعادة حساب المجموع', 'info');
        }}
      />
    </div>
  );
}
