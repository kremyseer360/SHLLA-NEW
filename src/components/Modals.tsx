import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, BookmarkPlus, Crown, Delete, Download, GripVertical, Share2, Trash2, X } from 'lucide-react';
import type { HistoryEntry, SavedSquadProfile } from '../types/shilla';
import { safeEvaluateExpression } from '../utils/gameRules';
import { buildHistoryKingdomGroups, combinePartnerDeltas } from '../utils/statsAndRounds';
import { syncAutoTeamNames } from '../utils/nameSync';

function ModalFrame({
  title,
  onClose,
  children,
  maxWidth = 'max-w-md',
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm">
      <div className={`w-full ${maxWidth} rounded-t-3xl sm:rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-2xl p-5 space-y-4 max-h-[88vh] flex flex-col`}>
        <div className="flex items-center justify-between shrink-0">
          <h2 className="font-display font-bold text-base">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[var(--bg-subtle)] flex items-center justify-center cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function NamesModal({
  open,
  players,
  teams,
  savedProfiles = [],
  onSave,
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
  onClose,
}: {
  open: boolean;
  players: [string, string, string, string];
  teams: [string, string];
  savedProfiles?: SavedSquadProfile[];
  onSave: (p: [string, string, string, string], t: [string, string]) => void;
  onSavePreset?: (name: string, p: [string, string, string, string], t: [string, string]) => void;
  onLoadPreset?: (profile: SavedSquadProfile) => void;
  onDeletePreset?: (id: string) => void;
  onClose: () => void;
}) {
  const [p, setP] = useState<[string, string, string, string]>(players);
  const [t, setT] = useState<[string, string]>(teams);
  const [presetName, setPresetName] = useState('');
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setP(players);
      setT(teams);
      setPresetName('');
    }
    wasOpenRef.current = open;
  }, [open, players, teams]);

  if (!open) return null;
  return (
    <ModalFrame title="تعديل أسماء اللاعبين والفرق" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const cleanPlayers = p.map((x, i) => x.trim() || `لاعب ${i + 1}`) as [string, string, string, string];
          const cleanTeams = syncAutoTeamNames(
            cleanPlayers,
            t.map((x, i) => x.trim() || `فريق ${i + 1}`) as [string, string],
            players,
          );
          onSave(cleanPlayers, cleanTeams);
          onClose();
        }}
        className="space-y-4"
      >
        <div className="grid grid-cols-2 gap-2.5">
          {p.map((name, idx) => (
            <div key={idx} className="space-y-1">
              <label className="text-[11px] text-[var(--ink-muted)] block">
                لاعب {idx + 1} (فريق {idx < 2 ? 'أ' : 'ب'})
              </label>
              <input
                value={name}
                onChange={(e) => {
                  const prevPlayers = [...p] as [string, string, string, string];
                  const next = [...p] as [string, string, string, string];
                  next[idx] = e.target.value;
                  setP(next);
                  setT((curTeams) => syncAutoTeamNames(next, curTeams, prevPlayers));
                }}
                className="w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm"
              />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[var(--border-hairline)]">
          {t.map((name, idx) => (
            <div key={idx} className="space-y-1">
              <label className="text-[11px] text-[var(--ink-muted)] block">اسم الفريق {idx + 1}</label>
              <input
                value={name}
                onChange={(e) => {
                  const next = [...t] as [string, string];
                  next[idx] = e.target.value;
                  setT(next);
                }}
                className="w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm"
              />
            </div>
          ))}
        </div>
        <button
          type="submit"
          className="w-full h-11 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm cursor-pointer"
        >
          حفظ الأسماء
        </button>

        {onSavePreset && (
          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2.5">
            <div className="text-xs font-bold text-[var(--ink-secondary)]">قوائم شلّات محفوظة</div>
            <div className="flex gap-2">
              <input
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="مثال: شلة البيت / شلة القهوة"
                className="flex-1 h-9 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  const cleanName = presetName.trim();
                  if (!cleanName) return;
                  const cleanPlayers = p.map((x, i) => x.trim() || `لاعب ${i + 1}`) as [string, string, string, string];
                  const cleanTeams = syncAutoTeamNames(
                    cleanPlayers,
                    t.map((x, i) => x.trim() || `فريق ${i + 1}`) as [string, string],
                    players,
                  );
                  onSavePreset(cleanName, cleanPlayers, cleanTeams);
                  setPresetName('');
                }}
                className="h-9 px-3 rounded-xl bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>حفظ كقائمة</span>
              </button>
            </div>

            {savedProfiles.length > 0 && (
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {savedProfiles.map((prof) => (
                  <div key={prof.id} className="lounge-subtle rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setP(prof.players);
                        setT(prof.teams);
                        onLoadPreset?.(prof);
                      }}
                      className="text-right min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="font-bold text-[var(--ink-primary)] truncate">{prof.name}</div>
                      <div className="text-[10px] text-[var(--ink-muted)] truncate">
                        {prof.players.join(' · ')}
                      </div>
                    </button>
                    {onDeletePreset && (
                      <button
                        type="button"
                        onClick={() => onDeletePreset(prof.id)}
                        className="w-7 h-7 rounded-lg bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--accent-rose)] flex items-center justify-center shrink-0 cursor-pointer"
                        aria-label={`حذف قائمة ${prof.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </form>
    </ModalFrame>
  );
}

const ORDER_ROW_HEIGHT = 60;
const ORDER_ROW_GAP = 10;
const ORDER_ROW_STEP = ORDER_ROW_HEIGHT + ORDER_ROW_GAP;

function reorderArray<T>(items: T[], fromIdx: number, toIdx: number): T[] {
  if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= items.length || toIdx >= items.length) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export function KingdomOrderModal({
  open,
  players,
  order,
  onSave,
  onClose,
}: {
  open: boolean;
  players: [string, string, string, string];
  order: number[];
  onSave: (next: number[]) => void;
  onClose: () => void;
}) {
  const [list, setList] = useState(order);
  const [dragState, setDragState] = useState<{
    pointerId: number;
    playerId: number;
    startIdx: number;
    targetIdx: number;
    startClientY: number;
    deltaY: number;
  } | null>(null);
  const dragRef = useRef(dragState);
  dragRef.current = dragState;

  useEffect(() => {
    if (open) {
      setList(order);
      setDragState(null);
    }
  }, [open, order]);

  if (!open) return null;

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    setList((prev) => reorderArray(prev, idx, target));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>, playerId: number, idx: number) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    // Ignore drags that begin on the up/down fallback buttons
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragState({
      pointerId: e.pointerId,
      playerId,
      startIdx: idx,
      targetIdx: idx,
      startClientY: e.clientY,
      deltaY: 0,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const current = dragRef.current;
    if (!current || current.pointerId !== e.pointerId) return;
    const rawY = current.startIdx * ORDER_ROW_STEP + (e.clientY - current.startClientY);
    const maxY = (list.length - 1) * ORDER_ROW_STEP;
    const clampedDelta = Math.max(-current.startIdx * ORDER_ROW_STEP - 14, Math.min(maxY - current.startIdx * ORDER_ROW_STEP + 14, e.clientY - current.startClientY));
    const clampedCenter = Math.max(0, Math.min(maxY, rawY));
    const nextTarget = Math.max(0, Math.min(list.length - 1, Math.round(clampedCenter / ORDER_ROW_STEP)));

    if (nextTarget !== current.targetIdx && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(8);
    }

    setDragState({
      ...current,
      deltaY: clampedDelta,
      targetIdx: nextTarget,
    });
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const current = dragRef.current;
    if (!current || current.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released by browser
      }
    }
    if (current.startIdx !== current.targetIdx) {
      setList((prev) => reorderArray(prev, current.startIdx, current.targetIdx));
    }
    setDragState(null);
  };

  const getVisualSlot = (currentIdx: number): number => {
    if (!dragState) return currentIdx;
    const { startIdx, targetIdx } = dragState;
    if (currentIdx === startIdx) return targetIdx;
    if (startIdx < targetIdx && currentIdx > startIdx && currentIdx <= targetIdx) {
      return currentIdx - 1;
    }
    if (startIdx > targetIdx && currentIdx >= targetIdx && currentIdx < startIdx) {
      return currentIdx + 1;
    }
    return currentIdx;
  };

  const containerHeight = list.length * ORDER_ROW_HEIGHT + Math.max(0, list.length - 1) * ORDER_ROW_GAP;

  return (
    <ModalFrame title="ترتيب الممالك (7♥️)" onClose={onClose}>
      <div className="space-y-3">
        <p className="text-xs text-[var(--ink-muted)] leading-relaxed flex items-center gap-1.5">
          <GripVertical className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0" />
          <span>اسحب أي اسم بإصبعك وحطّه بمكانه — اللي بالمركز #1 يأخذ <strong className="text-rose-400">7♥️</strong></span>
        </p>

        {/* Relative track with smooth absolute spring-positioned player cards */}
        <div className="px-2.5 py-3 overflow-visible">
          <div className="relative w-full" style={{ height: `${containerHeight}px` }}>
            {/* Fixed slot indices & magnetic drop highlight */}
            {list.map((_, slotIdx) => {
              const isDropTarget = dragState !== null && dragState.targetIdx === slotIdx;
              return (
                <div
                  key={`slot-${slotIdx}`}
                  aria-hidden="true"
                  className={`absolute left-0 right-0 rounded-2xl pointer-events-none transition-all duration-200 ${
                    isDropTarget
                      ? 'border-2 border-dashed border-[#e8b84b]/70 bg-[#e8b84b]/[0.08]'
                      : 'border border-transparent bg-transparent'
                  }`}
                  style={{
                    height: `${ORDER_ROW_HEIGHT}px`,
                    transform: `translate3d(0, ${slotIdx * ORDER_ROW_STEP}px, 0)`,
                  }}
                />
              );
            })}

            {/* Draggable flying player cards */}
            {list.map((pIdx, pos) => {
              const isDragging = dragState?.playerId === pIdx;
              const visualSlot = getVisualSlot(pos);
              const translateY = isDragging
                ? dragState.startIdx * ORDER_ROW_STEP + dragState.deltaY
                : visualSlot * ORDER_ROW_STEP;
              const isFirst = visualSlot === 0;

              return (
                <div
                  key={pIdx}
                  onPointerDown={(e) => handlePointerDown(e, pIdx, pos)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishDrag}
                  onPointerCancel={finishDrag}
                  className={`absolute left-0 right-0 rounded-2xl px-3 flex items-center justify-between touch-none select-none ${
                    isDragging
                      ? 'cursor-grabbing bg-gradient-to-l from-[#4a1023] via-[#1c1a14] to-[#0f3e2e] border border-[#f2c863]/85 ring-2 ring-[#e8b84b]/35 shadow-[0_22px_40px_-10px_rgba(0,0,0,0.8),0_0_24px_-4px_rgba(232,184,75,0.45)]'
                      : isFirst
                        ? 'cursor-grab bg-gradient-to-l from-[#4a1023]/75 to-[#162620]/90 border border-rose-400/45 shadow-md hover:border-[#e8b84b]/55'
                        : 'cursor-grab lounge-subtle border border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                  }`}
                  style={{
                    height: `${ORDER_ROW_HEIGHT}px`,
                    zIndex: isDragging ? 30 : 10,
                    transform: isDragging
                      ? `translate3d(0, ${translateY}px, 0) scale(1.045) rotate(-1.2deg)`
                      : `translate3d(0, ${translateY}px, 0) scale(1) rotate(0deg)`,
                    transition: isDragging
                      ? 'box-shadow 180ms ease, border-color 180ms ease, background-color 180ms ease'
                      : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 220ms ease, border-color 200ms ease',
                    willChange: 'transform',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isDragging
                          ? 'bg-[#e8b84b]/25 text-[#f7d674]'
                          : 'bg-[var(--bg-surface)]/80 text-[var(--ink-muted)]'
                      }`}
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`num text-xs font-extrabold px-1.5 py-0.5 rounded-md ${
                            isFirst
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-[var(--bg-surface)]/70 text-[var(--accent-gold)]'
                          }`}
                        >
                          #{visualSlot + 1}
                        </span>
                        <span className="text-sm font-bold text-[var(--ink-primary)] truncate">
                          {players[pIdx]}
                        </span>
                      </div>
                      {isFirst && (
                        <div className="text-[10px] font-semibold text-rose-300/95 mt-0.5">
                          صاحب 7♥️ · يبدأ الممالك
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        move(pos, -1);
                      }}
                      disabled={pos === 0 || isDragging}
                      className="w-8 h-8 rounded-lg bg-[var(--bg-surface)]/90 flex items-center justify-center disabled:opacity-25 cursor-pointer transition hover:bg-[var(--accent-gold-soft)]"
                      aria-label="لأعلى"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        move(pos, 1);
                      }}
                      disabled={pos === list.length - 1 || isDragging}
                      className="w-8 h-8 rounded-lg bg-[var(--bg-surface)]/90 flex items-center justify-center disabled:opacity-25 cursor-pointer transition hover:bg-[var(--accent-gold-soft)]"
                      aria-label="لأسفل"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onSave(list);
            onClose();
          }}
          className="w-full h-11 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm cursor-pointer shadow-md hover:brightness-105 active:scale-[0.99] transition"
        >
          اعتماد الترتيب
        </button>
      </div>
    </ModalFrame>
  );
}

export function AdjustScoreModal({
  open,
  playerName,
  currentScore,
  onApply,
  onClose,
}: {
  open: boolean;
  playerName: string;
  currentScore: number;
  onApply: (delta: number, reason: string) => void;
  onClose: () => void;
}) {
  const [delta, setDelta] = useState('0');
  const [reason, setReason] = useState('تعديل يدوي');

  useEffect(() => {
    if (open) {
      setDelta('0');
      setReason('تعديل يدوي');
    }
  }, [open]);

  if (!open) return null;
  const numeric = Number(delta);

  return (
    <ModalFrame title={`تعديل نقاط ${playerName} (تزويل)`} onClose={onClose}>
      <div className="space-y-4">
        <div className="text-xs text-[var(--ink-muted)]">
          الرصيد الحالي: <span className="num font-bold text-[var(--ink-primary)]">{currentScore}</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {[-50, -25, 25, 50].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setDelta(String(v))}
              className="h-9 rounded-lg bg-[var(--bg-subtle)] text-xs font-bold num cursor-pointer"
            >
              {v > 0 ? `+${v}` : v}
            </button>
          ))}
        </div>
        <input
          type="number"
          value={delta}
          onChange={(e) => setDelta(e.target.value)}
          className="w-full h-11 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-center text-lg font-bold num"
          aria-label="قيمة التعديل"
        />
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="السبب"
          className="w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm"
        />
        <button
          type="button"
          onClick={() => {
            if (!Number.isFinite(numeric) || numeric === 0) return;
            onApply(numeric, reason.trim() || 'تعديل يدوي');
            onClose();
          }}
          className="w-full h-11 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm cursor-pointer"
        >
          تطبيق التعديل
        </button>
      </div>
    </ModalFrame>
  );
}

export function SafeCalculatorModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [expr, setExpr] = useState('');
  const [error, setError] = useState('');
  const [tape, setTape] = useState<string[]>([]);

  if (!open) return null;

  const press = (key: string) => {
    setError('');
    if (key === 'C') {
      setExpr('');
      return;
    }
    if (key === 'DEL') {
      setExpr((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '=') {
      if (!expr.trim()) return;
      try {
        const res = safeEvaluateExpression(expr);
        setTape((prev) => [`${expr} = ${res}`, ...prev.slice(0, 5)]);
        setExpr(String(res));
      } catch (e) {
        setError(e instanceof Error ? e.message : 'صيغة غير صالحة');
      }
      return;
    }
    setExpr((prev) => prev + key);
  };

  const buttons = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', 'DEL', '='];

  return (
    <ModalFrame title="الحاسبة الآمنة" onClose={onClose} maxWidth="max-w-xs">
      <div className="space-y-3">
        <div className="lounge-subtle rounded-2xl p-3.5 text-left min-h-[70px] flex flex-col justify-end" dir="ltr">
          {error && <div className="text-[11px] text-[var(--accent-rose)] mb-1 text-right">{error}</div>}
          <div className="num text-2xl font-bold truncate">{expr || '0'}</div>
        </div>

        <div className="grid grid-cols-4 gap-2" dir="ltr">
          {buttons.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => press(b)}
              className={`h-12 rounded-xl font-bold text-sm flex items-center justify-center cursor-pointer active:scale-95 transition ${
                b === '='
                  ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)]'
                  : b === 'C'
                    ? 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]'
                    : ['÷', '×', '−', '+'].includes(b)
                      ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
              }`}
              aria-label={b === 'DEL' ? 'مسح رقم' : b}
            >
              {b === 'DEL' ? <Delete className="w-4 h-4" /> : b}
            </button>
          ))}
        </div>

        {tape.length > 0 && (
          <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1 text-[11px] text-[var(--ink-muted)] num" dir="ltr">
            {tape.map((line, i) => (
              <div key={i} className="truncate">{line}</div>
            ))}
          </div>
        )}
      </div>
    </ModalFrame>
  );
}

export function VerticalHistoryModal({
  open,
  players,
  teams,
  defaultGroupByTeam = false,
  history,
  onClose,
}: {
  open: boolean;
  players: [string, string, string, string];
  teams?: [string, string];
  defaultGroupByTeam?: boolean;
  history: HistoryEntry[];
  onClose: () => void;
}) {
  const [groupOverride, setGroupOverride] = useState<boolean | null>(null);

  if (!open) return null;

  const groupByTeam = Boolean(teams) && (groupOverride ?? defaultGroupByTeam);
  const showGrouped = Boolean(teams && groupByTeam);
  const teamTotals = history.reduce<[number, number]>(
    (acc, h) => {
      const [t0, t1] = combinePartnerDeltas(h.deltas);
      return [acc[0] + t0, acc[1] + t1];
    },
    [0, 0]
  );
  const playerTotals = [0, 1, 2, 3].map((i) =>
    history.reduce((sum, h) => sum + (h.deltas[i] ?? 0), 0)
  );

  const handleClose = () => {
    setGroupOverride(null);
    onClose();
  };

  return (
    <ModalFrame title="السجل الكامل للجولات" onClose={handleClose} maxWidth="max-w-2xl">
      {history.length === 0 ? (
        <div className="text-center text-xs text-[var(--ink-muted)] py-8">
          لم تُسجل أي جولة بعد.
        </div>
      ) : (
        <div className="space-y-3">
          {teams && (
            <div className="flex justify-end">
              <div className="flex p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setGroupOverride(true)}
                  className={`h-8 px-3 rounded-md cursor-pointer ${
                    groupByTeam
                      ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  الشريكين معاً
                </button>
                <button
                  type="button"
                  onClick={() => setGroupOverride(false)}
                  className={`h-8 px-3 rounded-md cursor-pointer ${
                    !groupByTeam
                      ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  تفصيل اللاعبين
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-[var(--ink-muted)]">
                  <th className="py-2 pl-2">العقد</th>
                  {showGrouped && teams ? (
                    <>
                      <th className="py-2 px-2 text-center">
                        <div>{teams[0]}</div>
                        <div className="text-[10px] opacity-75 font-normal">{players[0]} + {players[1]}</div>
                      </th>
                      <th className="py-2 px-2 text-center">
                        <div>{teams[1]}</div>
                        <div className="text-[10px] opacity-75 font-normal">{players[2]} + {players[3]}</div>
                      </th>
                    </>
                  ) : (
                    players.map((p, i) => (
                      <th key={i} className="py-2 px-2 text-center">{p}</th>
                    ))
                  )}
                </tr>
              </thead>
              <tbody>
                {buildHistoryKingdomGroups(history, players).map((group) => (
                  <React.Fragment key={group.key}>
                    {group.ownerName && (
                      <tr className="bg-[var(--accent-gold-soft)]/55 border-b border-[var(--accent-gold)]/25">
                        <td
                          colSpan={showGrouped ? 3 : 5}
                          className="py-1.5 px-2 text-center text-[11px] font-bold"
                        >
                          {group.prevOwnerName ? (
                            <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
                              <span className="text-[var(--ink-muted)]">انتهت مملكة {group.prevOwnerName}</span>
                              <span className="text-[var(--accent-gold)]">•</span>
                              <Crown className="w-3 h-3 text-[var(--accent-gold)] shrink-0" />
                              <span className="text-[var(--accent-gold)]">بدأت مملكة {group.ownerName}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center gap-1.5 text-[var(--accent-gold)]">
                              <Crown className="w-3 h-3 shrink-0" />
                              <span>مملكة {group.ownerName}</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    )}
                    {group.entries.map((h) => {
                      const rowVals = showGrouped ? combinePartnerDeltas(h.deltas) : h.deltas;
                      return (
                        <tr key={h.id} className="border-b border-[var(--border-hairline)] last:border-0">
                          <td className="py-2.5 pl-2 font-medium whitespace-nowrap">{h.label}</td>
                          {rowVals.map((d, i) => (
                            <td
                              key={i}
                              dir="ltr"
                              className={`py-2.5 px-2 text-center num tabular-nums font-bold ${
                                d > 0 ? 'text-[var(--accent-emerald)]' : d < 0 ? 'text-[var(--accent-rose)]' : 'text-[var(--ink-muted)]'
                              }`}
                            >
                              {d > 0 ? `+${d}` : d}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-[var(--border-strong)] font-bold">
                  <td className="py-2.5 pl-2 text-[var(--accent-gold)]">المجموع الكلي</td>
                  {(showGrouped ? teamTotals : playerTotals).map((tot, i) => (
                    <td
                      key={i}
                      dir="ltr"
                      className={`py-2.5 px-2 text-center num tabular-nums text-sm ${
                        tot > 0 ? 'text-[var(--accent-emerald)]' : tot < 0 ? 'text-[var(--accent-rose)]' : 'text-[var(--ink-primary)]'
                      }`}
                    >
                      {tot > 0 ? `+${tot}` : tot}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </ModalFrame>
  );
}

export function ImagePreviewModal({
  dataUrl,
  title,
  onClose,
  onToast,
}: {
  dataUrl: string | null;
  title: string;
  onClose: () => void;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}) {
  if (!dataUrl) return null;

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${title.replace(/\s+/g, '-')}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    onToast('تم تحميل الصورة', 'ok');
  };

  const handleShare = async () => {
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], 'shilla-plus.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title, files: [file] });
      } else {
        handleDownload();
      }
    } catch {
      handleDownload();
    }
  };

  return (
    <ModalFrame title={title} onClose={onClose} maxWidth="max-w-lg">
      <div className="space-y-4">
        <img src={dataUrl} alt={title} className="w-full rounded-2xl border border-[var(--border-hairline)]" />
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleShare}
            className="h-11 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>مشاركة</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="h-11 rounded-xl bg-[var(--bg-subtle)] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>حفظ</span>
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}
