import type { ArchiveGameKey, ArchiveRecord, HistoryEntry } from '../types/shilla';

/**
 * Computes which seat (0..seatCount-1) should deal next based on completed rounds.
 */
export function getDealerIndex(roundsPlayed: number, seatCount = 4, offset = 0): number {
  if (seatCount <= 0) return 0;
  const safeRounds = Math.max(0, Math.floor(roundsPlayed));
  const safeOffset = ((Math.floor(offset) % seatCount) + seatCount) % seatCount;
  return (safeRounds + safeOffset) % seatCount;
}

/**
 * Combines 4-player deltas into 2 partnership totals: [p0 + p1, p2 + p3].
 */
export function combinePartnerDeltas(deltas: number[]): [number, number] {
  const num = (v: number | undefined) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return [num(deltas[0]) + num(deltas[1]), num(deltas[2]) + num(deltas[3])];
}

/**
 * Recomputes running totals purely from a history list's deltas array.
 */
export function recomputeScoresFromHistory(
  history: HistoryEntry[],
  playerCount: number
): number[] {
  const totals = Array.from({ length: playerCount }, () => 0);
  for (const entry of history) {
    for (let i = 0; i < playerCount; i++) {
      const val = Number(entry.deltas[i] ?? 0);
      if (Number.isFinite(val)) {
        totals[i] += val;
      }
    }
  }
  return totals;
}

/**
 * Edits a specific past round's deltas (and optional note) and recalculates totals.
 */
export function editHistoryEntry(
  history: HistoryEntry[],
  entryId: string,
  newDeltas: number[],
  playerCount: number,
  newNote?: string
): { history: HistoryEntry[]; scores: number[] } {
  const normalizedDeltas = Array.from({ length: playerCount }, (_, i) => {
    const n = Number(newDeltas[i] ?? 0);
    return Number.isFinite(n) ? Math.trunc(n) : 0;
  });

  const nextHistory = history.map((entry) => {
    if (entry.id !== entryId) return entry;
    return {
      ...entry,
      deltas: normalizedDeltas,
      note: newNote !== undefined ? newNote : entry.note,
    };
  });

  return {
    history: nextHistory,
    scores: recomputeScoresFromHistory(nextHistory, playerCount),
  };
}

/**
 * Deletes a specific past round by ID and recalculates totals from remaining rounds.
 */
export function deleteHistoryEntry(
  history: HistoryEntry[],
  entryId: string,
  playerCount: number
): { history: HistoryEntry[]; removed: HistoryEntry | null; scores: number[] } {
  const removed = history.find((h) => h.id === entryId) ?? null;
  const nextHistory = history.filter((h) => h.id !== entryId);
  return {
    history: nextHistory,
    removed,
    scores: recomputeScoresFromHistory(nextHistory, playerCount),
  };
}

export interface HistoryKingdomGroup {
  key: string;
  kingdomIndex?: number;
  kingdomOwner?: number;
  ownerName?: string;
  prevOwnerName?: string;
  entries: HistoryEntry[];
  roundCount: number;
}

/**
 * Groups chronological history entries by consecutive kingdom transitions.
 * Entries without kingdom metadata (e.g. breaks/adjustments or non-kingdom games)
 * stay attached to the active group so no spurious divider appears.
 */
