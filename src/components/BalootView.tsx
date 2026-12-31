import React, { useState } from 'react';
import { Archive, RotateCcw, Share2, Trophy, Undo2 } from 'lucide-react';
import type { BalootMode, BalootMult, BalootState } from '../types/shilla';
import { calculateBalootRound } from '../utils/newGames';
import { editHistoryEntry } from '../utils/statsAndRounds';
import { playSfx } from '../utils/sfx';
import { GoldConfettiBurst } from './AppleEffects';
import { RoundHistoryList } from './ScoreWidgets';
import { AnnounceButton } from './AnnounceButton';

interface BalootViewProps {
  state: BalootState;
  onUpdate: (next: BalootState) => void;
  onArchive: () => void;
  onShare: () => void;
  onOpenWheelForLoser: (loserName: string) => void;
  sfxEnabled?: boolean;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

const MULT_OPTIONS: Array<{ id: BalootMult; label: string }> = [
  { id: 'normal', label: 'عادي' },
  { id: 'double', label: 'دبل ×2' },
  { id: 'triple', label: 'ثري ×3' },
  { id: 'four', label: 'فور ×4' },
  { id: 'gahwa', label: 'قهوة' },
];

const PROJECT_PRESETS = [
  { label: 'سرا (+20)', sun: 4, hokm: 2 },
  { label: 'خمسين (+50)', sun: 10, hokm: 5 },
  { label: 'مية (+100)', sun: 20, hokm: 10 },
];

export function BalootView({
  state,
  onUpdate,
  onArchive,
  onShare,
  onOpenWheelForLoser,
  sfxEnabled = true,
  onToast,
}: BalootViewProps) {
  const [mode, setMode] = useState<BalootMode>('hokm');
  const [buyerTeam, setBuyerTeam] = useState<0 | 1>(0);
  const [mult, setMult] = useState<BalootMult>('normal');
  const [kaboot, setKaboot] = useState(false);
  const [ptsA, setPtsA] = useState('');
  const [ptsB, setPtsB] = useState('');
  const [projA, setProjA] = useState(0);
  const [projB, setProjB] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);

  const [editingTeam, setEditingTeam] = useState<0 | 1 | null>(null);
  const [teamDraft, setTeamDraft] = useState('');

  const handleSave = () => {
    const res = calculateBalootRound({
      currentScores: state.scores,
      mode,
      buyerTeam,
      mult,
      kaboot,
      ptsA: Number(ptsA) || 0,
      ptsB: Number(ptsB) || 0,
      projA,
      projB,
      target: state.target || 152,
    });
    if (!res.ok) {
      onToast(res.error || 'أدخل نقاط الجولة', 'err');
      return;
    }

    const snapshot = { scores: [...state.scores], winnerTeam: state.winnerTeam };
    onUpdate({
      ...state,
      started: true,
      scores: res.nextScores,
      winnerTeam: res.winnerTeam,
      history: [
        ...state.history,
        {
          id: `blt_${Date.now()}`,
          timestamp: Date.now(),
          label: res.label,
          deltas: res.deltas,
          snapshot,
        },
      ],
    });
    setPtsA('');
    setPtsB('');
    setProjA(0);
    setProjB(0);
    setKaboot(false);
    setMult('normal');

    if (res.winnerTeam !== null) {
      setConfettiKey((k) => k + 1);
      playSfx('win', sfxEnabled);
      onToast(`مبروك الفوز لـ ${state.teams[res.winnerTeam]}!`, 'ok');
    } else {
      playSfx('save', sfxEnabled);
      onToast('تم تسجيل الصكة بنجاح', 'ok');
    }
  };

  const handleUndo = () => {
    if (!state.history.length) return;
    const last = state.history[state.history.length - 1];
    const snap = last.snapshot as { scores: [number, number]; winnerTeam: 0 | 1 | null };
    onUpdate({
      ...state,
      scores: snap ? snap.scores : [state.scores[0] - last.deltas[0], state.scores[1] - last.deltas[1]],
      winnerTeam: snap ? snap.winnerTeam : null,
      history: state.history.slice(0, -1),
    });
    playSfx('undo', sfxEnabled);
    onToast('تم التراجع عن آخر صكة', 'info');
  };

