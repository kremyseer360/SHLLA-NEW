import React, { useState } from 'react';
import { Archive, Check, Crown, Lock, RotateCcw, Share2, Undo2 } from 'lucide-react';
import type { ComplexContract, ComplexState, GameMode, SelfDoubleRule } from '../types/shilla';
import {
  calculateComplexAllDeltas,
  calculateTrixOrderDeltas,
  getDefaultKingdomOrder,
  getTeamDisplayScores,
  isSameSide,
  setClampedSharedCount,
} from '../utils/gameRules';
import { AnnounceButton } from './AnnounceButton';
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

interface ComplexViewProps {
  players: [string, string, string, string];
  teams: [string, string];
  state: ComplexState;
  onUpdate: (next: ComplexState) => void;
  onOpenAdjust: (playerIdx: number) => void;
  onArchive: () => void;
  onShare: () => void;
  onChallengeEvent: (id: 'ch_sheikh' | 'ch_clean' | 'ch_trix1', playerName: string) => void;
  sfxEnabled?: boolean;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

export function ComplexView({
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
}: ComplexViewProps) {
  const [starterIdx, setStarterIdx] = useState(0);
  const [setupMode, setSetupMode] = useState<GameMode>(state.mode);
  const [setupSelfRule, setSetupSelfRule] = useState<SelfDoubleRule>(state.selfDoubleRule);
  const [activeContract, setActiveContract] = useState<ComplexContract>('complexAll');

  const [sheikhEater, setSheikhEater] = useState(0);
  const [sheikhDoubled, setSheikhDoubled] = useState(false);
  const [sheikhDoubler, setSheikhDoubler] = useState(1);
  const [banatCounts, setBanatCounts] = useState<[number, number, number, number]>([1, 1, 1, 1]);
  const [dinariCounts, setDinariCounts] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [latooshCounts, setLatooshCounts] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [trixOrder, setTrixOrder] = useState<number[]>([]);
  const [kingdomSummary, setKingdomSummary] = useState<KingdomSummary | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);

  const currentOwnerIdx = state.kingdomOrder[state.currentKingdomIdx] ?? 0;
  const locked = state.lockedContracts[state.currentKingdomIdx] || [];

  const commit = (contract: ComplexContract, deltas: [number, number, number, number], label: string) => {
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
    const nextHistory = [
      ...state.history,
      {
        id: `cx_${Date.now()}`,
        timestamp: Date.now(),
        label,
        kingdomOwner: currentOwnerIdx,
        kingdomIndex: state.currentKingdomIdx,
        contract,
        deltas,
        snapshot,
      },
    ];
    let nextIdx = state.currentKingdomIdx;
    let finished = false;
    if (nextLocked[state.currentKingdomIdx].length >= 2) {
      if (state.currentKingdomIdx < 3) {
        nextIdx += 1;
        const summary = computeKingdomSummary(
          nextHistory,
          currentOwnerIdx,
          state.currentKingdomIdx,
          players,
          state.mode,
          teams,
          state.kingdomOrder[nextIdx],
        );
        if (summary) setKingdomSummary(summary);
      } else {
        finished = true;
        setKingdomSummary(null);
        setConfettiKey((k) => k + 1);
      }
    }
    onUpdate({
      ...state,
      scores: nextScores,
      lockedContracts: nextLocked,
      currentKingdomIdx: nextIdx,
      finished,
      history: nextHistory,
    });
    const nextOpen: ComplexContract = (nextLocked[nextIdx] || []).includes('complexAll')
      ? 'trix'
      : 'complexAll';
    setActiveContract(nextOpen);
    playSfx(finished ? 'win' : 'save', sfxEnabled);
    onToast(finished ? 'انتهت جلسة الكمبلكس!' : 'تم تسجيل الجولة بنجاح', 'ok');
  };

