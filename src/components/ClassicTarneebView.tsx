import React, { useState } from 'react';
import { Archive, RotateCcw, Share2, Trophy, Undo2 } from 'lucide-react';
import type { ClassicRuleMode, ClassicState } from '../types/shilla';
import { calculateClassicRound } from '../utils/gameRules';
import {
  deleteHistoryEntry,
  editHistoryEntry,
  evaluateClassicWinner,
  getDealerIndex,
} from '../utils/statsAndRounds';
import { playSfx } from '../utils/sfx';
import { DealerBadge, RoundHistoryList } from './ScoreWidgets';
import { AnnounceButton } from './AnnounceButton';

const RULE_LABELS: Record<ClassicRuleMode, { title: string; desc: string }> = {
  official: { title: 'رسمي', desc: 'الفريق الطالب فقط يأخذ نقاطه عند الفوز' },
  custom50: { title: 'قانون 50+', desc: 'بعد 50 نقطة الطلب الإلزامي 10 أو أكثر' },
  both: { title: 'الاثنين', desc: 'عند فوز الطالب بأقل من 13، الخصم يأخذ أكلاته' },
};

interface ClassicTarneebViewProps {
  players?: [string, string, string, string];
  teams: [string, string];
  state: ClassicState;
  onUpdate: (next: ClassicState) => void;
  onArchive: () => void;
  onShare: () => void;
  sfxEnabled?: boolean;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

export function ClassicTarneebView({
  players,
  teams,
  state,
  onUpdate,
  onArchive,
  onShare,
  sfxEnabled = true,
  onToast,
}: ClassicTarneebViewProps) {
  const [setupTarget, setSetupTarget] = useState<31 | 61>(state.target);
  const [setupRule, setSetupRule] = useState<ClassicRuleMode>(state.ruleMode);

  const [bidderTeam, setBidderTeam] = useState<0 | 1>(0);
  const [bid, setBid] = useState(8);
  const [tricksWon, setTricksWon] = useState(8);
  const [passBidAt50, setPassBidAt50] = useState(false);

  const needsForced10 =
    state.ruleMode === 'custom50' && state.scores[bidderTeam] >= 50 && !passBidAt50;

  const handleSave = () => {
    const res = calculateClassicRound({
      currentScores: state.scores,
      bidderTeam,
      bid,
      tricksWon,
      target: state.target,
      ruleMode: state.ruleMode,
      passBidAt50,
    });
    if (!res.ok) {
      onToast(res.error || 'تحقق من الجولة', 'err');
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
          id: `cl_${Date.now()}`,
          timestamp: Date.now(),
          label: `${teams[bidderTeam]} طلب ${bid === 14 ? 'كابوت' : bid} · أخذ ${tricksWon}`,
          deltas: res.deltas,
          snapshot,
        },
      ],
    });
    setPassBidAt50(false);
    if (res.winnerTeam !== null) {
      playSfx('win', sfxEnabled);
      onToast(`مبروك الفوز لـ ${teams[res.winnerTeam]}!`, 'ok');
    } else {
      playSfx('save', sfxEnabled);
      onToast(res.won ? 'نجح الطلب وتم تسجيل النقاط' : 'خسر الطلب وتم تسجيل النقاط', 'ok');
    }
  };

  if (!state.started && state.history.length === 0) {
    return (
      <div className="max-w-2xl mx-auto animate-enter">
        <div className="lounge-card rounded-3xl p-6 space-y-6">
          <div>
            <h2 className="font-display text-2xl font-extrabold">إعداد طرنيب عادي</h2>
            <p className="text-sm text-[var(--ink-muted)] mt-1">
              اختر الهدف ونظام الحساب المعتمد في جلستكم.
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--ink-secondary)]">الهدف</div>
            <div className="grid grid-cols-2 gap-2.5">
              {([31, 61] as Array<31 | 61>).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSetupTarget(t)}
                  className={`h-12 rounded-xl border text-base font-bold num cursor-pointer ${
                    setupTarget === t
                      ? 'bg-[var(--accent-gold-soft)] border-[var(--accent-gold)] text-[var(--accent-gold)]'
                      : 'bg-[var(--bg-subtle)] border-transparent text-[var(--ink-secondary)]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--ink-secondary)]">نظام القوانين</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(['official', 'custom50', 'both'] as ClassicRuleMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSetupRule(mode)}
                  className={`rounded-xl border p-3 text-right cursor-pointer ${
                    setupRule === mode
                      ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                      : 'bg-[var(--bg-subtle)] border-transparent text-[var(--ink-secondary)]'
                  }`}
                >
                  <div className="font-bold text-sm">{RULE_LABELS[mode].title}</div>
                  <div className="text-[11px] opacity-80 mt-0.5 leading-snug">{RULE_LABELS[mode].desc}</div>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onUpdate({
                ...state,
                started: true,
                target: setupTarget,
                ruleMode: setupRule,
                scores: [0, 0],
                history: [],
                winnerTeam: null,
              })
            }
            className="w-full h-12 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm cursor-pointer"
          >
            ابدأ جلسة الطرنيب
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
            <div className="font-display font-bold">
              مبروك الفوز لـ {teams[state.winnerTeam]}!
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

      {/* Score cards */}
      <div className="grid grid-cols-2 gap-3">
        {[0, 1].map((tIdx) => {
          const score = state.scores[tIdx];
          const pct = Math.max(0, Math.min(100, Math.round((score / state.target) * 100)));
          const lead = score > state.scores[1 - tIdx];
          return (
            <div
              key={tIdx}
              className={`lounge-card rounded-2xl p-5 space-y-3 ${
                lead ? 'border-[var(--border-strong)]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-sm truncate">{teams[tIdx]}</span>
                {state.ruleMode === 'custom50' && score >= 50 && (
                  <span className="text-[10px] font-bold text-[var(--accent-gold)]">50+</span>
                )}
              </div>
              <div
                className={`num text-4xl font-bold ${
                  score < 0 ? 'text-[var(--accent-rose)]' : 'text-[var(--ink-primary)]'
                }`}
              >
                {score}
              </div>
              <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--accent-emerald)] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] num">{pct}% / {state.target}</div>
            </div>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="lounge-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-secondary)] font-semibold">
          <span>الهدف <span className="num">{state.target}</span> · قانون {RULE_LABELS[state.ruleMode].title}</span>
          {players && (
            <DealerBadge
              dealerName={players[getDealerIndex(state.history.length, 4)]}
              roundNumber={state.history.length + 1}
            />
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!state.history.length}
            onClick={() => {
              const last = state.history[state.history.length - 1];
              const snap = last.snapshot as { scores: [number, number]; winnerTeam: number | null };
              onUpdate({ ...state, scores: snap.scores, winnerTeam: snap.winnerTeam, history: state.history.slice(0, -1) });
            }}
            className="h-8 px-2.5 rounded-lg bg-[var(--bg-subtle)] text-xs font-semibold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>تراجع</span>
          </button>
          <AnnounceButton
            gameTitle="طرنيب عادي"
            names={[...teams]}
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
            onClick={() => onUpdate({ ...state, started: false, scores: [0, 0], history: [], winnerTeam: null })}
            className="h-8 px-2.5 rounded-lg bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] text-xs cursor-pointer"
            aria-label="إعادة ضبط"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Round input */}
      <div className="lounge-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div>
          <div className="text-xs font-semibold text-[var(--ink-secondary)] mb-2">من صاحب الطلب؟</div>
          <div className="grid grid-cols-2 gap-2.5">
            {([0, 1] as Array<0 | 1>).map((tIdx) => (
              <button
                key={tIdx}
                type="button"
                onClick={() => setBidderTeam(tIdx)}
                className={`h-11 rounded-xl border text-sm font-bold cursor-pointer ${
                  bidderTeam === tIdx
                    ? 'bg-[var(--accent-gold-soft)] border-[var(--accent-gold)] text-[var(--accent-gold)]'
                    : 'bg-[var(--bg-subtle)] border-transparent text-[var(--ink-secondary)]'
                }`}
              >
                {teams[tIdx]}
              </button>
            ))}
          </div>
        </div>

        {state.ruleMode === 'custom50' && state.scores[bidderTeam] >= 50 && (
          <label className="lounge-subtle rounded-xl p-3 flex items-center justify-between text-xs cursor-pointer">
            <span className="font-semibold text-[var(--accent-gold)]">
              الفريق وصل 50+ (الطلب الإلزامي 10+) — تفعيل تمرير الطلب؟
            </span>
            <input
              type="checkbox"
              checked={passBidAt50}
              onChange={(e) => setPassBidAt50(e.target.checked)}
              className="w-4 h-4 accent-amber-500"
            />
          </label>
        )}

        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-[var(--ink-secondary)]">الطلب</span>
            <span className="num font-bold text-[var(--accent-gold)]">{bid === 14 ? 'كابوت (26)' : bid === 13 ? '13 (16)' : bid}</span>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
            {[7, 8, 9, 10, 11, 12, 13, 14].map((v) => {
              const disabled = needsForced10 && v < 10;
              return (
                <button
                  key={v}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setBid(v);
                    setTricksWon(v === 14 ? 13 : v);
                  }}
                  className={`h-10 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-35 ${
                    bid === v
                      ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {v === 14 ? 'كابوت' : v}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-[var(--ink-secondary)]">عدد الأكلات المحققة</span>
            <span className="num font-bold">{tricksWon} / 13</span>
          </div>
          <input
            type="range"
            min={0}
            max={13}
            value={tricksWon}
            onChange={(e) => setTricksWon(Number(e.target.value))}
            className="w-full accent-emerald-500"
            aria-label="عدد الأكلات المحققة"
          />
          <div className="flex justify-between text-[10px] text-[var(--ink-muted)] num mt-1">
            <span>0</span>
            <span>4</span>
            <span>7</span>
            <span>10</span>
            <span>13</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="w-full h-12 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm cursor-pointer"
        >
          حفظ جولة الطرنيب
        </button>
      </div>

      <RoundHistoryList
        history={state.history}
        labels={teams}
        onEdit={(id, newDeltas, newNote) => {
          const res = editHistoryEntry(state.history, id, newDeltas, 2, newNote);
          const nextScores = res.scores as [number, number];
          onUpdate({
            ...state,
            history: res.history,
            scores: nextScores,
            winnerTeam: evaluateClassicWinner(nextScores, state.target),
          });
          playSfx('save', sfxEnabled);
          onToast('تم تعديل الجولة وإعادة حساب المجموع', 'ok');
        }}
        onDelete={(id) => {
          const res = deleteHistoryEntry(state.history, id, 2);
          const nextScores = res.scores as [number, number];
          onUpdate({
            ...state,
            history: res.history,
            scores: nextScores,
            winnerTeam: evaluateClassicWinner(nextScores, state.target),
          });
          playSfx('undo', sfxEnabled);
          onToast('تم حذف الجولة وإعادة حساب المجموع', 'info');
        }}
      />
    </div>
  );
}
