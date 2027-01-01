import React, { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  Crown,
  Lock,
  RotateCcw,
  Share2,
  ShieldAlert,
  Undo2,
} from 'lucide-react';
import { AnnounceButton } from './AnnounceButton';
import type {
  GameMode,
  HistoryEntry,
  SelfDoubleRule,
  TrixContract,
  TrixState,
} from '../types/shilla';
import {
  calculateBanatDeltas,
  calculateCountContractDeltas,
  calculateSheikhDeltas,
  calculateTrixOrderDeltas,
  getDefaultKingdomOrder,
  getTeamDisplayScores,
  isSameSide,
  setClampedSharedCount,
  TRIX_CONTRACTS,
} from '../utils/gameRules';
import {
  computeKingdomSummary,
  computeSessionAwards,
  deleteHistoryEntry,
  editHistoryEntry,
  getDealerIndex,
  type KingdomSummary,
} from '../utils/statsAndRounds';
import { playSfx } from '../utils/sfx';
import { GoldConfettiBurst, KingdomSummaryBanner } from './AppleEffects';
import { CountStepper, DealerBadge, PlayerChipPicker, RoundHistoryList, Scoreboard4 } from './ScoreWidgets';

const CONTRACT_LABELS: Record<TrixContract, string> = {
  sheikh: 'شيخ الكبة',
  banat: 'البنات',
  dinari: 'الديناري',
  latoosh: 'اللطوش',
  trix: 'التركس',
};

interface TrixViewProps {
  players: [string, string, string, string];
  teams: [string, string];
  state: TrixState;
  onUpdate: (next: TrixState) => void;
  onOpenOrderModal: () => void;
  onOpenAdjust: (playerIdx: number) => void;
  onArchive: () => void;
  onShare: () => void;
  onChallengeEvent: (id: 'ch_sheikh' | 'ch_clean' | 'ch_trix1', playerName: string) => void;
  sfxEnabled?: boolean;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

export function TrixView({
  players,
  teams,
  state,
  onUpdate,
  onOpenOrderModal,
  onOpenAdjust,
  onArchive,
  onShare,
  onChallengeEvent,
  sfxEnabled = true,
  onToast,
}: TrixViewProps) {
  const [starterIdx, setStarterIdx] = useState(0);
  const [setupMode, setSetupMode] = useState<GameMode>(state.mode);
  const [setupSelfRule, setSetupSelfRule] = useState<SelfDoubleRule>(state.selfDoubleRule);
  const [setupBreakPenalty, setSetupBreakPenalty] = useState<boolean>(state.breakPenalty);

  const [activeContract, setActiveContract] = useState<TrixContract>('sheikh');

  // Sheikh input state
  const [sheikhEater, setSheikhEater] = useState(0);
  const [sheikhDoubled, setSheikhDoubled] = useState(false);
  const [sheikhDoubler, setSheikhDoubler] = useState(1);

  // Banat 4 queens input state
  const [banatEntries, setBanatEntries] = useState<Array<{ eaterIdx: number; doubled: boolean; doublerIdx: number }>>([
    { eaterIdx: 0, doubled: false, doublerIdx: 1 },
    { eaterIdx: 1, doubled: false, doublerIdx: 2 },
    { eaterIdx: 2, doubled: false, doublerIdx: 3 },
    { eaterIdx: 3, doubled: false, doublerIdx: 0 },
  ]);

  // Dinari & Latoosh
  const [dinariCounts, setDinariCounts] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [latooshCounts, setLatooshCounts] = useState<[number, number, number, number]>([0, 0, 0, 0]);

  // Trix rank order
  const [trixOrder, setTrixOrder] = useState<number[]>([]);

  // Break trix
  const [showBreakBox, setShowBreakBox] = useState(false);
  const [breakPlayer, setBreakPlayer] = useState(0);
  const [breakKingdom, setBreakKingdom] = useState(0);
  const [kingdomSummary, setKingdomSummary] = useState<KingdomSummary | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);
  const [shakeSeq, setShakeSeq] = useState(0);

  const currentOwnerIdx = state.kingdomOrder[state.currentKingdomIdx] ?? 0;
  const locked = state.lockedContracts[state.currentKingdomIdx] || [];
  const totalContractsDone = useMemo(
    () =>
      Object.values(state.lockedContracts).reduce((acc, arr) => acc + arr.length, 0),
    [state.lockedContracts]
  );

  const pickNextOpenContract = (lockedList: TrixContract[]) => {
    const next = TRIX_CONTRACTS.find((c) => !lockedList.includes(c));
    if (next) setActiveContract(next);
  };