export function buildHistoryKingdomGroups(
  history: HistoryEntry[],
  playerNames: string[]
): HistoryKingdomGroup[] {
  if (history.length === 0) return [];

  const hasAnyKingdom = history.some(
    (entry) => entry.kingdomIndex !== undefined || entry.kingdomOwner !== undefined
  );
  if (!hasAnyKingdom) {
    return [
      {
        key: 'all',
        entries: [...history],
        roundCount: history.length,
      },
    ];
  }

  const groups: HistoryKingdomGroup[] = [];
  for (const entry of history) {
    const hasMeta = entry.kingdomIndex !== undefined || entry.kingdomOwner !== undefined;
    const ownerIdx = entry.kingdomOwner;
    const ownerName =
      ownerIdx !== undefined && ownerIdx >= 0 && ownerIdx < playerNames.length
        ? playerNames[ownerIdx]
        : undefined;
    const kIdx = entry.kingdomIndex;

    const current = groups[groups.length - 1];
    if (!hasMeta && current) {
      current.entries.push(entry);
      current.roundCount = current.entries.length;
      continue;
    }

    const sameKingdom =
      current &&
      current.kingdomIndex === kIdx &&
      current.kingdomOwner === ownerIdx;

    if (current && sameKingdom) {
      current.entries.push(entry);
      current.roundCount = current.entries.length;
    } else {
      const prevOwnerName = current?.ownerName;
      groups.push({
        key: `k-${kIdx ?? 'x'}-${ownerIdx ?? 'x'}-${groups.length}`,
        kingdomIndex: kIdx,
        kingdomOwner: ownerIdx,
        ownerName,
        prevOwnerName,
        entries: [entry],
        roundCount: 1,
      });
    }
  }

  return groups;
}

export interface KingdomSummary {
  ownerIdx: number;
  ownerName: string;
  nextOwnerName?: string;
  rounds: number;
  starName: string;
  starDelta: number;
  heaviestName: string;
  heaviestDelta: number;
}

/**
 * Summarizes a completed kingdom from history entries matching kingdomOwner/kingdomIndex.
 */
export function computeKingdomSummary(
  history: HistoryEntry[],
  kingdomOwnerIdx: number,
  kingdomIndex: number,
  playerNames: string[],
  mode: 'individual' | 'teams' = 'individual',
  teams?: [string, string],
  nextOwnerIdx?: number,
): KingdomSummary | null {
  const entries = history.filter(
    (h) => h.kingdomIndex === kingdomIndex && h.kingdomOwner === kingdomOwnerIdx,
  );
  if (entries.length === 0) return null;

  const ownerName = playerNames[kingdomOwnerIdx] || '';
  const nextOwnerName =
    nextOwnerIdx !== undefined && nextOwnerIdx >= 0 && nextOwnerIdx < playerNames.length
      ? playerNames[nextOwnerIdx]
      : undefined;

  if (mode === 'teams' && teams) {
    const totals: [number, number] = [0, 0];
    for (const e of entries) {
      const [t0, t1] = combinePartnerDeltas(e.deltas);
      totals[0] += t0;
      totals[1] += t1;
    }
    const starIdx = totals[0] >= totals[1] ? 0 : 1;
    const worstIdx = totals[0] <= totals[1] ? 0 : 1;
    return {
      ownerIdx: kingdomOwnerIdx,
      ownerName,
      nextOwnerName,
      rounds: entries.length,
      starName: teams[starIdx],
      starDelta: totals[starIdx],
      heaviestName: teams[worstIdx],
      heaviestDelta: totals[worstIdx],
    };
  }

  const totals = [0, 0, 0, 0];
  for (const e of entries) {
    for (let i = 0; i < 4; i++) {
      totals[i] += Number(e.deltas[i]) || 0;
    }
  }
  let starIdx = 0;
  let worstIdx = 0;
  for (let i = 1; i < 4; i++) {
    if (totals[i] > totals[starIdx]) starIdx = i;
    if (totals[i] < totals[worstIdx]) worstIdx = i;
  }

  return {
    ownerIdx: kingdomOwnerIdx,
    ownerName,
    nextOwnerName,
    rounds: entries.length,
    starName: playerNames[starIdx] || '',
    starDelta: totals[starIdx],
    heaviestName: playerNames[worstIdx] || '',
    heaviestDelta: totals[worstIdx],
  };
}

export interface SessionAward {
  id: 'champion' | 'clean' | 'trix_king' | 'heaviest_round';
  title: string;
  playerName: string;
  detail: string;
}

/**
 * Generates fun, grounded end-of-game Arabic awards from a finished Trix/Complex session.
 */