  if (!state.started) {
    return (
      <div className="max-w-2xl mx-auto animate-enter">
        <div className="lounge-card rounded-3xl p-6 space-y-6">
          <div>
            <h2 className="font-display text-2xl font-extrabold">إعداد تركس كمبلكس</h2>
            <p className="text-sm text-[var(--ink-muted)] mt-1">
              مجمع كامل (شيخ + بنات + ديناري + لطوش) + تركس لكل مملكة.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {(['individual', 'teams'] as GameMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSetupMode(m)}
                className={`h-12 rounded-xl border text-sm font-bold cursor-pointer ${
                  setupMode === m
                    ? 'bg-[var(--accent-gold-soft)] border-[var(--accent-gold)] text-[var(--accent-gold)]'
                    : 'bg-[var(--bg-subtle)] border-transparent text-[var(--ink-secondary)]'
                }`}
              >
                {m === 'individual' ? 'فردي' : 'فرق 2×2'}
              </button>
            ))}
          </div>
          <div>
            <div className="text-xs font-semibold text-[var(--ink-secondary)] mb-2">صاحب أول مملكة (7♥️)</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {players.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setStarterIdx(idx)}
                  className={`h-11 rounded-xl border text-sm font-semibold cursor-pointer ${
                    starterIdx === idx
                      ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                      : 'bg-[var(--bg-subtle)] border-transparent text-[var(--ink-secondary)]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className="lounge-subtle rounded-2xl p-3.5 space-y-2">
            <div className="text-xs font-semibold text-[var(--ink-secondary)]">دبل نفس الفريق/اللاعب</div>
            <div className="grid grid-cols-2 gap-2">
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
          <button
            type="button"
            onClick={() =>
              onUpdate({
                ...state,
                started: true,
                finished: false,
                mode: setupMode,
                selfDoubleRule: setupSelfRule,
                kingdomOrder: getDefaultKingdomOrder(starterIdx),
                currentKingdomIdx: 0,
                lockedContracts: { 0: [], 1: [], 2: [], 3: [] },
                scores: [0, 0, 0, 0],
                history: [],
              })
            }
            className="w-full h-12 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm cursor-pointer"
          >
            ابدأ جلسة الكمبلكس
          </button>
        </div>
      </div>
    );
  }

  const banatSum = banatCounts.reduce((a, b) => a + b, 0);
  const dinariSum = dinariCounts.reduce((a, b) => a + b, 0);
  const latooshSum = latooshCounts.reduce((a, b) => a + b, 0);
  const readyAll = banatSum === 4 && dinariSum === 13 && latooshSum === 13;

  return (
    <div className="space-y-4 animate-enter">
      <div className="lounge-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Crown className="w-4 h-4 text-[var(--accent-gold)]" />
            <span className="font-display font-bold">مملكة {players[currentOwnerIdx]}</span>
            <DealerBadge
              dealerName={players[getDealerIndex(state.history.length, 4, currentOwnerIdx)]}
              roundNumber={state.history.length + 1}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!state.history.length}
              onClick={() => {
                const last = state.history[state.history.length - 1];
                const snap = last.snapshot as {
                  scores: [number, number, number, number];
                  currentKingdomIdx: number;
                  lockedContracts: Record<number, ComplexContract[]>;
                  finished: boolean;
                };
                onUpdate({ ...state, ...snap, history: state.history.slice(0, -1) });
              }}
              className="h-8 px-2.5 rounded-lg bg-[var(--bg-subtle)] text-xs font-semibold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>تراجع</span>
            </button>
            <AnnounceButton
              gameTitle="تركس كمبلكس"
              names={state.mode === 'teams' ? [...teams] : [...players]}
              scores={state.mode === 'teams' ? [...getTeamDisplayScores(state.scores)] : [...state.scores]}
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
              onClick={() =>
                onUpdate({
                  ...state,
                  started: false,
                  finished: false,
                  currentKingdomIdx: 0,
                  lockedContracts: { 0: [], 1: [], 2: [], 3: [] },
                  scores: [0, 0, 0, 0],
                  history: [],
                })
              }
              className="h-8 px-2.5 rounded-lg bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] text-xs cursor-pointer"
              aria-label="إعادة ضبط"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {state.kingdomOrder.map((pIdx, kIdx) => {
            const count = (state.lockedContracts[kIdx] || []).length;
            const totalLocked = Object.values(state.lockedContracts).reduce((sum, arr) => sum + arr.length, 0);
            const isOrderLocked = state.history.length > 0 || totalLocked > 0;
            const active = state.currentKingdomIdx === kIdx;
            const done = count >= 2;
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
                  <span className="truncate">{players[pIdx]}</span>
                </div>
                <div className="text-[10px] num">{count}/2</div>
              </button>
            );
          })}
        </div>
      </div>

      <Scoreboard4
        players={players}
        teams={teams}
        scores={state.scores}
        mode={state.mode}
        highlightOwner={currentOwnerIdx}
        onAdjustPlayer={onOpenAdjust}
      />

      <div className="lounge-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex gap-2">
          {(['complexAll', 'trix'] as ComplexContract[]).map((c) => {
            const isLocked = locked.includes(c);
            return (
              <button
                key={c}
                type="button"
                disabled={isLocked}
                onClick={() => setActiveContract(c)}
                className={`h-10 px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-45 ${
                  activeContract === c && !isLocked
                    ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)]'
                    : isLocked
                      ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                }`}
              >
                {isLocked && <Check className="w-3.5 h-3.5" />}
                <span>{c === 'complexAll' ? 'المجمع الكامل' : 'التركس'}</span>
              </button>
            );
          })}
        </div>

        {activeContract === 'complexAll' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="lounge-subtle rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold">
                    شيخ الكبة <span className="num text-[var(--ink-muted)]">({sheikhDoubled ? '−150' : '−75'})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSheikhDoubled((v) => {
                        const next = !v;
                        if (next) playSfx('double', sfxEnabled);
                        return next;
                      })
                    }
                    className={`h-8 px-3 rounded-lg border text-xs font-extrabold transition-all duration-200 active:scale-95 cursor-pointer ${
                      sheikhDoubled
                        ? 'bg-[#e8b84b] border-[#f6d97e] text-[#1c1303] shadow-[0_4px_14px_-4px_rgba(232,184,75,0.6)] animate-chip-pop'
                        : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {sheikhDoubled ? '×2 مدبّل ✓' : 'دبل ×2'}
                  </button>
                </div>
                <PlayerChipPicker
                  names={players}
                  selectedIdx={sheikhEater}
                  onSelect={setSheikhEater}
                  tone="rose"
                  compact
                  ariaLabel="من أكل شيخ الكبة"
                />
                {sheikhDoubled && (
                  <div className="animate-reveal-panel pt-2 border-t border-[#e8b84b]/25 space-y-1.5">
                    <div className="text-[11px] font-bold text-[var(--accent-emerald)]">من الذي دبّل الشيخ؟</div>
                    <PlayerChipPicker
                      names={players}
                      selectedIdx={sheikhDoubler}
                      onSelect={setSheikhDoubler}
                      tone="emerald"
                      compact
                      badgeText={isSameSide(sheikhEater, sheikhDoubler, state.mode) ? undefined : '+75'}
                      ariaLabel="من دبّل الشيخ"
                    />
                    {isSameSide(sheikhEater, sheikhDoubler, state.mode) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 bg-[var(--accent-gold-soft)]/70 border border-[var(--accent-gold)]/35 text-[11px] font-semibold text-[var(--accent-gold)]">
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
              </div>

              <div className="lounge-subtle rounded-xl p-3 flex flex-col justify-center gap-1 text-xs">
                <div className="flex justify-between">
                  <span>البنات</span>
                  <span className={`num font-bold ${banatSum === 4 ? 'text-[var(--accent-emerald)]' : 'text-[var(--accent-rose)]'}`}>{banatSum}/4</span>
                </div>
                <div className="flex justify-between">
                  <span>الديناري</span>
                  <span className={`num font-bold ${dinariSum === 13 ? 'text-[var(--accent-emerald)]' : 'text-[var(--accent-rose)]'}`}>{dinariSum}/13</span>
                </div>
                <div className="flex justify-between">
                  <span>اللطوش</span>
                  <span className={`num font-bold ${latooshSum === 13 ? 'text-[var(--accent-emerald)]' : 'text-[var(--accent-rose)]'}`}>{latooshSum}/13</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink-secondary)]">البنات (المطلوب 4)</span>
                <div className="flex items-center gap-2">
                  {banatSum > 0 && (
                    <button
                      type="button"
                      onClick={() => setBanatCounts([0, 0, 0, 0])}
                      className="text-[11px] font-semibold text-[var(--accent-rose)] hover:underline cursor-pointer"
                    >
                      تصفير
                    </button>
                  )}
                  <span className={`num font-bold ${banatSum === 4 ? 'text-[var(--accent-emerald)]' : 'text-[var(--accent-gold)]'}`}>
                    {banatSum}/4
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {players.map((p, i) => (
                  <CountStepper
                    key={i}
                    label={p}
                    sublabel={`-${banatCounts[i] * 25}`}
                    value={banatCounts[i]}
                    max={banatCounts[i] + Math.max(0, 4 - banatSum)}
                    sharedSum={banatSum}
                    sharedTotal={4}
                    sfxEnabled={sfxEnabled}
                    onStep={(delta) => {
                      setBanatCounts((prev) => setClampedSharedCount(prev, i, prev[i] + delta, 4));
                    }}
                    onFillRest={() => {
                      setBanatCounts((prev) => {
                        const rem = Math.max(0, 4 - prev.reduce((a, b) => a + b, 0));
                        return setClampedSharedCount(prev, i, prev[i] + rem, 4);
                      });
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink-secondary)]">الديناري (المطلوب 13)</span>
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
                    {dinariSum === 13 ? '13/13 ✓' : `${dinariSum}/13 (متبقي ${Math.max(0, 13 - dinariSum)})`}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {players.map((p, i) => (
                  <CountStepper
                    key={i}
                    label={p}
                    sublabel={`-${dinariCounts[i] * 10}`}
                    value={dinariCounts[i]}
                    max={dinariCounts[i] + Math.max(0, 13 - dinariSum)}
                    sharedSum={dinariSum}
                    sharedTotal={13}
                    sfxEnabled={sfxEnabled}
                    onStep={(delta) => {
                      setDinariCounts((prev) => setClampedSharedCount(prev, i, prev[i] + delta, 13));
                    }}
                    onFillRest={() => {
                      setDinariCounts((prev) => {
                        const rem = Math.max(0, 13 - prev.reduce((a, b) => a + b, 0));
                        return setClampedSharedCount(prev, i, prev[i] + rem, 13);
                      });
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink-secondary)]">اللطوش (المطلوب 13)</span>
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
                    {latooshSum === 13 ? '13/13 ✓' : `${latooshSum}/13 (متبقي ${Math.max(0, 13 - latooshSum)})`}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {players.map((p, i) => (
                  <CountStepper
                    key={i}
                    label={p}
                    sublabel={`-${latooshCounts[i] * 15}`}
                    value={latooshCounts[i]}
                    max={latooshCounts[i] + Math.max(0, 13 - latooshSum)}
                    sharedSum={latooshSum}
                    sharedTotal={13}
                    sfxEnabled={sfxEnabled}
                    onStep={(delta) => {
                      setLatooshCounts((prev) => setClampedSharedCount(prev, i, prev[i] + delta, 13));
                    }}
                    onFillRest={() => {
                      setLatooshCounts((prev) => {
                        const rem = Math.max(0, 13 - prev.reduce((a, b) => a + b, 0));
                        return setClampedSharedCount(prev, i, prev[i] + rem, 13);
                      });
                    }}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={!readyAll}
              onClick={() => {
                const res = calculateComplexAllDeltas({
                  sheikhEater,
                  sheikhDoubled,
                  sheikhDoubler,
                  banatCounts,
                  dinariCounts,
                  latooshCounts,
                  mode: state.mode,
                  selfDoubleRule: state.selfDoubleRule,
                });
                if (!res.ok) {
                  onToast(res.error || 'تحقق من الأرقام', 'err');
                  return;
                }
                commit('complexAll', res.deltas, 'المجمع الكامل');
                if (res.earnedSheikh && res.sheikhHeroIdx !== null) {
                  onChallengeEvent('ch_sheikh', players[res.sheikhHeroIdx]);
                }
                if (res.cleanPlayers.length > 0) {
                  onChallengeEvent('ch_clean', players[res.cleanPlayers[0]]);
                }
                setDinariCounts([0, 0, 0, 0]);
                setLatooshCounts([0, 0, 0, 0]);
                setSheikhDoubled(false);
              }}
              className="w-full h-12 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm disabled:opacity-45 cursor-pointer"
            >
              حفظ المجمع الكامل
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {players.map((p, idx) => {
                const pos = trixOrder.indexOf(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      setTrixOrder(
                        pos >= 0 ? trixOrder.filter((x) => x !== idx) : [...trixOrder, idx].slice(0, 4)
                      )
                    }
                    className={`h-16 rounded-2xl border flex flex-col items-center justify-center cursor-pointer ${
                      pos >= 0
                        ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                        : 'bg-[var(--bg-subtle)] border-transparent'
                    }`}
                  >
                    <span className="text-sm font-bold">{p}</span>
                    <span className="text-[11px] num">{pos >= 0 ? `#${pos + 1}` : 'اختر'}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={trixOrder.length !== 4}
              onClick={() => {
                const res = calculateTrixOrderDeltas(trixOrder as [number, number, number, number]);
                if (!res.ok) return onToast(res.error || 'خطأ', 'err');
                commit('trix', res.deltas, 'تركس كمبلكس');
                onChallengeEvent('ch_trix1', players[res.firstPlayerIdx]);
                setTrixOrder([]);
              }}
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
              <div className="font-display font-bold text-sm">انتهت جلسة الكمبلكس — شارك بطاقة التتويج!</div>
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
