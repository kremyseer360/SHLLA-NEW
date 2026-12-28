import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, BookmarkPlus, Delete, Download, Share2, Trash2, X } from 'lucide-react';
import type { HistoryEntry, SavedSquadProfile } from '../types/shilla';
import { safeEvaluateExpression } from '../utils/gameRules';
import { combinePartnerDeltas } from '../utils/statsAndRounds';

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

  useEffect(() => {
    if (open) {
      setP(players);
      setT(teams);
      setPresetName('');
    }
  }, [open, players, teams]);

  if (!open) return null;
  return (
    <ModalFrame title="تعديل أسماء اللاعبين والفرق" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave(
            p.map((x, i) => x.trim() || `لاعب ${i + 1}`) as [string, string, string, string],
            t.map((x, i) => x.trim() || `فريق ${i + 1}`) as [string, string]
          );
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
                  const next = [...p] as [string, string, string, string];
                  next[idx] = e.target.value;
                  setP(next);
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
                  const cleanTeams = t.map((x, i) => x.trim() || `فريق ${i + 1}`) as [string, string];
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
  useEffect(() => {
    if (open) setList(order);
  }, [open, order]);
  if (!open) return null;

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    const next = [...list];
    [next[idx], next[target]] = [next[target], next[idx]];
    setList(next);
  };

  return (
    <ModalFrame title="ترتيب الممالك (7♥️)" onClose={onClose}>
      <div className="space-y-2.5">
        {list.map((pIdx, pos) => (
          <div key={pIdx} className="lounge-subtle rounded-xl p-3 flex items-center justify-between">
            <span className="text-sm font-bold">
              <span className="num text-[var(--accent-gold)] ml-2">#{pos + 1}</span>
              {players[pIdx]}
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => move(pos, -1)}
                disabled={pos === 0}
                className="w-8 h-8 rounded-lg bg-[var(--bg-surface)] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                aria-label="لأعلى"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => move(pos, 1)}
                disabled={pos === list.length - 1}
                className="w-8 h-8 rounded-lg bg-[var(--bg-surface)] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                aria-label="لأسفل"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => {
            onSave(list);
            onClose();
          }}
          className="w-full h-11 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] font-bold text-sm cursor-pointer mt-2"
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
                {history.map((h) => {
                  const rowVals = showGrouped ? combinePartnerDeltas(h.deltas) : h.deltas;
                  return (
                    <tr key={h.id} className="border-b border-[var(--border-hairline)] last:border-0">
                      <td className="py-2.5 pl-2 font-medium whitespace-nowrap">{h.label}</td>
                      {rowVals.map((d, i) => (
                        <td
                          key={i}
                          className={`py-2.5 px-2 text-center num font-bold ${
                            d > 0 ? 'text-[var(--accent-emerald)]' : d < 0 ? 'text-[var(--accent-rose)]' : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {d > 0 ? `+${d}` : d}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-[var(--border-strong)] font-bold">
                  <td className="py-2.5 pl-2 text-[var(--accent-gold)]">المجموع الكلي</td>
                  {(showGrouped ? teamTotals : playerTotals).map((tot, i) => (
                    <td
                      key={i}
                      className={`py-2.5 px-2 text-center num text-sm ${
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
