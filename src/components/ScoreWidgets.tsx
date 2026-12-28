import React, { useEffect, useState } from 'react';
import { Award, Check, Medal, Pencil, Shuffle, Trash2, Trophy, X } from 'lucide-react';
import type { GameMode, HistoryEntry } from '../types/shilla';
import { computeStandings, getTeamDisplayScores } from '../utils/gameRules';
import { combinePartnerDeltas } from '../utils/statsAndRounds';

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

  return (
    <div className="space-y-3">
      {mode === 'teams' && (
        <div className="grid grid-cols-2 gap-3">
          {[0, 1].map((tIdx) => {
            const lead = teamTotals[tIdx] > teamTotals[1 - tIdx];
            return (
              <div
                key={tIdx}
                className={`lounge-card rounded-2xl p-3.5 flex items-center justify-between gap-2 ${
                  lead && !allZero ? 'border-[var(--border-strong)]' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{teams[tIdx]}</div>
                  <div className="text-[11px] text-[var(--ink-muted)] truncate">
                    {players[tIdx * 2]} · {players[tIdx * 2 + 1]}
                  </div>
                </div>
                <div
                  className={`num text-2xl font-bold ${
                    teamTotals[tIdx] > 0
                      ? 'text-[var(--accent-emerald)]'
                      : teamTotals[tIdx] < 0
                        ? 'text-[var(--accent-rose)]'
                        : 'text-[var(--ink-primary)]'
                  }`}
                >
                  {teamTotals[tIdx] > 0 ? `+${teamTotals[tIdx]}` : teamTotals[tIdx]}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {players.map((name, idx) => {
          const score = scores[idx];
          const rank = rankMap.get(idx) ?? 4;
          const isOwner = highlightOwner === idx;
          const barPct = Math.min(100, Math.round((Math.abs(score) / maxAbs) * 100));

          return (
            <button
              key={idx}
              type="button"
              onClick={() => onAdjustPlayer?.(idx)}
              className={`lounge-card rounded-2xl p-3.5 text-right transition-all cursor-pointer hover:border-[var(--border-strong)] ${
                isOwner ? 'ring-1 ring-[var(--accent-gold)]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="text-xs font-semibold truncate">{name}</span>
                {!allZero && rank === 1 && <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                {!allZero && rank === 2 && <Medal className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                {!allZero && rank === 3 && <Award className="w-3.5 h-3.5 text-amber-700 shrink-0" />}
              </div>

              <div
                className={`num text-2xl font-bold leading-none mt-1 ${
                  score > 0
                    ? 'text-[var(--accent-emerald)]'
                    : score < 0
                      ? 'text-[var(--accent-rose)]'
                      : 'text-[var(--ink-primary)]'
                }`}
              >
                {score > 0 ? `+${score}` : score}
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
                <span>{isOwner ? 'صاحب المملكة' : mode === 'teams' ? `فريق ${idx < 2 ? 'أ' : 'ب'}` : 'اضغط للتعديل'}</span>
                {!allZero && <span className="num">#{rank}</span>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CountStepper({
  label,
  sublabel,
  value,
  max = 13,
  onChange,
}: {
  label: string;
  sublabel?: string;
  value: number;
  max?: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="lounge-subtle rounded-xl p-2.5 flex items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="text-xs font-semibold truncate">{label}</div>
        {sublabel && <div className="text-[10px] text-[var(--ink-muted)] num">{sublabel}</div>}
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, value - 1))}
          className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-bold text-base flex items-center justify-center hover:border-[var(--border-strong)] active:scale-95 cursor-pointer"
          aria-label={`إنقاص ${label}`}
        >
          −
        </button>
        <span className="num w-7 text-center font-bold text-base">{value}</span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-bold text-base flex items-center justify-center hover:border-[var(--border-strong)] active:scale-95 cursor-pointer"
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
  const [draftDeltas, setDraftDeltas] = useState<string[]>([]);
  const [draftNote, setDraftNote] = useState('');
  const canGroupTeams = Boolean(teams && labels.length === 4);
  const [groupByTeam, setGroupByTeam] = useState<boolean>(canGroupTeams && defaultGroupByTeam);

  useEffect(() => {
    setGroupByTeam(Boolean(teams && labels.length === 4 && defaultGroupByTeam));
  }, [defaultGroupByTeam, Boolean(teams), labels.length]);

  if (history.length === 0) return null;

  const showGrouped = canGroupTeams && groupByTeam && teams;

  const startEdit = (entry: HistoryEntry) => {
    setEditingId(entry.id);
    setDraftDeltas(labels.map((_, i) => String(entry.deltas[i] ?? 0)));
    setDraftNote(entry.note || '');
  };

  const commitEdit = (id: string) => {
    const parsed = draftDeltas.map((v) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.trunc(n) : 0;
    });
    onEdit(id, parsed, draftNote.trim() || undefined);
    setEditingId(null);
  };

  const totalByTeam: [number, number] = history.reduce<[number, number]>(
    (acc, h) => {
      const [t0, t1] = combinePartnerDeltas(h.deltas);
      return [acc[0] + t0, acc[1] + t1];
    },
    [0, 0]
  );

  return (
    <div className="lounge-card rounded-2xl p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display font-bold text-sm">سجل الجولات ({history.length})</h3>
          <span className="text-[11px] text-[var(--ink-muted)]">تعديل أو حذف مع إعادة حساب تلقائي</span>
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

      {/* Column hint header for grouped team view */}
      {showGrouped && (
        <div className="grid grid-cols-2 gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--bg-subtle)] text-[11px] font-bold text-[var(--ink-secondary)]">
          <div className="flex items-center justify-between gap-1 min-w-0">
            <span className="truncate">{teams[0]}</span>
            <span className={`num shrink-0 ${totalByTeam[0] > 0 ? 'text-[var(--accent-emerald)]' : totalByTeam[0] < 0 ? 'text-[var(--accent-rose)]' : ''}`}>
              {totalByTeam[0] > 0 ? `+${totalByTeam[0]}` : totalByTeam[0]}
            </span>
          </div>
          <div className="flex items-center justify-between gap-1 min-w-0 border-r border-[var(--border-hairline)] pr-2">
            <span className="truncate">{teams[1]}</span>
            <span className={`num shrink-0 ${totalByTeam[1] > 0 ? 'text-[var(--accent-emerald)]' : totalByTeam[1] < 0 ? 'text-[var(--accent-rose)]' : ''}`}>
              {totalByTeam[1] > 0 ? `+${totalByTeam[1]}` : totalByTeam[1]}
            </span>
          </div>
        </div>
      )}

      <div className="divide-y divide-[var(--border-hairline)]">
        {history.slice().reverse().map((h) => {
          const isEditing = editingId === h.id;
          const [t0, t1] = combinePartnerDeltas(h.deltas);
          return (
            <div key={h.id} className="py-2.5 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-semibold text-[var(--ink-primary)]">{h.label}</span>
                  {h.note && !isEditing && (
                    <span className="mr-2 text-[10px] text-[var(--accent-gold)]">({h.note})</span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!isEditing && showGrouped ? (
                    <div className="flex items-center gap-2.5 num font-bold">
                      <span
                        className={`px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] ${
                          t0 > 0
                            ? 'text-[var(--accent-emerald)]'
                            : t0 < 0
                              ? 'text-[var(--accent-rose)]'
                              : 'text-[var(--ink-muted)]'
                        }`}
                        title={`${teams[0]} (${labels[0]} ${h.deltas[0] ?? 0} + ${labels[1]} ${h.deltas[1] ?? 0})`}
                      >
                        {t0 > 0 ? `+${t0}` : t0}
                      </span>
                      <span className="text-[var(--ink-muted)] text-[10px]">ضد</span>
                      <span
                        className={`px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] ${
                          t1 > 0
                            ? 'text-[var(--accent-emerald)]'
                            : t1 < 0
                              ? 'text-[var(--accent-rose)]'
                              : 'text-[var(--ink-muted)]'
                        }`}
                        title={`${teams[1]} (${labels[2]} ${h.deltas[2] ?? 0} + ${labels[3]} ${h.deltas[3] ?? 0})`}
                      >
                        {t1 > 0 ? `+${t1}` : t1}
                      </span>
                    </div>
                  ) : (
                    !isEditing && (
                      <div className="flex items-center gap-1.5 num font-bold">
                        {labels.map((_, i) => {
                          const d = h.deltas[i] ?? 0;
                          return (
                            <span
                              key={i}
                              className={
                                d > 0
                                  ? 'text-[var(--accent-emerald)]'
                                  : d < 0
                                    ? 'text-[var(--accent-rose)]'
                                    : 'text-[var(--ink-muted)]'
                              }
                              title={labels[i]}
                            >
                              {d > 0 ? `+${d}` : d}
                            </span>
                          );
                        })}
                      </div>
                    )
                  )}

                  {!isEditing ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(h)}
                        className="w-7 h-7 rounded-lg bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--accent-gold)] flex items-center justify-center cursor-pointer"
                        aria-label={`تعديل جولة ${h.label}`}
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(h.id)}
                        className="w-7 h-7 rounded-lg bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--accent-rose)] flex items-center justify-center cursor-pointer"
                        aria-label={`حذف جولة ${h.label}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => commitEdit(h.id)}
                        className="w-7 h-7 rounded-lg bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] flex items-center justify-center cursor-pointer"
                        aria-label="حفظ التعديل"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="w-7 h-7 rounded-lg bg-[var(--bg-subtle)] text-[var(--ink-muted)] flex items-center justify-center cursor-pointer"
                        aria-label="إلغاء"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {isEditing && (
                <div className="space-y-2 pt-1">
                  <div className={`grid gap-2 ${labels.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
                    {labels.map((name, i) => (
                      <label key={i} className="space-y-0.5">
                        <span className="text-[10px] text-[var(--ink-muted)] block truncate">{name}</span>
                        <input
                          type="number"
                          value={draftDeltas[i] ?? '0'}
                          onChange={(e) => {
                            const next = [...draftDeltas];
                            next[i] = e.target.value;
                            setDraftDeltas(next);
                          }}
                          className="w-full h-8 px-2 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-center num font-bold text-xs"
                        />
                      </label>
                    ))}
                  </div>
                  <input
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                    placeholder="ملاحظة (اختياري)"
                    className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[11px]"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