  const commitContract = (
    contract: TrixContract,
    deltas: [number, number, number, number],
    label: string,
    note?: string
  ) => {
    const snapshot = {
      scores: [...state.scores],
      currentKingdomIdx: state.currentKingdomIdx,
      lockedContracts: JSON.parse(JSON.stringify(state.lockedContracts)),
      finished: state.finished,
    };
    const nextScores: [number, number, number, number] = [
      state.scores[0] + deltas[0],
      state.scores[1] + deltas[1],
      state.scores[2] + deltas[2],
      state.scores[3] + deltas[3],
    ];
    const nextLocked = {
      ...state.lockedContracts,
      [state.currentKingdomIdx]: [...locked, contract],
    };
    const entry: HistoryEntry = {
      id: `tx_${Date.now()}`,
      timestamp: Date.now(),
      label,
      kingdomOwner: currentOwnerIdx,
      kingdomIndex: state.currentKingdomIdx,
      contract,
      deltas,
      snapshot,
      note,
    };

    const nextHistory = [...state.history, entry];
    let nextKingdomIdx = state.currentKingdomIdx;
    let finished = false;
    if (nextLocked[state.currentKingdomIdx].length >= 5) {
      if (state.currentKingdomIdx < 3) {
        nextKingdomIdx += 1;
        const summary = computeKingdomSummary(
          nextHistory,
          currentOwnerIdx,
          state.currentKingdomIdx,
          players,
          state.mode,
          teams,
          state.kingdomOrder[nextKingdomIdx],
        );
        if (summary) setKingdomSummary(summary);
        playSfx('card', sfxEnabled);
        onToast(`اكتملت مملكة ${players[currentOwnerIdx]} — انتقلنا إلى ${players[state.kingdomOrder[nextKingdomIdx]]}`, 'info');
      } else {
        finished = true;
        setKingdomSummary(null);
        setConfettiKey((k) => k + 1);
        onToast('انتهت الممالك الأربع! يمكنك الأرشفة أو مشاركة النتيجة.', 'ok');
      }
    }

    onUpdate({
      ...state,
      scores: nextScores,
      lockedContracts: nextLocked,
      currentKingdomIdx: nextKingdomIdx,
      history: nextHistory,
      finished,
    });

    pickNextOpenContract(nextLocked[nextKingdomIdx] || []);
    playSfx(finished ? 'win' : 'save', sfxEnabled);
    onToast(`تم تسجيل ${CONTRACT_LABELS[contract]}`, 'ok');
  };

  const handleSaveSheikh = () => {
    const res = calculateSheikhDeltas({
      eaterIdx: sheikhEater,
      doubled: sheikhDoubled,
      doublerIdx: sheikhDoubler,
      mode: state.mode,
      selfDoubleRule: state.selfDoubleRule,
    });
    commitContract(
      'sheikh',
      res.deltas,
      `شيخ الكبة (${players[sheikhEater]}${sheikhDoubled ? ` · دبل ${players[sheikhDoubler]}` : ''})`
    );
    if (res.earnedSheikhChallenge && res.challengePlayerIdx !== null) {
      onChallengeEvent('ch_sheikh', players[res.challengePlayerIdx]);
    }
    setSheikhDoubled(false);
  };