  const handleReset = () => {
    onUpdate({
      ...state,
      started: false,
      scores: [0, 0],
      history: [],
      winnerTeam: null,
    });
    setPtsA('');
    setPtsB('');
    setProjA(0);
    setProjB(0);
    setKaboot(false);
    setMult('normal');
    onToast('تم تصفير جلسة البلوت', 'info');
  };

  const loserTeam = state.winnerTeam !== null ? (state.winnerTeam === 0 ? 1 : 0) : null;

  return (
    <div className="space-y-5 animate-enter">
      <GoldConfettiBurst burstKey={confettiKey} />

      {/* Scoreboard */}
      <div className="lounge-card rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-extrabold">حاسبة البلوت</h2>
            <div className="text-xs text-[var(--ink-muted)]">
              الهدف: <span className="num">{state.target || 152}</span> نقطة · <span className="num">{state.history.length}</span> صكة
            </div>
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
              gameTitle="البلوت"
              names={[...state.teams]}
              scores={[...state.scores]}
              winnerName={state.winnerTeam !== null ? state.teams[state.winnerTeam] : null}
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
              onClick={handleReset}
              className="h-9 w-9 rounded-xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] flex items-center justify-center cursor-pointer"
              aria-label="تصفير الجلسة"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {([0, 1] as const).map((t) => {
            const isWin = state.winnerTeam === t;
            const pct = Math.min(100, Math.round((state.scores[t] / (state.target || 152)) * 100));
            return (
              <div
                key={t}
                className={`rounded-2xl p-4 border text-center space-y-2 ${
                  isWin
                    ? 'bg-[var(--accent-gold-soft)] border-[var(--accent-gold)]'
                    : 'lounge-subtle border-[var(--border-hairline)]'
                }`}
              >
                {editingTeam === t ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const nextTeams: [string, string] = [...state.teams];
                      nextTeams[t] = teamDraft.trim() || (t === 0 ? 'لنا' : 'لهم');
                      onUpdate({ ...state, teams: nextTeams });
                      setEditingTeam(null);
                    }}
                    className="flex gap-1"
                  >
                    <input
                      autoFocus
                      value={teamDraft}
                      onChange={(e) => setTeamDraft(e.target.value)}
                      className="w-full h-8 px-2 rounded-lg bg-[var(--bg-surface)] text-xs text-center"
                    />
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTeam(t);
                      setTeamDraft(state.teams[t]);
                    }}
                    className="text-xs font-bold text-[var(--ink-secondary)] hover:text-[var(--accent-gold)] cursor-pointer"
                    title="اضغط لتغيير اسم الفريق"
                  >
                    {state.teams[t]}
                  </button>
                )}
                <div className="font-display font-extrabold text-4xl num text-[var(--ink-primary)]">
                  {state.scores[t]}
                </div>
                <div className="h-1.5 w-full rounded-full bg-black/20 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      t === 0 ? 'bg-[var(--accent-emerald)]' : 'bg-[var(--accent-gold)]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {state.winnerTeam !== null && loserTeam !== null && (
          <div className="rounded-2xl p-3.5 bg-[var(--accent-gold-soft)] border border-[var(--accent-gold)]/45 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold">
              <Trophy className="w-4 h-4 text-[var(--accent-gold)]" />
              <span>فاز {state.teams[state.winnerTeam]}!</span>
            </div>
            <button
              type="button"
              onClick={() => onOpenWheelForLoser(state.teams[loserTeam])}
              className="h-8 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--accent-gold)]/40 text-xs font-bold cursor-pointer"
            >
              🎡 عجلة الأحكام للخاسر
            </button>
          </div>
        )}
      </div>

      {/* Round Entry */}
      <div className="lounge-card rounded-3xl p-5 space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {([
            { id: 'hokm', label: 'حكم' },
            { id: 'sun', label: 'صن' },
          ] as const).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`h-11 rounded-xl border text-sm font-extrabold cursor-pointer transition ${
                mode === m.id
                  ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                  : 'bg-[var(--bg-subtle)] border-transparent text-[var(--ink-secondary)]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Buyer & Kaboot */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-[var(--ink-secondary)]">المشتري:</span>
            {([0, 1] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setBuyerTeam(t)}
                className={`h-8 px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                  buyerTeam === t
                    ? 'bg-[var(--accent-gold-soft)] border-[var(--accent-gold)] text-[var(--accent-gold)]'
                    : 'bg-[var(--bg-subtle)] border-transparent text-[var(--ink-secondary)]'
                }`}
              >
                {state.teams[t]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setKaboot((k) => !k)}
            className={`h-8 px-3 rounded-lg border text-xs font-bold cursor-pointer ${
              kaboot
                ? 'bg-[var(--accent-rose-soft)] border-[var(--accent-rose)] text-[var(--accent-rose)]'
                : 'bg-[var(--bg-subtle)] border-transparent text-[var(--ink-secondary)]'
            }`}
          >
            كبوت ({mode === 'sun' ? '44' : '25'})
          </button>
        </div>

        {/* Multipliers */}
        <div className="flex flex-wrap gap-1.5">
          {MULT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMult(opt.id)}
              className={`h-8 px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                mult === opt.id
                  ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] border-[var(--accent-gold)]'
                  : 'bg-[var(--bg-subtle)] border-transparent text-[var(--ink-secondary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Direct score inputs */}
        <div className="grid grid-cols-2 gap-3">
          {([0, 1] as const).map((t) => {
            const val = t === 0 ? ptsA : ptsB;
            const setVal = t === 0 ? setPtsA : setPtsB;
            const proj = t === 0 ? projA : projB;
            const setProj = t === 0 ? setProjA : setProjB;
            return (
              <div key={t} className="lounge-subtle rounded-2xl p-3 space-y-2">
                <label className="block text-xs font-bold text-[var(--ink-secondary)]">{state.teams[t]}</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={val}
                  onChange={(e) => setVal(e.target.value)}
                  placeholder={kaboot ? (t === buyerTeam ? 'الفائز' : '0') : '0'}
                  className="w-full h-11 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center text-lg font-extrabold num"
                />
                <div className="flex flex-wrap gap-1">
                  {PROJECT_PRESETS.map((pr) => {
                    const add = mode === 'sun' ? pr.sun : pr.hokm;
                    return (
                      <button
                        key={pr.label}
                        type="button"
                        onClick={() => setProj((p) => p + add)}
                        className="h-7 px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[10px] font-bold num cursor-pointer hover:border-[var(--accent-gold)]"
                      >
                        +{add}
                      </button>
                    );
                  })}
                  {proj > 0 && (
                    <button
                      type="button"
                      onClick={() => setProj(0)}
                      className="h-7 px-2 rounded-lg bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] text-[10px] font-bold cursor-pointer"
                    >
                      مشاريع {proj} ×
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="w-full h-12 rounded-2xl btn-gold-3d font-display font-extrabold text-sm cursor-pointer"
        >
          تسجيل الصكة
        </button>
      </div>

      <RoundHistoryList
        history={state.history}
        labels={[...state.teams]}
        onEdit={(id, newDeltas, newNote) => {
          const res = editHistoryEntry(state.history, id, newDeltas, 2, newNote);
          const s0 = res.scores[0] ?? 0;
          const s1 = res.scores[1] ?? 0;
          const target = state.target || 152;
          const winnerTeam: 0 | 1 | null =
            s0 >= target || s1 >= target ? (s0 > s1 ? 0 : s1 > s0 ? 1 : null) : null;
          onUpdate({ ...state, scores: [s0, s1], history: res.history, winnerTeam });
          playSfx('save', sfxEnabled);
          onToast('تم تعديل الصكة وإعادة الحساب', 'ok');
        }}
        onDelete={(id) => {
          const nextHist = state.history.filter((h) => h.id !== id);
          const s0 = nextHist.reduce((sum, h) => sum + (h.deltas[0] ?? 0), 0);
          const s1 = nextHist.reduce((sum, h) => sum + (h.deltas[1] ?? 0), 0);
          const target = state.target || 152;
          const winnerTeam: 0 | 1 | null =
            s0 >= target || s1 >= target ? (s0 > s1 ? 0 : s1 > s0 ? 1 : null) : null;
          onUpdate({ ...state, scores: [s0, s1], history: nextHist, winnerTeam });
          playSfx('undo', sfxEnabled);
          onToast('تم حذف الصكة وإعادة الحساب', 'info');
        }}
      />
    </div>
  );
}