export function computeSessionAwards(
  history: HistoryEntry[],
  playerNames: string[],
  scores: number[],
): SessionAward[] {
  if (history.length === 0 || playerNames.length === 0) return [];
  const awards: SessionAward[] = [];

  // 1) Overall leader
  let champIdx = 0;
  for (let i = 1; i < Math.min(4, scores.length); i++) {
    if ((scores[i] ?? 0) > (scores[champIdx] ?? 0)) champIdx = i;
  }
  const champScore = scores[champIdx] ?? 0;
  awards.push({
    id: 'champion',
    title: 'ملك السهرة',
    playerName: playerNames[champIdx] || '',
    detail: champScore > 0 ? `+${champScore}` : `${champScore}`,
  });

  // 2) Trix king (most points earned across Trix contract rounds)
  const trixTotals = [0, 0, 0, 0];
  let hasTrix = false;
  for (const h of history) {
    if (h.contract === 'trix') {
      hasTrix = true;
      for (let i = 0; i < 4; i++) trixTotals[i] += Number(h.deltas[i]) || 0;
    }
  }
  if (hasTrix) {
    let bestTrix = 0;
    for (let i = 1; i < 4; i++) if (trixTotals[i] > trixTotals[bestTrix]) bestTrix = i;
    awards.push({
      id: 'trix_king',
      title: 'ملك التركس',
      playerName: playerNames[bestTrix] || '',
      detail: `+${trixTotals[bestTrix]}`,
    });
  }

  // 3) Cleanest player (most zero-penalty negative-contract rounds)
  const cleanCounts = [0, 0, 0, 0];
  for (const h of history) {
    if (h.contract && h.contract !== 'trix' && !h.isAdjust && !h.isBreak) {
      for (let i = 0; i < 4; i++) {
        if ((Number(h.deltas[i]) || 0) >= 0) cleanCounts[i] += 1;
      }
    }
  }
  let cleanIdx = 0;
  for (let i = 1; i < 4; i++) if (cleanCounts[i] > cleanCounts[cleanIdx]) cleanIdx = i;
  if (cleanCounts[cleanIdx] > 0) {
    awards.push({
      id: 'clean',
      title: 'الأكثر نظافة',
      playerName: playerNames[cleanIdx] || '',
      detail: `${cleanCounts[cleanIdx]} جولات بدون خصم`,
    });
  }

  // 4) Heaviest single-round hit (fun squad banter!)
  let worstVal = 0;
  let worstIdx = -1;
  let worstLabel = '';
  for (const h of history) {
    for (let i = 0; i < 4; i++) {
      const d = Number(h.deltas[i]) || 0;
      if (d < worstVal) {
        worstVal = d;
        worstIdx = i;
        worstLabel = h.label;
      }
    }
  }
  if (worstIdx >= 0 && worstVal <= -75) {
    awards.push({
      id: 'heaviest_round',
      title: 'أقوى ضربة',
      playerName: playerNames[worstIdx] || '',
      detail: `${worstVal} في ${worstLabel}`,
    });
  }

  return awards;
}

export interface PlayerSeasonStat {
  name: string;
  wins: number;
  matches: number;
  winRate: number;
  bestScore: number;
  totalPoints: number;
}

export interface SeasonStats {
  totalMatches: number;
  totalRounds: number;
  topChampion: PlayerSeasonStat | null;
  highestScoreRecord: { player: string; score: number; game: ArchiveGameKey; date: number } | null;
  mostPlayedGame: { game: ArchiveGameKey; count: number } | null;
  gameCounts: Record<ArchiveGameKey, number>;
  leaderboard: PlayerSeasonStat[];
  recentScores: Array<{ label: string; score: number; winner: string; game: ArchiveGameKey }>;
}

/**
 * Computes season leaderboard & insights purely from the archived matches list.
 */