  const QUEENS_META = [
    { symbol: 'Q♥', name: 'بنت الكبة', short: 'كبة', badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-400/30' },
    { symbol: 'Q♦', name: 'بنت الديناري', short: 'ديناري', badgeClass: 'bg-amber-500/20 text-rose-300 border-rose-400/30' },
    { symbol: 'Q♠', name: 'بنت البستوني', short: 'بستوني', badgeClass: 'bg-slate-500/25 text-slate-100 border-slate-300/30' },
    { symbol: 'Q♣', name: 'بنت السباتي', short: 'سباتي', badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30' },
  ] as const;

  const handleSaveBanat = () => {
    const res = calculateBanatDeltas({
      entries: banatEntries,
      mode: state.mode,
      selfDoubleRule: state.selfDoubleRule,
    });
    if (!res.ok) {
      onToast(res.error || 'تحقق من إدخال البنات', 'err');
      return;
    }
    const detail = banatEntries
      .map((entry, idx) => {
        const q = QUEENS_META[idx];
        const tag = entry.doubled ? ` (دبل ${players[entry.doublerIdx]})` : '';
        return `${q.short}: ${players[entry.eaterIdx]}${tag}`;
      })
      .join(' · ');
    commitContract('banat', res.deltas, `البنات الأربع (${detail})`);
  };

  const handleSaveDinari = () => {
    const res = calculateCountContractDeltas(dinariCounts, 10, 13);
    if (!res.ok) {
      onToast(res.error || 'مجموع الديناري غير صحيح', 'err');
      return;
    }
    commitContract('dinari', res.deltas, 'الديناري');
    if (res.cleanPlayers.length > 0) {
      onChallengeEvent('ch_clean', players[res.cleanPlayers[0]]);
    }
    setDinariCounts([0, 0, 0, 0]);
  };

  const handleSaveLatoosh = () => {
    const res = calculateCountContractDeltas(latooshCounts, 15, 13);
    if (!res.ok) {
      onToast(res.error || 'مجموع اللطوش غير صحيح', 'err');
      return;
    }
    commitContract('latoosh', res.deltas, 'اللطوش');
    if (res.cleanPlayers.length > 0) {
      onChallengeEvent('ch_clean', players[res.cleanPlayers[0]]);
    }
    setLatooshCounts([0, 0, 0, 0]);
  };

  const handleSaveTrix = () => {
    if (trixOrder.length !== 4) {
      onToast('اختر ترتيب جميع اللاعبين الأربعة (الأول إلى الرابع)', 'err');
      return;
    }
    const res = calculateTrixOrderDeltas(trixOrder as [number, number, number, number]);
    if (!res.ok) {
      onToast(res.error || 'تحقق من الترتيب', 'err');
      return;
    }
    commitContract(
      'trix',
      res.deltas,
      `التركس (${trixOrder.map((p) => players[p]).join(' › ')})`
    );
    onChallengeEvent('ch_trix1', players[res.firstPlayerIdx]);
    setTrixOrder([]);
  };

  const handleBreakTrix = () => {
    if (!state.breakPenalty) {
      onToast('ميزة كسر التركس معطلة حالياً', 'info');
      return;
    }
    const snapshot = {
      scores: [...state.scores],
      currentKingdomIdx: state.currentKingdomIdx,
      lockedContracts: JSON.parse(JSON.stringify(state.lockedContracts)),
      finished: state.finished,
    };
    const deltas: [number, number, number, number] = [0, 0, 0, 0];
    deltas[breakPlayer] = -50;
    const nextLocked = JSON.parse(JSON.stringify(state.lockedContracts)) as Record<number, TrixContract[]>;
    nextLocked[breakKingdom] = (nextLocked[breakKingdom] || []).filter((c) => c !== 'trix');
    const nextScores: [number, number, number, number] = [
      state.scores[0] - (breakPlayer === 0 ? 50 : 0),
      state.scores[1] - (breakPlayer === 1 ? 50 : 0),
      state.scores[2] - (breakPlayer === 2 ? 50 : 0),
      state.scores[3] - (breakPlayer === 3 ? 50 : 0),
    ];
    onUpdate({
      ...state,
      scores: nextScores,
      lockedContracts: nextLocked,
      currentKingdomIdx: breakKingdom,
      finished: false,
      history: [
        ...state.history,
        {
          id: `tx_brk_${Date.now()}`,
          timestamp: Date.now(),
          label: `كسر التركس (${players[breakPlayer]} -50)`,
          kingdomIndex: breakKingdom,
          deltas,
          snapshot,
          isBreak: true,
        },
      ],
    });
    setActiveContract('trix');
    setShowBreakBox(false);
    playSfx('break', sfxEnabled);
    onToast(`تم خصم 50 من ${players[breakPlayer]} وإعادة فتح التركس`, 'info');
  };

  const handleUndo = () => {
    if (!state.history.length) return;
    const last = state.history[state.history.length - 1];
    const snap = last.snapshot as {
      scores: [number, number, number, number];
      currentKingdomIdx: number;
      lockedContracts: Record<number, TrixContract[]>;
      finished: boolean;
    };
    onUpdate({
      ...state,
      scores: snap.scores,
      currentKingdomIdx: snap.currentKingdomIdx,
      lockedContracts: snap.lockedContracts,
      finished: snap.finished,
      history: state.history.slice(0, -1),
    });
    playSfx('undo', sfxEnabled);
    onToast('تم التراجع عن آخر تسجيل', 'info');
  };

  const handleReset = () => {
    onUpdate({
      ...state,
      started: false,
      finished: false,
      currentKingdomIdx: 0,
      lockedContracts: { 0: [], 1: [], 2: [], 3: [] },
      scores: [0, 0, 0, 0],
      history: [],
    });
  };

  if (!state.started) {
    return (
      <div className="max-w-2xl mx-auto animate-enter space-y-5">
        <div className="lounge-card rounded-3xl p-6 space-y-6">
          <div>
            <h2 className="font-display text-2xl font-extrabold">إعداد تركس عادي</h2>
            <p className="text-sm text-[var(--ink-muted)] mt-1">
              اختر صاحب الـ 7♥️ وطريقة اللعب ثم ابدأ الجلسة.
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--ink-secondary)]">نظام اللعب</div>
            <div className="grid grid-cols-2 gap-2.5">
              {(['individual', 'teams'] as GameMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSetupMode(m)}
                  className={`h-12 rounded-xl border text-sm font-bold transition cursor-pointer ${
                    setupMode === m
                      ? 'bg-[var(--accent-gold-soft)] border-[var(--accent-gold)] text-[var(--accent-gold)]'
                      : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {m === 'individual' ? 'فردي (4 لاعبين)' : 'فرق (شراكة 2×2)'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[var(--ink-secondary)]">من معه 7♥️ (أول مملكة)؟</div>
              <button
                type="button"
                onClick={onOpenOrderModal}
                className="h-8 px-2.5 rounded-lg bg-[var(--accent-gold-soft)] border border-[var(--accent-gold)]/35 text-[11px] font-bold text-[var(--accent-gold)] cursor-pointer hover:brightness-105 transition"
              >
                ترتيب الممالك (سحب)
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {players.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setStarterIdx(idx);
                    onUpdate({ ...state, kingdomOrder: getDefaultKingdomOrder(idx) });
                  }}
                  className={`h-11 rounded-xl border text-sm font-semibold transition cursor-pointer ${
                    starterIdx === idx
                      ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                      : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="lounge-subtle rounded-2xl p-3.5 space-y-2">
              <div className="text-xs font-semibold text-[var(--ink-secondary)]">دبل نفس الفريق/اللاعب</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(['net', 'full'] as SelfDoubleRule[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSetupSelfRule(r)}
                    className={`h-9 rounded-lg text-xs font-semibold cursor-pointer ${
                      setupSelfRule === r
                        ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)]'
                        : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {r === 'net' ? 'صافي (-75/-25)' : 'كامل (-150/-50 بلا زيادة)'}
                  </button>
                ))}
              </div>
            </div>

            <label className="lounge-subtle rounded-2xl p-3.5 flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div className="text-xs font-semibold">قانون كسر التركس</div>
                <div className="text-[11px] text-[var(--ink-muted)]">خصم 50 عند الكسر وإعادة فتحه</div>
              </div>
              <input
                type="checkbox"
                checked={setupBreakPenalty}
                onChange={(e) => setSetupBreakPenalty(e.target.checked)}
                className="w-5 h-5 accent-amber-500"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() =>
              onUpdate({
                ...state,
                started: true,
                finished: false,
                mode: setupMode,
                selfDoubleRule: setupSelfRule,
                breakPenalty: setupBreakPenalty,
                kingdomOrder:
                  state.kingdomOrder?.length === 4 ? state.kingdomOrder : getDefaultKingdomOrder(starterIdx),
                currentKingdomIdx: 0,
                lockedContracts: { 0: [], 1: [], 2: [], 3: [] },
                scores: [0, 0, 0, 0],
                history: [],
              })
            }
            className="w-full h-12 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm hover:brightness-105 active:scale-[0.99] transition cursor-pointer"
          >
            ابدأ جلسة التركس
          </button>
        </div>
      </div>
    );
  }

  const dinariSum = dinariCounts.reduce((a, b) => a + b, 0);
  const latooshSum = latooshCounts.reduce((a, b) => a + b, 0);

  const isOrderLocked = state.history.length > 0 || totalContractsDone > 0;

  return (
    <div className="space-y-4 animate-enter">
      {/* Kingdom Progress Stepper + Toolbar */}
      <div className="lounge-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Crown className="w-4 h-4 text-[var(--accent-gold)]" />
            <span className="font-display font-bold">
              مملكة {players[currentOwnerIdx]}
            </span>
            <span className="text-[var(--ink-muted)]">·</span>
            <span className="text-xs text-[var(--ink-secondary)] num">{totalContractsDone}/20</span>
            <DealerBadge
              dealerName={players[getDealerIndex(state.history.length, 4, currentOwnerIdx)]}
              roundNumber={state.history.length + 1}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-disabled={isOrderLocked}
              onClick={() => {
                if (isOrderLocked) {
                  onToast('ترتيب 7♥️ مقفل بعد تسجيل أول جولة — استخدم إعادة ضبط لبدء لعبة جديدة', 'info');
                  return;
                }
                onOpenOrderModal();
              }}
              title={isOrderLocked ? 'الترتيب مقفل بعد تسجيل أول جولة' : 'تعديل ترتيب الممالك قبل أول تسجيل'}
              className={`h-8 px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1 transition ${
                isOrderLocked
                  ? 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-muted)] opacity-70 cursor-not-allowed'
                  : 'bg-[var(--accent-gold-soft)] border-[var(--accent-gold)]/40 text-[var(--accent-gold)] hover:brightness-105 cursor-pointer'
              }`}
            >
              {isOrderLocked && <Lock className="w-3 h-3" />}
              <span>ترتيب 7♥️</span>
            </button>
            <button
              type="button"
              onClick={handleUndo}
              disabled={!state.history.length}
              className="h-8 px-2.5 rounded-lg bg-[var(--bg-subtle)] text-xs font-semibold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>تراجع</span>
            </button>
            <AnnounceButton
              gameTitle="تركس عادي"
              names={state.mode === 'teams' ? [...teams] : [...players]}
              scores={state.mode === 'teams' ? [...getTeamDisplayScores(state.scores)] : [...state.scores]}
              onToast={onToast}
            />
            <button
              type="button"
              onClick={onShare}
              className="h-8 px-2.5 rounded-lg bg-[var(--bg-subtle)] text-xs font-semibold flex items-center gap-1 cursor-pointer"
              aria-label="مشاركة النتيجة"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onArchive}
              className="h-8 px-2.5 rounded-lg bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>أرشفة</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="h-8 px-2.5 rounded-lg bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] text-xs font-semibold cursor-pointer"
              aria-label="إعادة ضبط"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 4 Kingdom progress indicator (unlocked until first recorded score, then locked strictly in sequence) */}
        <div className="grid grid-cols-4 gap-2">
          {state.kingdomOrder.map((playerIdx, kIdx) => {
            const count = (state.lockedContracts[kIdx] || []).length;
            const active = state.currentKingdomIdx === kIdx;
            const done = count >= 5;
            const lockedTab = isOrderLocked && !active;
            return (
              <button
                key={kIdx}
                type="button"
                aria-disabled={lockedTab}
                aria-current={active ? 'step' : undefined}
                onClick={() => {
                  if (active) return;
                  if (isOrderLocked) {
                    onToast(
                      done || kIdx < state.currentKingdomIdx
                        ? 'مقفلة — لا يمكن الرجوع لمملكة منتهية بعد تسجيل أول جولة'
                        : 'مقفلة — أكمل المملكة الحالية أولاً للانتقال للتالية',
                      'info',
                    );
                    return;
                  }
                  onUpdate({ ...state, currentKingdomIdx: kIdx });
                }}
                className={`rounded-xl p-2 text-center border transition ${
                  active
                    ? 'bg-[var(--accent-gold-soft)] border-[var(--accent-gold)] text-[var(--accent-gold)] cursor-default'
                    : isOrderLocked
                      ? done
                        ? 'bg-[var(--accent-emerald-soft)] border-transparent text-[var(--accent-emerald)] opacity-80 cursor-not-allowed'
                        : 'bg-[var(--bg-subtle)] border-transparent text-[var(--ink-muted)] opacity-60 cursor-not-allowed'
                      : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:border-[var(--accent-gold)]/50 hover:text-[var(--ink-primary)] cursor-pointer'
                }`}
              >
                <div className="text-xs font-bold truncate flex items-center justify-center gap-1">
                  {lockedTab && <Lock className="w-2.5 h-2.5 shrink-0 opacity-80" />}
                  <span className="truncate">{players[playerIdx]}</span>
                </div>
                <div className="text-[10px] num mt-0.5">{count}/5</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Scoreboard */}
      <Scoreboard4
        players={players}
        teams={teams}
        scores={state.scores}
        mode={state.mode}
        highlightOwner={currentOwnerIdx}
        onAdjustPlayer={onOpenAdjust}
      />

      {/* Contract Workspace */}
      <div className="lounge-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {TRIX_CONTRACTS.map((c) => {
              const isLocked = locked.includes(c);
              const isActive = activeContract === c;
              return (
                <button
                  key={c}
                  type="button"
                  disabled={isLocked}
                  onClick={() => setActiveContract(c)}
                  className={`h-10 px-3.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    isActive && !isLocked
                      ? 'bg-[var(--accent-gold)] border-transparent text-[var(--accent-gold-ink)]'
                      : isLocked
                        ? 'bg-[var(--accent-emerald-soft)] border-transparent text-[var(--accent-emerald)]'
                        : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {isLocked && <Check className="w-3.5 h-3.5" />}
                  <span>{CONTRACT_LABELS[c]}</span>
                </button>
              );
            })}
          </div>

          {state.breakPenalty && (
            <button
              type="button"
              onClick={() => setShowBreakBox((v) => !v)}
              className="h-9 px-3 rounded-xl text-xs font-semibold bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>كسر التركس</span>
            </button>
          )}
        </div>

        {showBreakBox && (
          <div className="animate-reveal-panel rounded-2xl p-4 bg-[var(--accent-rose-soft)] border border-[var(--accent-rose)]/25 space-y-3">
            <div className="text-xs font-bold text-[var(--accent-rose)]">
              تسجيل كسر التركس (−50 على اللاعب المخالف وإعادة فتح التركس)
            </div>
            <div className="space-y-2.5">
              <div>
                <div className="text-[11px] font-semibold text-[var(--ink-secondary)] mb-1.5">اللاعب المخالف:</div>
                <PlayerChipPicker
                  names={players}
                  selectedIdx={breakPlayer}
                  onSelect={setBreakPlayer}
                  tone="rose"
                  compact
                  ariaLabel="اللاعب المخالف"
                />
              </div>
              <div>
                <div className="text-[11px] font-semibold text-[var(--ink-secondary)] mb-1.5">المملكة المعاد فتحها:</div>
                <PlayerChipPicker
                  names={state.kingdomOrder.map((pIdx) => players[pIdx])}
                  selectedIdx={breakKingdom}
                  onSelect={setBreakKingdom}
                  tone="gold"
                  compact
                  ariaLabel="المملكة المعاد فتحها"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleBreakTrix}
              className="h-10 px-4 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer active:scale-95 transition"
            >
              تطبيق الكسر (−50)
            </button>
          </div>
        )}

