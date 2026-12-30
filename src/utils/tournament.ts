import type { TournamentFormat, TournamentMatch, TournamentState } from '../types/shilla';

export interface LeagueStandingRow {
  name: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  scoreFor: number;
  scoreAgainst: number;
  diff: number;
  points: number;
  rank: number;
}

export function cleanParticipants(raw: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const clean = item.trim().slice(0, 24);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

/**
 * Generates a balanced single round-robin league schedule using the circle method.
 */
export function generateLeagueSchedule(participants: string[]): TournamentMatch[] {
  const teams = [...participants];
  if (teams.length < 3) return [];
  const hasBye = teams.length % 2 === 1;
  if (hasBye) teams.push('__BYE__');

  const n = teams.length;
  const totalRounds = n - 1;
  const half = n / 2;
  const matches: TournamentMatch[] = [];
  const ring = [...teams];

  for (let round = 0; round < totalRounds; round++) {
    let slot = 0;
    for (let i = 0; i < half; i++) {
      const a = ring[i];
      const b = ring[n - 1 - i];
      if (a === '__BYE__' || b === '__BYE__') continue;
      matches.push({
        id: `lg_r${round + 1}_m${slot + 1}`,
        round: round + 1,
        roundLabel: `الجولة ${round + 1}`,
        slotIndex: slot,
        a,
        b,
        scoreA: null,
        scoreB: null,
        winner: null,
        done: false,
      });
      slot += 1;
    }
    // Rotate all except index 0
    const last = ring.pop()!;
    ring.splice(1, 0, last);
  }

  return matches;
}

/**
 * Computes tie-aware standings for a round-robin league (3 pts win, 1 draw, 0 loss).
 */
export function computeLeagueStandings(
  participants: string[],
  matches: TournamentMatch[],
): LeagueStandingRow[] {
  const map = new Map<string, Omit<LeagueStandingRow, 'rank'>>();
  for (const name of participants) {
    map.set(name, {
      name,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      scoreFor: 0,
      scoreAgainst: 0,
      diff: 0,
      points: 0,
    });
  }

  for (const m of matches) {
    if (!m.done || !m.a || !m.b || m.scoreA === null || m.scoreB === null) continue;
    const rowA = map.get(m.a);
    const rowB = map.get(m.b);
    if (!rowA || !rowB) continue;
    rowA.played += 1;
    rowB.played += 1;
    rowA.scoreFor += m.scoreA;
    rowA.scoreAgainst += m.scoreB;
    rowB.scoreFor += m.scoreB;
    rowB.scoreAgainst += m.scoreA;
    rowA.diff = rowA.scoreFor - rowA.scoreAgainst;
    rowB.diff = rowB.scoreFor - rowB.scoreAgainst;
    if (m.scoreA > m.scoreB) {
      rowA.wins += 1;
      rowB.losses += 1;
      rowA.points += 3;
    } else if (m.scoreB > m.scoreA) {
      rowB.wins += 1;
      rowA.losses += 1;
      rowB.points += 3;
    } else {
      rowA.draws += 1;
      rowB.draws += 1;
      rowA.points += 1;
      rowB.points += 1;
    }
  }

  const sorted = Array.from(map.values()).sort((x, y) => {
    if (y.points !== x.points) return y.points - x.points;
    if (y.diff !== x.diff) return y.diff - x.diff;
    if (y.scoreFor !== x.scoreFor) return y.scoreFor - x.scoreFor;
    return x.name.localeCompare(y.name, 'ar');
  });

  return sorted.map((row, idx) => ({ ...row, rank: idx + 1 }));
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generates a 4-team or 8-team knockout elimination bracket with linked nextMatchId slots.
 */
export function generateKnockoutBracket(participants: string[], shouldShuffle = false): TournamentMatch[] {
  const base = shouldShuffle ? shuffle(participants) : [...participants];
  if (base.length === 4) {
    return [
      {
        id: 'ko_sf_1',
        round: 1,
        roundLabel: 'نصف النهائي',
        slotIndex: 0,
        a: base[0],
        b: base[1],
        scoreA: null,
        scoreB: null,
        winner: null,
        done: false,
        nextMatchId: 'ko_f_1',
        nextSlot: 0,
      },
      {
        id: 'ko_sf_2',
        round: 1,
        roundLabel: 'نصف النهائي',
        slotIndex: 1,
        a: base[2],
        b: base[3],
        scoreA: null,
        scoreB: null,
        winner: null,
        done: false,
        nextMatchId: 'ko_f_1',
        nextSlot: 1,
      },
      {
        id: 'ko_f_1',
        round: 2,
        roundLabel: 'النهائي',
        slotIndex: 0,
        a: null,
        b: null,
        scoreA: null,
        scoreB: null,
        winner: null,
        done: false,
      },
    ];
  }

  if (base.length === 8) {
    return [
      ...Array.from({ length: 4 }, (_, i): TournamentMatch => ({
        id: `ko_qf_${i + 1}`,
        round: 1,
        roundLabel: 'ربع النهائي',
        slotIndex: i,
        a: base[i * 2],
        b: base[i * 2 + 1],
        scoreA: null,
        scoreB: null,
        winner: null,
        done: false,
        nextMatchId: `ko_sf_${Math.floor(i / 2) + 1}`,
        nextSlot: (i % 2) as 0 | 1,
      })),
      ...Array.from({ length: 2 }, (_, i): TournamentMatch => ({
        id: `ko_sf_${i + 1}`,
        round: 2,
        roundLabel: 'نصف النهائي',
        slotIndex: i,
        a: null,
        b: null,
        scoreA: null,
        scoreB: null,
        winner: null,
        done: false,
        nextMatchId: 'ko_f_1',
        nextSlot: (i % 2) as 0 | 1,
      })),
      {
        id: 'ko_f_1',
        round: 3,
        roundLabel: 'النهائي',
        slotIndex: 0,
        a: null,
        b: null,
        scoreA: null,
        scoreB: null,
        winner: null,
        done: false,
      },
    ];
  }

  return [];
}

export function createTournamentState(params: {
  title: string;
  gameLabel: string;
  format: TournamentFormat;
  participants: string[];
  shuffle?: boolean;
}): { ok: true; state: TournamentState } | { ok: false; error: string } {
  const cleaned = cleanParticipants(params.participants);
  if (params.format === 'league') {
    if (cleaned.length < 3 || cleaned.length > 8) {
      return { ok: false, error: 'الدوري يحتاج من 3 إلى 8 فرق أو لاعبين.' };
    }
    const ordered = params.shuffle ? shuffle(cleaned) : cleaned;
    return {
      ok: true,
      state: {
        id: `trn_${Date.now().toString(36)}`,
        title: params.title.trim().slice(0, 40) || 'بطولة الشلة',
        gameLabel: params.gameLabel.trim().slice(0, 24) || 'تركس',
        format: 'league',
        participants: ordered,
        matches: generateLeagueSchedule(ordered),
        champion: null,
        createdAt: Date.now(),
        finishedAt: null,
      },
    };
  }

  if (cleaned.length !== 4 && cleaned.length !== 8) {
    return { ok: false, error: 'خروج المغلوب يحتاج 4 أو 8 فرق/لاعبين بالضبط.' };
  }

  return {
    ok: true,
    state: {
      id: `trn_${Date.now().toString(36)}`,
      title: params.title.trim().slice(0, 40) || 'كأس الشلة',
      gameLabel: params.gameLabel.trim().slice(0, 24) || 'طرنيب',
      format: 'knockout',
      participants: cleaned,
      matches: generateKnockoutBracket(cleaned, params.shuffle),
      champion: null,
      createdAt: Date.now(),
      finishedAt: null,
    },
  };
}

function clearDownstream(matches: TournamentMatch[], matchId: string): void {
  const target = matches.find((m) => m.id === matchId);
  if (!target?.nextMatchId) return;
  const next = matches.find((m) => m.id === target.nextMatchId);
  if (!next) return;
  if (target.nextSlot === 0) next.a = null;
  if (target.nextSlot === 1) next.b = null;
  if (next.done || next.winner) {
    next.scoreA = null;
    next.scoreB = null;
    next.winner = null;
    next.done = false;
    clearDownstream(matches, next.id);
  }
}

export function recordTournamentMatchResult(
  state: TournamentState,
  matchId: string,
  scoreA: number,
  scoreB: number,
): { ok: true; state: TournamentState } | { ok: false; error: string } {
  const nextMatches = state.matches.map((m) => ({ ...m }));
  const target = nextMatches.find((m) => m.id === matchId);
  if (!target) return { ok: false, error: 'المباراة غير موجودة.' };
  if (!target.a || !target.b) {
    return { ok: false, error: 'انتظر تأهل الطرفين أولاً.' };
  }
  if (!Number.isFinite(scoreA) || !Number.isFinite(scoreB)) {
    return { ok: false, error: 'أدخل أرقام صحيحة.' };
  }
  if (state.format === 'knockout' && scoreA === scoreB) {
    return { ok: false, error: 'في خروج المغلوب لا يوجد تعادل — أدخل نتيجة حاسمة.' };
  }

  const prevWinner = target.winner;
  const winner = scoreA > scoreB ? target.a : scoreB > scoreA ? target.b : null;
  target.scoreA = Math.round(scoreA);
  target.scoreB = Math.round(scoreB);
  target.winner = winner;
  target.done = true;

  let champion: string | null = null;
  let finishedAt: number | null = state.finishedAt;

  if (state.format === 'knockout') {
    if (target.nextMatchId) {
      if (prevWinner && prevWinner !== winner) {
        clearDownstream(nextMatches, target.id);
      }
      const next = nextMatches.find((m) => m.id === target.nextMatchId);
      if (next && winner) {
        if (target.nextSlot === 0) next.a = winner;
        else next.b = winner;
      }
    }
    const maxRound = Math.max(...nextMatches.map((m) => m.round));
    const finalMatch = nextMatches.find((m) => m.round === maxRound);
    champion = finalMatch?.winner || null;
    finishedAt = champion ? Date.now() : null;
  } else {
    const allDone = nextMatches.every((m) => m.done);
    if (allDone) {
      const standings = computeLeagueStandings(state.participants, nextMatches);
      champion = standings[0]?.name || null;
      finishedAt = Date.now();
    } else {
      champion = null;
      finishedAt = null;
    }
  }

  return {
    ok: true,
    state: {
      ...state,
      matches: nextMatches,
      champion,
      finishedAt,
    },
  };
}