export function computeSeasonStats(archive: ArchiveRecord[]): SeasonStats {
  const gameCounts: Record<ArchiveGameKey, number> = {
    trix: 0,
    complex: 0,
    syrian: 0,
    classic: 0,
    baloot: 0,
    free: 0,
  };

  const playerMap = new Map<
    string,
    { wins: number; matches: number; bestScore: number; totalPoints: number }
  >();

  let totalRounds = 0;
  let highestScoreRecord: { player: string; score: number; game: ArchiveGameKey; date: number } | null = null;

  for (const rec of archive) {
    gameCounts[rec.game] = (gameCounts[rec.game] ?? 0) + 1;
    totalRounds += Number(rec.rounds || 0);

    const winner = rec.winnerName?.trim();
    if (winner) {
      const existing = playerMap.get(winner) || {
        wins: 0,
        matches: 0,
        bestScore: Number.NEGATIVE_INFINITY,
        totalPoints: 0,
      };
      existing.wins += 1;
      playerMap.set(winner, existing);
    }

    rec.participants.forEach((rawName, idx) => {
      const name = rawName?.trim();
      if (!name) return;
      const score = Number(rec.scores[idx] ?? 0);
      const safeScore = Number.isFinite(score) ? score : 0;
      const existing = playerMap.get(name) || {
        wins: 0,
        matches: 0,
        bestScore: Number.NEGATIVE_INFINITY,
        totalPoints: 0,
      };
      existing.matches += 1;
      existing.totalPoints += safeScore;
      if (safeScore > existing.bestScore) {
        existing.bestScore = safeScore;
      }
      playerMap.set(name, existing);

      if (!highestScoreRecord || safeScore > highestScoreRecord.score) {
        highestScoreRecord = {
          player: name,
          score: safeScore,
          game: rec.game,
          date: rec.date,
        };
      }
    });
  }

  const leaderboard: PlayerSeasonStat[] = Array.from(playerMap.entries())
    .map(([name, st]) => ({
      name,
      wins: st.wins,
      matches: st.matches,
      winRate: st.matches > 0 ? Math.min(100, Math.round((st.wins / st.matches) * 100)) : 0,
      bestScore: st.bestScore === Number.NEGATIVE_INFINITY ? 0 : st.bestScore,
      totalPoints: st.totalPoints,
    }))
    .sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      return b.bestScore - a.bestScore;
    });

  let mostPlayedGame: { game: ArchiveGameKey; count: number } | null = null;
  for (const key of Object.keys(gameCounts) as ArchiveGameKey[]) {
    if (gameCounts[key] > 0 && (!mostPlayedGame || gameCounts[key] > mostPlayedGame.count)) {
      mostPlayedGame = { game: key, count: gameCounts[key] };
    }
  }

  const recentScores = [...archive]
    .sort((a, b) => a.date - b.date)
    .slice(-8)
    .map((rec, i) => ({
      label: `#${i + 1}`,
      score: Math.max(...rec.scores.map((n) => (Number.isFinite(n) ? n : 0)), 0),
      winner: rec.winnerName,
      game: rec.game,
    }));

  return {
    totalMatches: archive.length,
    totalRounds,
    topChampion: leaderboard[0] ?? null,
    highestScoreRecord,
    mostPlayedGame,
    gameCounts,
    leaderboard,
    recentScores,
  };
}

/**
 * Checks whether a classic or syrian team game still has a winner after recalculation.
 */
export function evaluateClassicWinner(
  scores: [number, number],
  target: number
): number | null {
  const aWins = scores[0] >= target && scores[0] > scores[1];
  const bWins = scores[1] >= target && scores[1] > scores[0];
  if (aWins) return 0;
  if (bWins) return 1;
  return null;
}

export function evaluateSyrianWinner(
  scores: [number, number, number, number],
  target: number
): number | null {
  const team0Qualifies =
    (scores[0] >= target && scores[1] > 0) || (scores[1] >= target && scores[0] > 0);
  const team1Qualifies =
    (scores[2] >= target && scores[3] > 0) || (scores[3] >= target && scores[2] > 0);
  if (team0Qualifies && !team1Qualifies) return 0;
  if (team1Qualifies && !team0Qualifies) return 1;
  if (team0Qualifies && team1Qualifies) {
    return scores[0] + scores[1] >= scores[2] + scores[3] ? 0 : 1;
  }
  return null;
}