        {/* Active Contract Form */}
        {locked.length >= 5 ? (
          <div className="text-center py-8 space-y-2">
            <Crown className="w-8 h-8 text-[var(--accent-gold)] mx-auto" />
            <div className="font-display font-bold">مملكة {players[currentOwnerIdx]} مكتملة</div>
            <div className="text-xs text-[var(--ink-muted)]">
              {state.finished
                ? 'انتهت جميع الممالك — يمكنك أرشفة المباراة أو مشاركتها.'
                : 'اختر مملكة أخرى من الشريط بالأعلى للمتابعة.'}
            </div>
          </div>
        ) : activeContract === 'sheikh' ? (
          <div className="space-y-4">
            <div>
              <div className="text-xs font-semibold text-[var(--ink-secondary)] mb-2">من أكل شيخ الكبة؟</div>
              <PlayerChipPicker
                names={players}
                selectedIdx={sheikhEater}
                onSelect={setSheikhEater}
                tone="rose"
                badgeText={sheikhDoubled ? '-150' : '-75'}
                ariaLabel="من أكل شيخ الكبة"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setSheikhDoubled((v) => {
                  const next = !v;
                  if (next) {
                    playSfx('double', sfxEnabled);
                    setShakeSeq((s) => s + 1);
                  }
                  return next;
                });
              }}
              className={`w-full rounded-xl px-3.5 py-3 border flex items-center justify-between transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                sheikhDoubled
                  ? 'bg-gradient-to-l from-[#4d350a]/85 to-[#1b2214]/90 border-[#f2c863]/75 text-[#fde8aa] shadow-[0_6px_18px_-8px_rgba(232,184,75,0.5)] animate-impact-shake'
                  : 'lounge-subtle border-[var(--border-hairline)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
              }`}
              key={`sd-${shakeSeq > 0 && sheikhDoubled ? shakeSeq : 'off'}`}
            >
              <span className="text-sm font-bold">الشيخ مدبّل؟</span>
              <span
                className={`num text-xs font-extrabold px-2.5 py-1 rounded-lg transition-all ${
                  sheikhDoubled
                    ? 'bg-[#e8b84b] text-[#1c1303] animate-chip-pop'
                    : 'bg-[var(--bg-surface)] text-[var(--ink-muted)]'
                }`}
              >
                {sheikhDoubled ? '×2 مدبّل ✓' : 'تفعيل ×2'}
              </span>
            </button>

