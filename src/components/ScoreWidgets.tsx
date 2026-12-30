import React, { useEffect, useRef, useState } from 'react';
import { Award, Check, Crown, Medal, Pencil, Shuffle, Trash2, Trophy, X } from 'lucide-react';
import type { GameMode, HistoryEntry } from '../types/shilla';
import { computeStandings, getTeamDisplayScores } from '../utils/gameRules';
import { buildHistoryKingdomGroups, combinePartnerDeltas } from '../utils/statsAndRounds';
import { playStepperTick } from '../utils/sfx';
import { RollingNumber } from './AppleEffects';

interface Scoreboard4Props {
  players: [string, string, string, string];
  teams: [string, string];
  scores: [number, number, number, number];
  mode: GameMode;
  onAdjustPlayer?: (idx: number) => void;
  highlightOwner?: number;
}

export function Scoreboard4({
  players,
  teams,
  scores,
  mode,
  onAdjustPlayer,
  highlightOwner,
}: Scoreboard4Props) {
  const allZero = scores.every((s) => s === 0);
  const standings = computeStandings(scores);
  const rankMap = new Map(standings.map((s) => [s.index, s.rank]));
  const teamTotals = getTeamDisplayScores(scores);
  const maxAbs = Math.max(100, ...scores.map((s) => Math.abs(s)));
  const maxTeamAbs = Math.max(100, ...teamTotals.map((s) => Math.abs(s)));

  // Track score deltas to show floating "+200 / -150" bubbles and subtle pulse halos
  const prevScoresRef = useRef<number[]>([...scores]);
  const prevTeamsRef = useRef<[number, number]>([teamTotals[0], teamTotals[1]]);
  const [scoreBursts, setScoreBursts] = useState<Record<number, { delta: number; seq: number }>>({});
  const [teamBursts, setTeamBursts] = useState<Record<number, { delta: number; seq: number }>>({});
  const burstSeqRef = useRef(0);

  useEffect(() => {
    const prev = prevScoresRef.current;
    const nextBursts: Record<number, { delta: number; seq: number }> = {};
    let changed = false;
    for (let i = 0; i < 4; i++) {
      const diff = scores[i] - (prev[i] ?? 0);
      if (diff !== 0) {
        burstSeqRef.current += 1;
        nextBursts[i] = { delta: diff, seq: burstSeqRef.current };
        changed = true;
      }
    }
    prevScoresRef.current = [...scores];
    if (changed) {
      setScoreBursts((curr) => ({ ...curr, ...nextBursts }));
      const t = setTimeout(() => setScoreBursts({}), 1450);
      return () => clearTimeout(t);
    }
  }, [scores[0], scores[1], scores[2], scores[3]]);

  useEffect(() => {
    const prev = prevTeamsRef.current;
    const nextBursts: Record<number, { delta: number; seq: number }> = {};
    let changed = false;
    for (let i = 0; i < 2; i++) {
      const diff = teamTotals[i] - (prev[i] ?? 0);
      if (diff !== 0) {
        burstSeqRef.current += 1;
        nextBursts[i] = { delta: diff, seq: burstSeqRef.current };
        changed = true;
      }
    }
    prevTeamsRef.current = [teamTotals[0], teamTotals[1]];
    if (changed) {
      setTeamBursts((curr) => ({ ...curr, ...nextBursts }));
      const t = setTimeout(() => setTeamBursts({}), 1450);
      return () => clearTimeout(t);
    }
  }, [teamTotals[0], teamTotals[1]]);

  if (mode === 'teams') {
    const teamStandings = computeStandings(teamTotals);
    const teamRankMap = new Map(teamStandings.map((s) => [s.index, s.rank]));

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[0, 1].map((tIdx) => {
          const total = teamTotals[tIdx];
          const rank = teamRankMap.get(tIdx) ?? tIdx + 1;
          const isLeader = !allZero && rank === 1 && teamTotals[0] !== teamTotals[1];
          const p0Idx = tIdx * 2;
          const p1Idx = tIdx * 2 + 1;
          const hasOwner = highlightOwner === p0Idx || highlightOwner === p1Idx;
          const barPct = Math.min(100, Math.round((Math.abs(total) / maxTeamAbs) * 100));
          const burst = teamBursts[tIdx];
          const pulseClass = burst ? (burst.delta > 0 ? 'pulse-emerald' : 'pulse-rose') : '';

          return (
            <div
              key={`${tIdx}-${burst?.seq || 0}`}
              className={`relative lounge-card rounded-2xl p-4 space-y-3 transition-all ${pulseClass} ${
                hasOwner
                  ? 'ring-1 ring-[var(--accent-gold)]'
                  : isLeader
                    ? 'border-[var(--border-strong)]'
                    : ''
              }`}
            >
              {burst && (
                <span
                  key={`tb-${burst.seq}`}
                  dir="ltr"
                  className={`pointer-events-none absolute top-2 left-3 z-20 px-2 py-0.5 rounded-full text-[11px] font-extrabold num shadow-lg animate-float-delta ${
                    burst.delta > 0
                      ? 'bg-emerald-500 text-emerald-950'
                      : 'bg-rose-500 text-white'
                  }`}
                >
                  {burst.delta > 0 ? `+${burst.delta}` : burst.delta}
                </span>
              )}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {!allZero && rank === 1 && <Trophy className="w-4 h-4 text-amber-400 shrink-0" />}
                    {!allZero && rank === 2 && <Medal className="w-4 h-4 text-slate-400 shrink-0" />}
                    <span className="font-display text-sm sm:text-base font-bold truncate">
                      {teams[tIdx]}
                    </span>
                    {!allZero && (
                      <span className="num text-[11px] font-bold text-[var(--ink-muted)]">#{rank}</span>
                    )}
                  </div>
                  {!(teams[tIdx].includes(players[p0Idx]) && teams[tIdx].includes(players[p1Idx])) && (
                    <div className="text-xs text-[var(--ink-secondary)] truncate mt-0.5">
                      {players[p0Idx]} · {players[p1Idx]}
                    </div>
                  )}
                </div>

                <div
                  className={`text-3xl font-extrabold leading-none shrink-0 ${
                    total > 0
                      ? 'text-[var(--accent-emerald)]'
                      : total < 0
                        ? 'text-[var(--accent-rose)]'
                        : 'text-[var(--ink-primary)]'
                  }`}
                >
                  <RollingNumber value={total} />
                </div>
              </div>

              {/* Clean comparative team bar */}
              <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    total >= 0 ? 'bg-[var(--accent-emerald)]' : 'bg-[var(--accent-rose)]'
                  }`}
                  style={{ width: `${barPct}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-hairline)]">
                <span className="text-[10px] font-semibold text-[var(--ink-muted)]">
                  {hasOwner && highlightOwner !== undefined
                    ? `مملكة ${players[highlightOwner]}`
                    : 'مجموع الشريكين'}
                </span>
                {onAdjustPlayer && (
                  <div className="flex items-center gap-1.5">
                    {[p0Idx, p1Idx].map((pIdx) => (
                      <button
                        key={pIdx}
                        type="button"
                        onClick={() => onAdjustPlayer(pIdx)}
                        className="h-6 px-2 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--accent-gold-soft)] border border-[var(--border-hairline)] text-[10px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--accent-gold)] flex items-center gap-1 transition cursor-pointer"
                        title={`تعديل نقاط ${players[pIdx]}`}
                      >
                        <Pencil className="w-2.5 h-2.5" />
                        <span className="truncate max-w-[72px]">{players[pIdx]}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
      {players.map((name, idx) => {
        const score = scores[idx];
        const rank = rankMap.get(idx) ?? 4;
        const isOwner = highlightOwner === idx;
        const barPct = Math.min(100, Math.round((Math.abs(score) / maxAbs) * 100));
        const burst = scoreBursts[idx];
        const pulseClass = burst ? (burst.delta > 0 ? 'pulse-emerald' : 'pulse-rose') : '';

        return (
          <button
            key={idx}
            type="button"
            onClick={() => onAdjustPlayer?.(idx)}
            className={`relative lounge-card rounded-2xl p-3.5 text-right transition-all cursor-pointer hover:border-[var(--border-strong)] active:scale-[0.97] ${pulseClass} ${
              isOwner ? 'ring-1 ring-[var(--accent-gold)]' : ''
            }`}
          >
            {burst && (
              <span
                key={`sb-${burst.seq}`}
                dir="ltr"
                className={`pointer-events-none absolute top-2 left-2.5 z-20 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold num shadow-md animate-float-delta ${
                  burst.delta > 0
                    ? 'bg-emerald-500 text-emerald-950'
                    : 'bg-rose-500 text-white'
                }`}
              >
                {burst.delta > 0 ? `+${burst.delta}` : burst.delta}
              </span>
            )}
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="text-xs font-semibold truncate">{name}</span>
              {!allZero && rank === 1 && <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
              {!allZero && rank === 2 && <Medal className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
              {!allZero && rank === 3 && <Award className="w-3.5 h-3.5 text-amber-700 shrink-0" />}
            </div>

            <div
              className={`text-2xl font-bold leading-none mt-1 ${
                score > 0
                  ? 'text-[var(--accent-emerald)]'
                  : score < 0
                    ? 'text-[var(--accent-rose)]'
                    : 'text-[var(--ink-primary)]'
              }`}
            >
              <RollingNumber value={score} />
            </div>

            {/* Minimal visual bar comparison */}
            <div className="mt-2.5 h-1 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  score >= 0 ? 'bg-[var(--accent-emerald)]' : 'bg-[var(--accent-rose)]'
                }`}
                style={{ width: `${barPct}%` }}
              />
            </div>

            <div className="mt-1.5 flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
              <span>{isOwner ? 'صاحب المملكة' : 'اضغط للتعديل'}</span>
              {!allZero && <span className="num">#{rank}</span>}
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function CountStepper({
  label,
  sublabel,
  value,
  max = 13,
  onChange,
  onStep,
  onFillRest,
  sharedSum,
  sharedTotal,
  sfxEnabled = true,
}: {
  label: string;
  sublabel?: string;
  value: number;
  max?: number;
  onChange?: (next: number) => void;
  onStep?: (delta: 1 | -1) => void;
  onFillRest?: () => void;
  sharedSum?: number;
  sharedTotal?: number;
  sfxEnabled?: boolean;
}) {
  const atMin = value <= 0;
  const atMax = value >= max;
  const remaining =
    sharedTotal !== undefined && sharedSum !== undefined
      ? Math.max(0, sharedTotal - sharedSum)
      : Math.max(0, max - value);

  const handleDelta = (delta: 1 | -1) => {
    if (sharedTotal !== undefined && sharedSum !== undefined) {
      playStepperTick(Math.max(0, Math.min(sharedTotal, sharedSum + delta)), sharedTotal, sfxEnabled);
    }
    if (onStep) {
      onStep(delta);
    } else {
      onChange?.(delta > 0 ? Math.min(max, value + 1) : Math.max(0, value - 1));
    }
  };

  const handleFillRest = () => {
    if (!onFillRest || remaining <= 0) return;
    if (sharedTotal !== undefined) {
      playStepperTick(sharedTotal, sharedTotal, sfxEnabled);
    }
    onFillRest();
  };

  return (
    <div className="lounge-subtle rounded-xl p-2.5 flex items-center justify-between gap-2 select-none">
      <div className="min-w-0">
        <div className="text-xs font-semibold truncate">{label}</div>
        {sublabel && <div className="text-[10px] text-[var(--ink-muted)] num">{sublabel}</div>}
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {onFillRest && remaining > 0 && (
          <button
            type="button"
            onClick={handleFillRest}
            className="h-9 px-2 rounded-lg bg-[var(--accent-gold-soft)] border border-[var(--accent-gold)]/35 text-[var(--accent-gold)] text-[11px] font-bold whitespace-nowrap flex items-center gap-1 hover:bg-[var(--accent-gold)]/20 active:scale-95 transition touch-manipulation cursor-pointer"
            aria-label={`إكمال الباقي لـ ${label} (+${remaining})`}
            title={`إعطاء الباقي (${remaining}) لـ ${label}`}
          >
            <span>الباقي</span>
            <span dir="ltr" className="num text-[10px] opacity-90">+{remaining}</span>
          </button>
        )}
        <button
          type="button"
          disabled={atMin}
          onClick={() => handleDelta(-1)}
          className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-bold text-base flex items-center justify-center hover:border-[var(--border-strong)] active:scale-90 transition touch-manipulation disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          aria-label={`إنقاص ${label}`}
        >
          −
        </button>
        <span className="num tabular-nums w-8 text-center font-bold text-base">{value}</span>
        <button
          type="button"
          disabled={atMax}
          onClick={() => handleDelta(1)}
          className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-bold text-base flex items-center justify-center hover:border-[var(--border-strong)] active:scale-90 transition touch-manipulation disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          aria-label={`زيادة ${label}`}
        >
          +
        </button>
      </div>
    </div>
  );
}

export function DealerBadge({
  dealerName,
  roundNumber,
}: {
  dealerName: string;
  roundNumber: number;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-[var(--accent-amethyst-soft)] text-[var(--accent-amethyst)] text-[11px] font-bold whitespace-nowrap">
      <Shuffle className="w-3 h-3 shrink-0" />
      <span>الموزّع: {dealerName}</span>
      <span className="opacity-70 num">#{roundNumber}</span>
    </span>
  );
}

export function PlayerChipPicker({
  names,
  selectedIdx,
  onSelect,
  tone = 'rose',
  compact = false,
  badgeText,
  ariaLabel,
}: {
  names: string[];
  selectedIdx: number;
  onSelect: (idx: number) => void;
  tone?: 'rose' | 'emerald' | 'gold';
  compact?: boolean;
  badgeText?: string;
  ariaLabel?: string;
}) {
  const toneActive =
    tone === 'emerald'
      ? 'bg-gradient-to-br from-[#0e4e38] to-[#08261c] border-[#38d39f]/85 text-[#bffae4] shadow-[0_6px_18px_-6px_rgba(30,190,130,0.55)]'
      : tone === 'gold'
        ? 'bg-gradient-to-br from-[#4d350a] to-[#211604] border-[#f2c863]/85 text-[#fde8aa] shadow-[0_6px_18px_-6px_rgba(232,184,75,0.5)]'
        : 'bg-gradient-to-br from-[#5c1429] to-[#260711] border-[#fb7185]/80 text-[#ffe4e8] shadow-[0_6px_18px_-6px_rgba(225,55,95,0.55)]';

  const toneDot =
    tone === 'emerald'
      ? 'bg-[#38d39f]'
      : tone === 'gold'
        ? 'bg-[#f2c863]'
        : 'bg-[#fb7185]';

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={`grid ${compact ? 'grid-cols-2 sm:grid-cols-4 gap-1.5' : 'grid-cols-2 sm:grid-cols-4 gap-2'}`}
    >
      {names.map((name, idx) => {
        const active = selectedIdx === idx;
        return (
          <button
            key={`${idx}-${active ? 'on' : 'off'}`}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              if (!active && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                navigator.vibrate(6);
              }
              onSelect(idx);
            }}
            className={`relative rounded-xl border font-bold flex items-center justify-center gap-1.5 transition-all duration-200 active:scale-[0.93] cursor-pointer overflow-hidden ${
              compact ? 'h-9 px-2 text-xs' : 'h-11 px-3 text-sm'
            } ${
              active
                ? `${toneActive} animate-chip-pop`
                : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {active && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${toneDot}`} />}
            <span className="truncate">{name}</span>
            {active && badgeText && (
              <span dir="ltr" className="text-[10px] opacity-90 shrink-0 num">{badgeText}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function RoundHistoryList({
  history,
  labels,
  teams,
  defaultGroupByTeam = false,
  onEdit,
  onDelete,
}: {
  history: HistoryEntry[];
  labels: string[];
  teams?: [string, string];
  defaultGroupByTeam?: boolean;
  onEdit: (id: string, newDeltas: number[], newNote?: string) => void;
  onDelete: (id: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmingEditId, setConfirmingEditId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [draftDeltas, setDraftDeltas] = useState<string[]>([]);
  const [draftNote, setDraftNote] = useState('');
  const canGroupTeams = Boolean(teams && labels.length === 4);
  const [groupByTeam, setGroupByTeam] = useState<boolean>(canGroupTeams && defaultGroupByTeam);

  useEffect(() => {
    setGroupByTeam(Boolean(teams && labels.length === 4 && defaultGroupByTeam));
  }, [defaultGroupByTeam, Boolean(teams), labels.length]);

  if (history.length === 0) return null;

  const showGrouped = Boolean(canGroupTeams && groupByTeam && teams);
  const groups = buildHistoryKingdomGroups(history, labels);

  const startEdit = (entry: HistoryEntry) => {
    setConfirmDeleteId(null);
    setConfirmingEditId(null);
    setEditingId(entry.id);
    setDraftDeltas(labels.map((_, i) => String(entry.deltas[i] ?? 0)));
    setDraftNote(entry.note || '');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setConfirmingEditId(null);
  };

  const commitEdit = (id: string) => {
    const parsed = draftDeltas.map((v) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.trunc(n) : 0;
    });
    onEdit(id, parsed, draftNote.trim() || undefined);
    setEditingId(null);
    setConfirmingEditId(null);
  };

  const totalByTeam: [number, number] = history.reduce<[number, number]>(
    (acc, h) => {
      const [t0, t1] = combinePartnerDeltas(h.deltas);
      return [acc[0] + t0, acc[1] + t1];
    },
    [0, 0]
  );
  const totalByCol = labels.map((_, i) =>
    history.reduce((sum, h) => sum + (Number(h.deltas[i]) || 0), 0)
  );
  const footerTotals = showGrouped ? totalByTeam : totalByCol;
  const gridColsClass =
    showGrouped || labels.length === 2
      ? 'grid-cols-[minmax(0,1.25fr)_repeat(2,minmax(0,1fr))]'
      : 'grid-cols-[minmax(0,1.35fr)_repeat(4,minmax(0,1fr))]';

  const formatRoundCount = (n: number) =>
    n === 1 ? 'جولة واحدة' : n === 2 ? 'جولتان' : `${n} جولات`;

  const formatSigned = (n: number) => (n > 0 ? `+${n}` : String(n));
  const valueTone = (n: number, neutralClass = 'text-[var(--ink-muted)]') =>
    n > 0 ? 'text-[var(--accent-emerald)]' : n < 0 ? 'text-[var(--accent-rose)]' : neutralClass;

  return (
    <div className="lounge-card rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display font-bold text-sm">سجل الجولات ({history.length})</h3>
          <span className="text-[11px] text-[var(--ink-muted)]">
            بنفس ترتيب الجدول أعلاه · مع تأكيد التعديل والحذف
          </span>
        </div>

        {canGroupTeams && (
          <div className="flex p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setGroupByTeam(true)}
              className={`h-7 px-2.5 rounded-md transition cursor-pointer ${
                groupByTeam
                  ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              الشريكين معاً
            </button>
            <button
              type="button"
              onClick={() => setGroupByTeam(false)}
              className={`h-7 px-2.5 rounded-md transition cursor-pointer ${
                !groupByTeam
                  ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              تفصيل
            </button>
          </div>
        )}
      </div>

      {/* Aligned column header matching the scoreboard with reserved action spacer on left */}
      <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[11px] font-bold text-[var(--ink-muted)]">
        <div className={`flex-1 min-w-0 grid ${gridColsClass} gap-1.5 items-center`}>
          <div className="text-right truncate">العقد</div>
          {showGrouped && teams ? (
            <>
              <div className="text-center min-w-0">
                <div className="truncate text-[var(--ink-primary)]">{teams[0]}</div>
                {!(teams[0].includes(labels[0]) && teams[0].includes(labels[1])) && (
                  <div className="text-[9px] font-normal opacity-75 truncate">
                    {labels[0]} + {labels[1]}
                  </div>
                )}
              </div>
              <div className="text-center min-w-0">
                <div className="truncate text-[var(--ink-primary)]">{teams[1]}</div>
                {!(teams[1].includes(labels[2]) && teams[1].includes(labels[3])) && (
                  <div className="text-[9px] font-normal opacity-75 truncate">
                    {labels[2]} + {labels[3]}
                  </div>
                )}
              </div>
            </>
          ) : (
            labels.map((name, i) => (
              <div key={i} className="text-center truncate text-[var(--ink-primary)]">
                {name}
              </div>
            ))
          )}
        </div>
        <div className="w-[54px] shrink-0 text-center text-[10px] opacity-70">إجراء</div>
      </div>

      {/* Chronological kingdom sections & rows */}
      <div className="space-y-2">
        {groups.map((group) => (
          <div key={group.key} className="space-y-1">
            {group.ownerName && (
              group.prevOwnerName ? (
                <div className="flex items-center gap-2 py-2 px-1">
                  <div className="h-px flex-1 bg-gradient-to-l from-[var(--accent-gold)]/55 to-transparent" />
                  <div className="shrink-0 inline-flex flex-wrap items-center justify-center gap-1.5 px-3 py-1 rounded-xl bg-[var(--accent-gold-soft)] border border-[var(--accent-gold)]/35 text-[10px] sm:text-[11px] font-bold">
                    <span className="text-[var(--ink-muted)]">انتهت مملكة {group.prevOwnerName}</span>
                    <span className="text-[var(--accent-gold)]">•</span>
                    <Crown className="w-3 h-3 text-[var(--accent-gold)] shrink-0" />
                    <span className="text-[var(--accent-gold)]">بدأت مملكة {group.ownerName}</span>
                  </div>
                  <div className="h-px flex-1 bg-gradient-to-r from-[var(--accent-gold)]/55 to-transparent" />
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--accent-gold-soft)]/70 border border-[var(--accent-gold)]/25 text-[11px] font-bold text-[var(--accent-gold)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 shrink-0" />
                    <span>مملكة {group.ownerName}</span>
                  </span>
                  <span className="num text-[10px] opacity-85">
                    {formatRoundCount(group.roundCount)}
                  </span>
                </div>
              )
            )}

            <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)]/70 overflow-hidden bg-[var(--bg-surface)]/45">
              {group.entries.map((h) => {
                const isEditing = editingId === h.id;
                const isConfirmingEdit = isEditing && confirmingEditId === h.id;
                const isConfirmingDelete = confirmDeleteId === h.id;
                const rowVals = showGrouped ? combinePartnerDeltas(h.deltas) : labels.map((_, i) => h.deltas[i] ?? 0);

                return (
                  <div key={h.id} className="px-2.5 py-2 space-y-2 text-xs">
                    {/* Aligned scores row with vertically stacked Edit/Delete column */}
                    <div className="flex items-center gap-2.5">
                      <div className={`flex-1 min-w-0 grid ${gridColsClass} gap-1.5 items-center`}>
                        <div className="min-w-0 text-right">
                          <div className="font-semibold text-[11px] sm:text-xs text-[var(--ink-primary)] leading-tight">
                            {h.label}
                          </div>
                          {h.note ? (
                            <div className="text-[9px] text-[var(--accent-gold)] mt-0.5 leading-tight truncate">
                              {h.note}
                            </div>
                          ) : h.isAdjust ? (
                            <div className="text-[9px] text-[var(--ink-muted)]/75 mt-0.5 leading-tight">
                              تعديل يدوي
                            </div>
                          ) : h.isBreak ? (
                            <div className="text-[9px] text-[var(--ink-muted)]/75 mt-0.5 leading-tight">
                              كسر التركس
                            </div>
                          ) : null}
                        </div>
                        {rowVals.map((d, i) => (
                          <div
                            key={i}
                            dir="ltr"
                            className={`text-center num tabular-nums font-bold text-[11px] sm:text-[13px] ${valueTone(d)}`}
                          >
                            {formatSigned(d)}
                          </div>
                        ))}
                      </div>

                      {/* Stacked Edit above Delete */}
                      <div className="flex flex-col gap-1 shrink-0 w-[54px]">
                        <button
                          type="button"
                          onClick={() => startEdit(h)}
                          className="h-6 px-1.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--accent-gold)] border border-[var(--border-hairline)] text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition active:scale-95"
                          aria-label={`تعديل جولة ${h.label}`}
                        >
                          <Pencil className="w-2.5 h-2.5 shrink-0" />
                          <span>تعديل</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setConfirmingEditId(null);
                            setConfirmDeleteId(h.id);
                          }}
                          className="h-6 px-1.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--accent-rose)] border border-[var(--border-hairline)] text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition active:scale-95"
                          aria-label={`حذف جولة ${h.label}`}
                        >
                          <Trash2 className="w-2.5 h-2.5 shrink-0" />
                          <span>حذف</span>
                        </button>
                      </div>
                    </div>

                    {/* Confirmation bars / Edit form */}
                    {isConfirmingDelete && (
                      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--accent-rose-soft)] border border-[var(--accent-rose)]/35 animate-reveal-panel">
                        <span className="text-[11px] font-bold text-[var(--accent-rose)]">
                          متأكد من حذف «{h.label}»؟
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onDelete(h.id);
                              setConfirmDeleteId(null);
                            }}
                            className="h-7 px-2.5 rounded-lg bg-[var(--accent-rose)] text-white text-[11px] font-bold cursor-pointer active:scale-95 transition"
                          >
                            تأكيد الحذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] text-[11px] font-bold cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    )}

                    {isEditing && (
                      <div className="space-y-2 pt-1.5 border-t border-[var(--border-hairline)]/70 animate-reveal-panel">
                        <div className={`grid gap-2 ${labels.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
                          {labels.map((name, i) => (
                            <label key={i} className="space-y-0.5">
                              <span className="text-[10px] text-[var(--ink-muted)] block truncate">{name}</span>
                              <input
                                type="number"
                                dir="ltr"
                                value={draftDeltas[i] ?? '0'}
                                onChange={(e) => {
                                  const next = [...draftDeltas];
                                  next[i] = e.target.value;
                                  setDraftDeltas(next);
                                  setConfirmingEditId(null);
                                }}
                                className="w-full h-8 px-2 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-center num font-bold text-xs"
                              />
                            </label>
                          ))}
                        </div>
                        <input
                          value={draftNote}
                          onChange={(e) => {
                            setDraftNote(e.target.value);
                            setConfirmingEditId(null);
                          }}
                          placeholder="ملاحظة (اختياري)"
                          className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[11px]"
                        />

                        {isConfirmingEdit ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--accent-emerald-soft)] border border-[var(--accent-emerald)]/35 animate-reveal-panel">
                            <span className="text-[11px] font-bold text-[var(--accent-emerald)]">
                              تأكيد حفظ تعديل «{h.label}»؟
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => commitEdit(h.id)}
                                className="h-7 px-2.5 rounded-lg bg-[var(--accent-emerald)] text-[var(--bg-canvas)] text-[11px] font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition"
                              >
                                <Check className="w-3 h-3" />
                                <span>نعم، حفظ</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmingEditId(null)}
                                className="h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] text-[11px] font-bold cursor-pointer"
                              >
                                رجوع
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={cancelEdit}
                              className="h-7 px-3 rounded-lg bg-[var(--bg-subtle)] text-[var(--ink-secondary)] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                              <span>إلغاء</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingEditId(h.id)}
                              className="h-7 px-3 rounded-lg bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] text-[11px] font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition"
                            >
                              <Check className="w-3 h-3" />
                              <span>حفظ التعديل</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Totals footer matching header & rows with reserved action spacer */}
      <div className="flex items-center gap-2.5 px-2.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-strong)]/60 font-bold text-xs">
        <div className={`flex-1 min-w-0 grid ${gridColsClass} gap-1.5 items-center`}>
          <div className="text-right text-[var(--accent-gold)] text-[11px] sm:text-xs leading-tight">
            <span className="sm:hidden">المجموع</span>
            <span className="hidden sm:inline">المجموع الكلي</span>
          </div>
          {footerTotals.map((tot, i) => (
            <div
              key={i}
              dir="ltr"
              className={`text-center num tabular-nums text-[11px] sm:text-sm ${valueTone(tot, 'text-[var(--ink-primary)]')}`}
            >
              {formatSigned(tot)}
            </div>
          ))}
        </div>
        <div className="w-[54px] shrink-0" aria-hidden="true" />
      </div>
    </div>
  );
}
