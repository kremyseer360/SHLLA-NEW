import React, { useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Eye,
  Plus,
  RotateCcw,
  Shuffle,
  Swords,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import type { TournamentFormat, TournamentMatch, TournamentState } from '../types/shilla';
import {
  computeLeagueStandings,
  createTournamentState,
  recordTournamentMatchResult,
} from '../utils/tournament';
import { playSfx } from '../utils/sfx';
import { GoldConfettiBurst } from './AppleEffects';

interface TournamentViewProps {
  tournament: TournamentState | null | undefined;
  defaultPlayers: [string, string, string, string];
  defaultTeams: [string, string];
  isViewer: boolean;
  sfxEnabled: boolean;
  onUpdate: (next: TournamentState | null) => void;
  onToast: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

const GAME_OPTIONS = ['تركس عادي', 'كمبلكس', 'طرنيب سوري 41', 'طرنيب عادي'];

export function TournamentView({
  tournament,
  defaultPlayers,
  defaultTeams,
  isViewer,
  sfxEnabled,
  onUpdate,
  onToast,
}: TournamentViewProps) {
  // Setup form state
  const [title, setTitle] = useState('بطولة الشلة الكبرى');
  const [gameLabel, setGameLabel] = useState('تركس عادي');
  const [format, setFormat] = useState<TournamentFormat>('league');
  const [doShuffle, setDoShuffle] = useState(true);
  const [participants, setParticipants] = useState<string[]>([...defaultPlayers]);
  const [newParticipant, setNewParticipant] = useState('');

  // Match score editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftA, setDraftA] = useState('');
  const [draftB, setDraftB] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);

  const standings = useMemo(() => {
    if (!tournament || tournament.format !== 'league') return [];
    return computeLeagueStandings(tournament.participants, tournament.matches);
  }, [tournament]);

  const roundGroups = useMemo(() => {
    if (!tournament) return [];
    const map = new Map<number, { label: string; matches: TournamentMatch[] }>();
    for (const m of tournament.matches) {
      const existing = map.get(m.round);
      if (existing) existing.matches.push(m);
      else map.set(m.round, { label: m.roundLabel, matches: [m] });
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [tournament]);

  const handleAddParticipant = () => {
    const clean = newParticipant.trim().slice(0, 24);
    if (!clean) return;
    if (participants.length >= 8) {
      onToast('الحد الأقصى 8 فرق أو لاعبين', 'err');
      return;
    }
    if (participants.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      onToast('الاسم مضاف مسبقاً', 'err');
      return;
    }
    setParticipants((prev) => [...prev, clean]);
    setNewParticipant('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewer) {
      onToast('أنت في وضع المشاهد فقط — لا يمكن إنشاء بطولة', 'info');
      return;
    }
    const res = createTournamentState({
      title,
      gameLabel,
      format,
      participants,
      shuffle: doShuffle,
    });
    if (!res.ok) {
      onToast(res.error, 'err');
      return;
    }
    playSfx('save', sfxEnabled);
    onUpdate(res.state);
    onToast(`انطلقت «${res.state.title}» بنجاح!`, 'ok');
  };

  const startEditMatch = (m: TournamentMatch) => {
    if (isViewer) {
      onToast('وضع المشاهد فقط — التعديل مقفل', 'info');
      return;
    }
    if (!m.a || !m.b) {
      onToast('انتظر تأهل الطرفين أولاً', 'info');
      return;
    }
    setEditingId(m.id);
    setDraftA(m.scoreA !== null ? String(m.scoreA) : '');
    setDraftB(m.scoreB !== null ? String(m.scoreB) : '');
  };

  const saveMatch = (matchId: string) => {
    if (!tournament) return;
    const a = Number(draftA);
    const b = Number(draftB);
    if (draftA.trim() === '' || draftB.trim() === '' || !Number.isFinite(a) || !Number.isFinite(b)) {
      onToast('أدخل نتيجتي الطرفين أولاً', 'err');
      return;
    }
    const prevChamp = tournament.champion;
    const res = recordTournamentMatchResult(tournament, matchId, a, b);
    if (!res.ok) {
      onToast(res.error, 'err');
      return;
    }
    onUpdate(res.state);
    setEditingId(null);
    if (!prevChamp && res.state.champion) {
      playSfx('win', sfxEnabled);
      setConfettiKey((k) => k + 1);
      onToast(`مبروك للبطل «${res.state.champion}»!`, 'ok');
    } else {
      playSfx('complete', sfxEnabled);
      onToast('تم تسجيل نتيجة المباراة', 'ok');
    }
  };

  if (!tournament) {
    const canStart =
      format === 'league'
        ? participants.length >= 3 && participants.length <= 8
        : participants.length === 4 || participants.length === 8;

    return (
      <div className="space-y-5 animate-enter">
        <div className="felt-hero rounded-3xl border border-[#e8b84b]/30 p-5 sm:p-6 text-white space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-amber-300 font-bold">
            <Trophy className="w-4 h-4" />
            <span>وضع البطولات والدوري</span>
          </div>
          <h2 className="font-display text-2xl font-extrabold">نظّم بطولة الشلة بسهولة</h2>
          <p className="text-xs sm:text-sm text-slate-200/85">
            دوري نقاط كامل مع جدول ترتيب تلقائي، أو كأس خروج المغلوب يتأهل فيه الفائز مباشرة للنهائي.
          </p>
        </div>

        <form onSubmit={handleCreate} className="lounge-card rounded-3xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--ink-secondary)] block">اسم البطولة</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={isViewer}
                maxLength={40}
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm font-semibold"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--ink-secondary)] block">اللعبة</label>
              <div className="grid grid-cols-2 gap-2">
                {GAME_OPTIONS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    disabled={isViewer}
                    onClick={() => setGameLabel(g)}
                    className={`h-9 px-3 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                      gameLabel === g
                        ? 'bg-[var(--accent-gold-soft)] border-[var(--accent-gold)] text-[var(--accent-gold)]'
                        : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-[var(--ink-secondary)]">نظام البطولة</div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isViewer}
                onClick={() => setFormat('league')}
                className={`p-3 rounded-2xl border text-right transition cursor-pointer ${
                  format === 'league'
                    ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)]'
                }`}
              >
                <div className="text-sm font-bold flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 shrink-0" />
                  <span>دوري نقاط</span>
                </div>
                <div className="text-[10px] opacity-80 mt-0.5">3 إلى 8 فرق/لاعبين · الكل يلعب ضد الكل</div>
              </button>
              <button
                type="button"
                disabled={isViewer}
                onClick={() => setFormat('knockout')}
                className={`p-3 rounded-2xl border text-right transition cursor-pointer ${
                  format === 'knockout'
                    ? 'bg-[var(--accent-gold-soft)] border-[var(--accent-gold)] text-[var(--accent-gold)]'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)]'
                }`}
              >
                <div className="text-sm font-bold flex items-center gap-1.5">
                  <Swords className="w-4 h-4 shrink-0" />
                  <span>خروج المغلوب</span>
                </div>
                <div className="text-[10px] opacity-80 mt-0.5">4 أو 8 فرق/لاعبين · الخاسر يطلع</div>
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-[var(--ink-secondary)] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
                <span>
                  المشاركون (<span className="num">{participants.length}</span>/8)
                </span>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={isViewer}
                  onClick={() => setParticipants([...defaultPlayers])}
                  className="h-7 px-2.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[10px] font-bold cursor-pointer"
                >
                  4 لاعبي الطاولة
                </button>
                <button
                  type="button"
                  disabled={isViewer}
                  onClick={() =>
                    setParticipants([defaultTeams[0], defaultTeams[1], 'فريق ج', 'فريق د'])
                  }
                  className="h-7 px-2.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[10px] font-bold cursor-pointer"
                >
                  4 فرق
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {participants.map((p, idx) => (
                <div
                  key={`${p}-${idx}`}
                  className="lounge-subtle rounded-xl px-3 py-2 flex items-center justify-between gap-1.5 text-xs font-bold"
                >
                  <span className="truncate">{p}</span>
                  {!isViewer && (
                    <button
                      type="button"
                      onClick={() => setParticipants((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-[var(--ink-muted)] hover:text-[var(--accent-rose)] cursor-pointer shrink-0"
                      aria-label={`حذف ${p}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                value={newParticipant}
                onChange={(e) => setNewParticipant(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddParticipant();
                  }
                }}
                disabled={isViewer || participants.length >= 8}
                placeholder="أضف فريقاً أو لاعباً جديداً..."
                className="min-w-0 flex-1 h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs"
              />
              <button
                type="button"
                disabled={isViewer || participants.length >= 8}
                onClick={handleAddParticipant}
                className="h-10 px-4 rounded-xl bg-[var(--accent-emerald-soft)] border border-[var(--accent-emerald)]/35 text-[var(--accent-emerald)] text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-45"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة</span>
              </button>
            </div>
          </div>

          <label className="lounge-subtle rounded-xl p-3 flex items-center justify-between gap-2 cursor-pointer">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Shuffle className="w-4 h-4 text-[var(--accent-gold)]" />
              <span>توزيع القرعة عشوائياً عند البدء</span>
            </div>
            <input
              type="checkbox"
              checked={doShuffle}
              disabled={isViewer}
              onChange={(e) => setDoShuffle(e.target.checked)}
              className="w-4.5 h-4.5 accent-amber-500"
            />
          </label>

          <button
            type="submit"
            disabled={isViewer || !canStart}
            className="w-full h-12 rounded-2xl btn-gold-3d text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
          >
            <Trophy className="w-4 h-4" />
            <span>
              {format === 'knockout' && !canStart
                ? 'خروج المغلوب يحتاج 4 أو 8 مشاركين'
                : 'انطلاق البطولة'}
            </span>
          </button>
        </form>
      </div>
    );
  }

  const doneCount = tournament.matches.filter((m) => m.done).length;
  const totalCount = tournament.matches.length;

  return (
    <div className="space-y-4 animate-enter relative">
      {confettiKey > 0 && <GoldConfettiBurst burstKey={confettiKey} />}

      {/* Header card */}
      <div className="felt-hero rounded-3xl border border-[#e8b84b]/35 p-5 text-white space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] text-amber-300 font-bold">
              <span>{tournament.format === 'league' ? 'دوري نقاط' : 'خروج المغلوب'}</span>
              <span>·</span>
              <span>{tournament.gameLabel}</span>
              <span>·</span>
              <span className="num">
                {doneCount}/{totalCount}
              </span>
            </div>
            <h2 className="font-display text-2xl font-extrabold truncate mt-0.5">{tournament.title}</h2>
          </div>

          {!isViewer ? (
            confirmReset ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onUpdate(null);
                    setConfirmReset(false);
                    onToast('تم إنهاء البطولة الحالية', 'info');
                  }}
                  className="h-8 px-3 rounded-lg bg-rose-500/80 text-white text-xs font-bold cursor-pointer"
                >
                  تأكيد
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="h-8 px-2.5 rounded-lg bg-white/15 text-white text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="h-8.5 px-3 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>بطولة جديدة</span>
              </button>
            )
          ) : (
            <span className="h-8 px-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-[11px] font-bold flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" />
              <span>مشاهد فقط</span>
            </span>
          )}
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 rounded-full bg-white/12 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-l from-[#f7d97b] to-[#1fa97a] transition-all duration-500"
            style={{ width: `${totalCount ? Math.round((doneCount / totalCount) * 100) : 0}%` }}
          />
        </div>
      </div>

      {/* Champion Banner */}
      {tournament.champion && (
        <div className="relative overflow-hidden rounded-3xl border border-[#e8b84b]/60 bg-gradient-to-l from-[#3d2905]/95 via-[#181205]/95 to-[#0b2e22]/95 p-5 text-center text-white space-y-1.5 shadow-[0_18px_46px_-16px_rgba(232,184,75,0.5)]">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#e8b84b]/20 border border-[#e8b84b]/50 mx-auto">
            <Crown className="w-7 h-7 text-[#f7d97b]" />
          </div>
          <div className="text-xs font-bold text-amber-300">بطل {tournament.title}</div>
          <div className="font-display text-2xl font-extrabold text-[#fff4c8]">{tournament.champion}</div>
        </div>
      )}

      {/* League Standings Table */}
      {tournament.format === 'league' && (
        <div className="lounge-card rounded-3xl p-4 space-y-3 overflow-x-auto">
          <div className="text-sm font-display font-bold flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[var(--accent-gold)]" />
            <span>جدول الترتيب</span>
          </div>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="text-[10px] text-[var(--ink-muted)] border-b border-[var(--border-hairline)]">
                <th className="py-2 text-right font-bold">#</th>
                <th className="py-2 text-right font-bold">الفريق</th>
                <th className="py-2 text-center font-bold">لعب</th>
                <th className="py-2 text-center font-bold">ف</th>
                <th className="py-2 text-center font-bold">ت</th>
                <th className="py-2 text-center font-bold">خ</th>
                <th className="py-2 text-center font-bold">فارق</th>
                <th className="py-2 text-center font-bold text-[var(--accent-gold)]">نقاط</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {standings.map((row) => (
                <tr key={row.name} className={row.rank === 1 ? 'bg-[var(--accent-gold-soft)]/50' : ''}>
                  <td className="py-2.5 font-bold num text-[var(--ink-secondary)]">{row.rank}</td>
                  <td className="py-2.5 font-bold truncate max-w-[130px]">{row.name}</td>
                  <td className="py-2.5 text-center num">{row.played}</td>
                  <td className="py-2.5 text-center num text-[var(--accent-emerald)]">{row.wins}</td>
                  <td className="py-2.5 text-center num">{row.draws}</td>
                  <td className="py-2.5 text-center num text-[var(--accent-rose)]">{row.losses}</td>
                  <td className="py-2.5 text-center num" dir="ltr">
                    {row.diff > 0 ? `+${row.diff}` : row.diff}
                  </td>
                  <td className="py-2.5 text-center font-extrabold num text-[var(--accent-gold)]">
                    {row.points}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Matches / Bracket Rounds */}
      <div className="space-y-4">
        {roundGroups.map(([roundNum, group]) => (
          <div key={roundNum} className="space-y-2.5">
            <div className="flex items-center gap-2 px-1">
              <span className="h-[1px] flex-1 bg-gradient-to-l from-[#e8b84b]/40 to-transparent" />
              <span className="text-xs font-display font-bold text-[var(--accent-gold)]">
                {group.label}
              </span>
              <span className="h-[1px] flex-1 bg-gradient-to-r from-[#e8b84b]/40 to-transparent" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {group.matches.map((m) => {
                const isEditing = editingId === m.id;
                const ready = Boolean(m.a && m.b);
                return (
                  <div
                    key={m.id}
                    className={`lounge-card rounded-2xl p-3.5 space-y-2.5 border ${
                      m.done ? 'border-[var(--accent-emerald)]/30' : 'border-[var(--border-hairline)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      {/* Side A */}
                      <div
                        className={`flex-1 min-w-0 text-right ${
                          m.winner && m.winner === m.a ? 'text-[var(--accent-emerald)] font-extrabold' : 'font-bold'
                        }`}
                      >
                        <div className="text-sm truncate flex items-center gap-1">
                          {m.winner && m.winner === m.a && <Crown className="w-3.5 h-3.5 text-[#e8b84b] shrink-0" />}
                          <span className="truncate">{m.a || 'بانتظار المتأهل'}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isEditing ? (
                          <>
                            <input
                              type="number"
                              value={draftA}
                              onChange={(e) => setDraftA(e.target.value)}
                              className="w-14 h-9 rounded-xl bg-[var(--bg-subtle)] border border-[var(--accent-gold)]/50 text-center text-sm font-bold num"
                              placeholder="0"
                            />
                            <span className="text-[var(--ink-muted)] font-bold">:</span>
                            <input
                              type="number"
                              value={draftB}
                              onChange={(e) => setDraftB(e.target.value)}
                              className="w-14 h-9 rounded-xl bg-[var(--bg-subtle)] border border-[var(--accent-gold)]/50 text-center text-sm font-bold num"
                              placeholder="0"
                            />
                          </>
                        ) : (
                          <span className="px-2.5 py-1 rounded-xl bg-[var(--bg-subtle)] text-xs font-extrabold num">
                            {m.done ? `${m.scoreA} - ${m.scoreB}` : 'VS'}
                          </span>
                        )}
                      </div>

                      {/* Side B */}
                      <div
                        className={`flex-1 min-w-0 text-left ${
                          m.winner && m.winner === m.b ? 'text-[var(--accent-emerald)] font-extrabold' : 'font-bold'
                        }`}
                      >
                        <div className="text-sm truncate flex items-center justify-end gap-1">
                          <span className="truncate">{m.b || 'بانتظار المتأهل'}</span>
                          {m.winner && m.winner === m.b && <Crown className="w-3.5 h-3.5 text-[#e8b84b] shrink-0" />}
                        </div>
                      </div>
                    </div>

                    {!isViewer && ready && (
                      <div className="flex justify-end gap-1.5 pt-1 border-t border-[var(--border-hairline)]">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => saveMatch(m.id)}
                              className="h-8 px-3 rounded-lg bg-[var(--accent-emerald)] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>حفظ النتيجة</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="h-8 px-2.5 rounded-lg bg-[var(--bg-subtle)] text-[11px] font-bold cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEditMatch(m)}
                            className="h-7.5 px-3 rounded-lg bg-[var(--accent-gold-soft)] border border-[var(--accent-gold)]/35 text-[var(--accent-gold)] text-[11px] font-bold cursor-pointer"
                          >
                            {m.done ? 'تعديل النتيجة' : 'تسجيل النتيجة'}
                          </button>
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
    </div>
  );
}