            {sheikhDoubled && (
              <div className="animate-reveal-panel rounded-2xl p-3 bg-[var(--accent-emerald-soft)]/50 border border-[var(--accent-emerald)]/30 space-y-2">
                <div className="text-xs font-bold text-[var(--accent-emerald)]">من الذي دبّل الشيخ؟</div>
                <PlayerChipPicker
                  names={players}
                  selectedIdx={sheikhDoubler}
                  onSelect={setSheikhDoubler}
                  tone="emerald"
                  badgeText={isSameSide(sheikhEater, sheikhDoubler, state.mode) ? undefined : '+75'}
                  ariaLabel="من دبّل الشيخ"
                />
                {isSameSide(sheikhEater, sheikhDoubler, state.mode) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-2.5 py-2 bg-[var(--accent-gold-soft)]/70 border border-[var(--accent-gold)]/35 text-[11px] font-semibold text-[var(--accent-gold)]">
                    <span>
                      {state.selfDoubleRule === 'full'
                        ? 'دبل على نفسه: بياكلها -150 بدون زيادة (+75).'
                        : 'دبل على نفسه (حالياً صافي -75).'}
                    </span>
                    {state.selfDoubleRule !== 'full' && (
                      <button
                        type="button"
                        onClick={() => onUpdate({ ...state, selfDoubleRule: 'full' })}
                        className="px-2 py-0.5 rounded-lg bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold cursor-pointer"
                      >
                        خلّيها -150 بلا زيادة
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleSaveSheikh}
              className="w-full h-12 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm cursor-pointer active:scale-[0.99] transition shadow-md"
            >
              حفظ نتيجة شيخ الكبة
            </button>
          </div>
        ) : activeContract === 'banat' ? (
          <div className="space-y-3">
            {banatEntries.map((entry, idx) => {
              const queen = QUEENS_META[idx];
              return (
              <div
                key={idx}
                className={`rounded-2xl p-3 border space-y-2.5 transition-all duration-200 ${
                  entry.doubled
                    ? 'bg-gradient-to-br from-[#2a1f09]/65 via-[var(--bg-subtle)] to-[#0d281f]/60 border-[#e8b84b]/45'
                    : 'lounge-subtle border-[var(--border-hairline)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      dir="ltr"
                      className={`h-7 px-2 rounded-lg border text-xs font-extrabold flex items-center justify-center shrink-0 ${queen.badgeClass}`}
                    >
                      {queen.symbol}
                    </span>
                    <span className="text-xs font-bold truncate">{queen.name}</span>
                    <span className="text-[11px] text-[var(--ink-muted)] num shrink-0">
                      ({entry.doubled ? '−50' : '−25'})
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const next = [...banatEntries];
                      const nextDoubled = !next[idx].doubled;
                      next[idx] = { ...next[idx], doubled: nextDoubled };
                      setBanatEntries(next);
                      if (nextDoubled) playSfx('double', sfxEnabled);
                    }}
                    className={`h-8 px-3 rounded-lg border text-xs font-extrabold transition-all duration-200 active:scale-95 cursor-pointer shrink-0 ${
                      entry.doubled
                        ? 'bg-[#e8b84b] border-[#f6d97e] text-[#1c1303] shadow-[0_4px_14px_-4px_rgba(232,184,75,0.6)] animate-chip-pop'
                        : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {entry.doubled ? '×2 مدبّلة ✓' : 'دبل ×2'}
                  </button>
                </div>

                <div className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                  من أكل {queen.name}؟
                </div>

                <PlayerChipPicker
                  names={players}
                  selectedIdx={entry.eaterIdx}
                  onSelect={(pIdx) => {
                    const next = [...banatEntries];
                    next[idx] = { ...next[idx], eaterIdx: pIdx };
                    setBanatEntries(next);
                  }}
                  tone="rose"
                  compact
                  ariaLabel={`من أكل ${queen.name}`}
                />

                {entry.doubled && (
                  <div className="animate-reveal-panel pt-2 border-t border-[#e8b84b]/25 space-y-1.5">
                    <div className="text-[11px] font-bold text-[var(--accent-emerald)]">من الذي دبّل البنت؟</div>
                    <PlayerChipPicker
                      names={players}
                      selectedIdx={entry.doublerIdx}
                      onSelect={(pIdx) => {
                        const next = [...banatEntries];
                        next[idx] = { ...next[idx], doublerIdx: pIdx };
                        setBanatEntries(next);
                      }}
                      tone="emerald"
                      compact
                      badgeText={isSameSide(entry.eaterIdx, entry.doublerIdx, state.mode) ? undefined : '+25'}
                      ariaLabel={`صاحب دبل البنت ${idx + 1}`}
                    />
                    {isSameSide(entry.eaterIdx, entry.doublerIdx, state.mode) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 bg-[var(--accent-gold-soft)]/70 border border-[var(--accent-gold)]/35 text-[11px] font-semibold text-[var(--accent-gold)]">
                        <span>
                          {state.selfDoubleRule === 'full'
                            ? 'دبل على نفسه: بياكلها -50 بدون زيادة (+25).'
                            : 'دبل على نفسه (حالياً صافي -25).'}
                        </span>
                        {state.selfDoubleRule !== 'full' && (
                          <button
                            type="button"
                            onClick={() => onUpdate({ ...state, selfDoubleRule: 'full' })}
                            className="px-2 py-0.5 rounded-lg bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold cursor-pointer"
                          >
                            خلّيها -50 بلا زيادة
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
              );
            })}
            <button
              type="button"
              onClick={handleSaveBanat}
              className="w-full h-12 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm cursor-pointer active:scale-[0.99] transition shadow-md"
            >
              حفظ نتيجة البنات الأربع
            </button>
          </div>
        ) : activeContract === 'dinari' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">وزّع 13 ورقة ديناري (كل ورقة −10)</span>
              <div className="flex items-center gap-2">
                {dinariSum > 0 && (
                  <button
                    type="button"
                    onClick={() => setDinariCounts([0, 0, 0, 0])}
                    className="text-[11px] font-semibold text-[var(--accent-rose)] hover:underline cursor-pointer"
                  >
                    تصفير
                  </button>
                )}
                <span className={`num font-bold ${dinariSum === 13 ? 'text-[var(--accent-emerald)]' : 'text-[var(--accent-gold)]'}`}>
                  {dinariSum === 13 ? '13/13 مكتمل ✓' : `${dinariSum}/13 (متبقي ${Math.max(0, 13 - dinariSum)})`}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {players.map((p, idx) => (
                <CountStepper
                  key={idx}
                  label={p}
                  sublabel={`-${dinariCounts[idx] * 10}`}
                  value={dinariCounts[idx]}
                  max={dinariCounts[idx] + Math.max(0, 13 - dinariSum)}
                  sharedSum={dinariSum}
                  sharedTotal={13}
                  sfxEnabled={sfxEnabled}
                  onStep={(delta) => {
                    setDinariCounts((prev) => setClampedSharedCount(prev, idx, prev[idx] + delta, 13));
                  }}
                  onFillRest={() => {
                    setDinariCounts((prev) => {
                      const rem = Math.max(0, 13 - prev.reduce((a, b) => a + b, 0));
                      return setClampedSharedCount(prev, idx, prev[idx] + rem, 13);
                    });
                  }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={handleSaveDinari}
              disabled={dinariSum !== 13}
              className="w-full h-12 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm disabled:opacity-45 cursor-pointer"
            >
              حفظ نتيجة الديناري
            </button>
          </div>
        ) : activeContract === 'latoosh' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">وزّع 13 لطشاً (كل لطش −15)</span>
              <div className="flex items-center gap-2">
                {latooshSum > 0 && (
                  <button
                    type="button"
                    onClick={() => setLatooshCounts([0, 0, 0, 0])}
                    className="text-[11px] font-semibold text-[var(--accent-rose)] hover:underline cursor-pointer"
                  >
                    تصفير
                  </button>
                )}
                <span className={`num font-bold ${latooshSum === 13 ? 'text-[var(--accent-emerald)]' : 'text-[var(--accent-gold)]'}`}>
                  {latooshSum === 13 ? '13/13 مكتمل ✓' : `${latooshSum}/13 (متبقي ${Math.max(0, 13 - latooshSum)})`}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {players.map((p, idx) => (
                <CountStepper
                  key={idx}
                  label={p}
                  sublabel={`-${latooshCounts[idx] * 15}`}
                  value={latooshCounts[idx]}
                  max={latooshCounts[idx] + Math.max(0, 13 - latooshSum)}
                  sharedSum={latooshSum}
                  sharedTotal={13}
                  sfxEnabled={sfxEnabled}
                  onStep={(delta) => {
                    setLatooshCounts((prev) => setClampedSharedCount(prev, idx, prev[idx] + delta, 13));
                  }}
                  onFillRest={() => {
                    setLatooshCounts((prev) => {
                      const rem = Math.max(0, 13 - prev.reduce((a, b) => a + b, 0));
                      return setClampedSharedCount(prev, idx, prev[idx] + rem, 13);
                    });
                  }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={handleSaveLatoosh}
              disabled={latooshSum !== 13}
              className="w-full h-12 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm disabled:opacity-45 cursor-pointer"
            >
              حفظ نتيجة اللطوش
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">
                اضغط اللاعبين حسب ترتيب الخروج (+200، +150، +100، +50)
              </span>
              {trixOrder.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTrixOrder([])}
                  className="text-[var(--accent-rose)] font-semibold cursor-pointer"
                >
                  مسح
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {players.map((p, idx) => {
                const pos = trixOrder.indexOf(idx);
                const pts = [200, 150, 100, 50][pos];
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (pos >= 0) {
                        setTrixOrder(trixOrder.filter((x) => x !== idx));
                      } else if (trixOrder.length < 4) {
                        setTrixOrder([...trixOrder, idx]);
                      }
                    }}
                    className={`h-16 rounded-2xl border flex flex-col items-center justify-center transition cursor-pointer ${
                      pos >= 0
                        ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                        : 'bg-[var(--bg-subtle)] border-transparent text-[var(--ink-primary)]'
                    }`}
                  >
                    <span className="text-sm font-bold">{p}</span>
                    <span className="text-[11px] num mt-0.5">
                      {pos >= 0 ? `#${pos + 1} (+${pts})` : 'اختر'}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={handleSaveTrix}
              disabled={trixOrder.length !== 4}
              className="w-full h-12 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm disabled:opacity-45 cursor-pointer"
            >
              حفظ نتيجة التركس
            </button>
          </div>
        )}
      </div>

      <GoldConfettiBurst burstKey={confettiKey} />

      <KingdomSummaryBanner summary={kingdomSummary} onClose={() => setKingdomSummary(null)} />

      {state.finished && (
        <div className="rounded-2xl p-4 bg-[var(--accent-gold-soft)] border border-[var(--accent-gold)]/45 space-y-3 gold-shimmer-card animate-reveal-panel">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Crown className="w-5 h-5 text-[var(--accent-gold)] shrink-0" />
              <div className="font-display font-bold text-sm">انتهت الممالك الأربع — شارك بطاقة التتويج!</div>
            </div>
            <button
              type="button"
              onClick={onShare}
              className="h-9 px-4 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] text-xs font-bold flex items-center gap-1.5 cursor-pointer active:scale-95 transition"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>بطاقة التتويج للواتساب</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {computeSessionAwards(state.history, players, state.scores).map((award) => (
              <span
                key={award.id}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[var(--bg-surface)]/85 border border-[var(--border-hairline)] text-[11px] font-bold"
              >
                <span className="text-[var(--accent-gold)]">{award.title}:</span>
                <span>{award.playerName}</span>
                <span dir="ltr" className="num opacity-75 text-[10px]">({award.detail})</span>
              </span>
            ))}
          </div>
        </div>
      )}

      <RoundHistoryList
        history={state.history}
        labels={players}
        teams={state.mode === 'teams' ? teams : undefined}
        defaultGroupByTeam={state.mode === 'teams'}
        onEdit={(id, newDeltas, newNote) => {
          const res = editHistoryEntry(state.history, id, newDeltas, 4, newNote);
          onUpdate({ ...state, history: res.history, scores: res.scores as [number, number, number, number] });
          playSfx('save', sfxEnabled);
          onToast('تم تعديل الجولة وإعادة حساب المجموع', 'ok');
        }}
        onDelete={(id) => {
          const res = deleteHistoryEntry(state.history, id, 4);
          onUpdate({ ...state, history: res.history, scores: res.scores as [number, number, number, number] });
          playSfx('undo', sfxEnabled);
          onToast('تم حذف الجولة وإعادة حساب المجموع', 'info');
        }}
      />
    </div>
  );
}
