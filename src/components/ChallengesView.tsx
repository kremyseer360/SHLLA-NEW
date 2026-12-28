import React, { useState } from 'react';
import { Award, CheckCircle2, Crown, Plus, Trash2, Trophy } from 'lucide-react';
import type { ChallengeItem } from '../types/shilla';

interface ChallengesViewProps {
  players: [string, string, string, string];
  challenges: ChallengeItem[];
  champions: Record<string, { wins: number; sheikhs: number; trixFirst: number; cleans: number; sy45: number }>;
  onToggleDone: (id: string, winner?: string) => void;
  onAddChallenge: (item: { title: string; description: string; reward: string }) => void;
  onDeleteChallenge: (id: string) => void;
}

export function ChallengesView({
  players,
  challenges,
  champions,
  onToggleDone,
  onAddChallenge,
  onDeleteChallenge,
}: ChallengesViewProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [reward, setReward] = useState('شاورما عربي');
  const [selectedWinners, setSelectedWinners] = useState<Record<string, string>>({});

  const champRows = Object.entries(champions)
    .map(([name, stats]) => ({
      name,
      total: stats.wins * 3 + stats.sheikhs * 2 + stats.trixFirst * 2 + stats.cleans + stats.sy45,
      ...stats,
    }))
    .sort((a, b) => b.total - a.total);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddChallenge({
      title: title.trim(),
      description: description.trim() || 'تحدي خاص بين الشلة.',
      reward: reward.trim() || 'عزيمة',
    });
    setTitle('');
    setDescription('');
  };

  return (
    <div className="space-y-5 animate-enter">
      {/* Podium */}
      <section className="lounge-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Crown className="w-5 h-5 text-[var(--accent-gold)]" />
          <h2 className="font-display font-bold text-base">لوحة شرف الشلة</h2>
        </div>

        {champRows.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)] py-4">
            سجّل جولات التركس أو الطرنيب وأنجز التحديات لتبدأ قائمة الأبطال بالامتلاء تلقائياً.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {champRows.slice(0, 3).map((row, idx) => (
              <div key={row.name} className="lounge-subtle rounded-2xl p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-sm truncate">{row.name}</span>
                  {idx === 0 ? (
                    <Trophy className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Award className="w-4 h-4 text-[var(--ink-muted)]" />
                  )}
                </div>
                <div className="num text-2xl font-bold text-[var(--accent-gold)]">{row.total}</div>
                <div className="text-[11px] text-[var(--ink-muted)]">
                  فوز {row.wins} · شيخ {row.sheikhs} · تركس {row.trixFirst} · نظيفة {row.cleans}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Challenges List */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {challenges.map((ch) => (
          <div
            key={ch.id}
            className={`lounge-card rounded-2xl p-4 flex flex-col justify-between gap-3 ${
              ch.done ? 'border-[var(--accent-emerald)]/35' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display font-bold text-sm">{ch.title}</h3>
                  <span className="text-[10px] text-[var(--ink-muted)]">
                    {ch.kind === 'auto' ? 'تلقائي' : 'يدوي'}
                  </span>
                </div>
                <p className="text-xs text-[var(--ink-secondary)] mt-1">{ch.description}</p>
                <div className="text-xs text-[var(--accent-gold)] font-semibold mt-2">
                  المكافأة: {ch.reward}
                </div>
              </div>
              {ch.custom && (
                <button
                  type="button"
                  onClick={() => onDeleteChallenge(ch.id)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--accent-rose)] cursor-pointer"
                  aria-label="حذف التحدي"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
              {ch.done ? (
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--accent-emerald)]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>أنجزه: {ch.winner || players[0]}</span>
                </div>
              ) : (
                <select
                  value={selectedWinners[ch.id] || players[0]}
                  onChange={(e) =>
                    setSelectedWinners((prev) => ({ ...prev, [ch.id]: e.target.value }))
                  }
                  className="h-9 px-2.5 rounded-lg bg-[var(--bg-subtle)] text-xs"
                  aria-label={`الفائز بتحدي ${ch.title}`}
                >
                  {players.map((p, i) => (
                    <option key={i} value={p}>{p}</option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => onToggleDone(ch.id, selectedWinners[ch.id] || players[0])}
                className={`h-9 px-3.5 rounded-lg text-xs font-bold cursor-pointer ${
                  ch.done
                    ? 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                    : 'bg-[var(--accent-gold)] text-[var(--accent-gold-ink)]'
                }`}
              >
                {ch.done ? 'إعادة فتح' : 'تسجيل كمنجز'}
              </button>
            </div>
          </div>
        ))}
      </section>

      {/* Create custom challenge */}
      <form onSubmit={handleAdd} className="lounge-card rounded-2xl p-5 space-y-3">
        <h3 className="font-display font-bold text-sm flex items-center gap-2">
          <Plus className="w-4 h-4 text-[var(--accent-gold)]" />
          <span>إضافة تحدي مخصص للشلة</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان التحدي"
            className="h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="شرط التحدي"
            className="h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm"
          />
          <input
            value={reward}
            onChange={(e) => setReward(e.target.value)}
            placeholder="المكافأة (مثلاً: شاورما)"
            className="h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm"
          />
        </div>
        <button
          type="submit"
          className="h-10 px-5 rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-ink)] text-xs font-bold cursor-pointer"
        >
          إضافة التحدي
        </button>
      </form>
    </div>
  );
}
