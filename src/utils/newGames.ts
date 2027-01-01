import type {
  ArchiveGameKey,
  ArchiveRecord,
  BalootMode,
  BalootMult,
  BalootState,
  FreeCounterState,
} from '../types/shilla';

export const DEFAULT_PUNISHMENTS: string[] = [
  'عشوة شاورما على حسابه للشلة',
  'كولا أو عصير للكل',
  'هو الموزّع الرسمي للجيم الجاي كله',
  'يعمل قهوة أو شاي للجلسة',
  'يروّق الطاولة ويلم الكروت',
  'إعفاء هالمرة — حظك حلو!',
  'يتصور سيلفي مضحكة مع الفائز',
  'يحكي نكتة أو يغني مقطع للشلة',
  'يلعب الجولة الجاية وهو يضحك',
  'كاسة مي باردة للكل',
];

export const ARCHIVE_GAME_LABELS: Record<ArchiveGameKey, string> = {
  trix: 'تركس عادي',
  complex: 'تركس كمبلكس',
  syrian: 'طرنيب سوري 41',
  classic: 'طرنيب عادي',
  baloot: 'بلوت',
  free: 'عدّاد حر',
};

export interface BalootRoundInput {
  currentScores: [number, number];
  mode: BalootMode;
  buyerTeam: 0 | 1;
  mult: BalootMult;
  kaboot: boolean;
  /** Raw abnat/card points (for sun or hokm) OR direct entered round points for each team */
  ptsA: number;
  ptsB: number;
  /** Extra project bonuses (sara / 50 / 100 / 400) already in final game points */
  projA: number;
  projB: number;
  /** Whether ptsA/ptsB are entered as final scoreboard points directly (false = raw points multiplied by mult) */
  directPoints?: boolean;
  target?: number;
}

export interface BalootRoundResult {
  ok: boolean;
  error?: string;
  deltas: [number, number];
  nextScores: [number, number];
  winnerTeam: 0 | 1 | null;
  label: string;
}

const MULT_FACTOR: Record<BalootMult, number> = {
  normal: 1,
  double: 2,
  triple: 3,
  four: 4,
  gahwa: 1,
};

const MULT_LABEL: Record<BalootMult, string> = {
  normal: '',
  double: 'دبل ×2',
  triple: 'ثري ×3',
  four: 'فور ×4',
  gahwa: 'قهوة',
};

/**
 * Pure Baloot round calculator (Saudi/Gulf 152 race).
 * Supports Sun (صن), Hokm (حكم), Kaboot (كبوت), Double/Triple/Four, Gahwa (instant win), and project bonuses.
 */
export function calculateBalootRound(input: BalootRoundInput): BalootRoundResult {
  const target = input.target ?? 152;
  const buyer = input.buyerTeam;
  const other: 0 | 1 = buyer === 0 ? 1 : 0;

  let dA = 0;
  let dB = 0;
  const projA = Math.max(0, Math.round(input.projA || 0));
  const projB = Math.max(0, Math.round(input.projB || 0));

  if (input.mult === 'gahwa') {
    const winPts = Math.max(target, 152);
    if (input.kaboot || input.ptsA >= input.ptsB) {
      dA = winPts;
      dB = 0;
    } else {
      dA = 0;
      dB = winPts;
    }
    const nextScores: [number, number] = [
      input.currentScores[0] + dA,
      input.currentScores[1] + dB,
    ];
    return {
      ok: true,
      deltas: [dA, dB],
      nextScores,
      winnerTeam: dA > dB ? 0 : 1,
      label: `${input.mode === 'sun' ? 'صن' : 'حكم'} · قهوة (حسم الجيم)`,
    };
  }

  if (input.kaboot) {
    const baseKaboot = input.mode === 'sun' ? 44 : 25;
    const total = baseKaboot * MULT_FACTOR[input.mult];
    // Buyer takes kaboot unless ptsB explicitly exceeds ptsA
    const winner: 0 | 1 = input.ptsB > input.ptsA ? 1 : input.ptsA > input.ptsB ? 0 : buyer;
    if (winner === 0) {
      dA = total + projA;
      dB = 0;
    } else {
      dA = 0;
      dB = total + projB;
    }
  } else {
    const rawA = Math.max(0, Math.round(input.ptsA || 0));
    const rawB = Math.max(0, Math.round(input.ptsB || 0));
    if (rawA === 0 && rawB === 0 && projA === 0 && projB === 0) {
      return { ok: false, error: 'أدخل نقاط الجولة أولاً', deltas: [0, 0], nextScores: input.currentScores, winnerTeam: null, label: '' };
    }
    const factor = input.directPoints ? 1 : MULT_FACTOR[input.mult];
    dA = rawA * factor + projA;
    dB = rawB * factor + projB;

    // On doubled/triple/four rounds, winner takes the combined base pot (classic Baloot rule)
    if (!input.directPoints && factor > 1 && rawA !== rawB) {
      const pot = (rawA + rawB) * factor + projA + projB;
      if (rawA > rawB) {
        dA = pot;
        dB = 0;
      } else {
        dA = 0;
        dB = pot;
      }
    }
  }

  const nextScores: [number, number] = [
    input.currentScores[0] + dA,
    input.currentScores[1] + dB,
  ];

  let winnerTeam: 0 | 1 | null = null;
  if (nextScores[0] >= target || nextScores[1] >= target) {
    if (nextScores[0] !== nextScores[1]) {
      winnerTeam = nextScores[0] > nextScores[1] ? 0 : 1;
    } else {
      // Tie at target: buyer loses tie-break / other team edges until next round breaks it
      winnerTeam = null;
    }
  }

  const parts = [input.mode === 'sun' ? 'صن' : 'حكم'];
  if (input.kaboot) parts.push('كبوت');
  if (MULT_LABEL[input.mult]) parts.push(MULT_LABEL[input.mult]);
  if (projA > 0 || projB > 0) parts.push('مشاريع');
  parts.push(`(+${dA} / +${dB})`);

  // unused var safety
  void other;

  return {
    ok: true,
    deltas: [dA, dB],
    nextScores,
    winnerTeam,
    label: parts.join(' · '),
  };
}

export function createEmptyBalootState(): BalootState {
  return {
    started: false,
    target: 152,
    teams: ['لنا', 'لهم'],
    scores: [0, 0],
    history: [],
    winnerTeam: null,
  };
}

export function createEmptyFreeCounterState(defaultPlayers?: string[]): FreeCounterState {
  const players =
    Array.isArray(defaultPlayers) && defaultPlayers.length >= 2
      ? defaultPlayers.map((p, i) => (p || '').trim() || `لاعب ${i + 1}`)
      : ['أحمد', 'خالد', 'عمر', 'يوسف'];
  return {
    title: 'عدّاد حر',
    players,
    scores: players.map(() => 0),
    winRule: 'high',
    target: null,
    history: [],
  };
}

export function computeFreeStandings(
  players: string[],
  scores: number[],
  winRule: 'high' | 'low',
): Array<{ index: number; name: string; score: number; rank: number }> {
  const rows = players.map((name, index) => ({
    index,
    name: name || `لاعب ${index + 1}`,
    score: scores[index] ?? 0,
  }));
  rows.sort((a, b) => (winRule === 'high' ? b.score - a.score : a.score - b.score));
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}

export function pickFreeWinner(
  players: string[],
  scores: number[],
  winRule: 'high' | 'low',
  target: number | null,
): string | null {
  if (!target || target <= 0) return null;
  const reached = players
    .map((name, i) => ({ name: name || `لاعب ${i + 1}`, score: scores[i] ?? 0 }))
    .filter((p) => (winRule === 'high' ? p.score >= target : p.score <= -target));
  if (reached.length === 0) return null;
  reached.sort((a, b) => (winRule === 'high' ? b.score - a.score : a.score - b.score));
  return reached[0].name;
}

/**
 * Pure wheel rotation calculator: given current rotation and count of segments,
 * returns the winning segment index and next cumulative CSS rotation angle (deg)
 * so the segment center lands cleanly under the top pointer needle (0 deg).
 */
export function computeWheelSpin(
  currentAngle: number,
  segmentCount: number,
  randomValue = Math.random(),
  extraTurns = 5,
): { winnerIndex: number; nextAngle: number } {
  const count = Math.max(1, segmentCount);
  const segAngle = 360 / count;
  const clampedRand = Math.min(0.999999, Math.max(0, randomValue));
  const winnerIndex = Math.floor(clampedRand * count);
  // Center of segment `winnerIndex` sits at (winnerIndex + 0.5) * segAngle clockwise from top.
  // To align that center to the top needle (0 deg), total rotation mod 360 must equal (360 - center).
  const targetOffset = (360 - (winnerIndex + 0.5) * segAngle + 360) % 360;
  const currentMod = ((currentAngle % 360) + 360) % 360;
  const deltaToTarget = (targetOffset - currentMod + 360) % 360;
  const turns = Math.max(3, Math.round(extraTurns));
  const nextAngle = currentAngle + turns * 360 + deltaToTarget;
  return { winnerIndex, nextAngle };
}

export type NightSummaryRange = 'today' | 'last24h' | 'week' | 'all';

export interface NightPlayerSummary {
  name: string;
  wins: number;
  losses: number;
  matches: number;
  netPoints: number;
  winRate: number;
}

export interface NightSummaryData {
  range: NightSummaryRange;
  totalMatches: number;
  totalRounds: number;
  mvp: NightPlayerSummary | null;
  victim: NightPlayerSummary | null;
  topGame: { key: ArchiveGameKey; label: string; count: number } | null;
  gameBreakdown: Array<{ key: ArchiveGameKey; label: string; count: number }>;
  standings: NightPlayerSummary[];
  records: ArchiveRecord[];
}

export function filterArchiveByRange(
  archive: ArchiveRecord[],
  range: NightSummaryRange,
  now = Date.now(),
): ArchiveRecord[] {
  if (range === 'all') return [...archive];
  if (range === 'today') {
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    return archive.filter((r) => r.date >= startOfDay.getTime());
  }
  const ms = range === 'last24h' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
  return archive.filter((r) => r.date >= now - ms);
}

/**
 * Computes end-of-night summary stats (MVP, biggest victim/loser, top game, cumulative standings).
 */
export function buildNightSummary(
  archive: ArchiveRecord[],
  range: NightSummaryRange,
  now = Date.now(),
): NightSummaryData {
  const records = filterArchiveByRange(archive, range, now);
  const gameCounts = new Map<ArchiveGameKey, number>();
  const playerMap = new Map<string, { wins: number; losses: number; matches: number; netPoints: number }>();

  let totalRounds = 0;

  for (const rec of records) {
    totalRounds += rec.rounds || 0;
    gameCounts.set(rec.game, (gameCounts.get(rec.game) ?? 0) + 1);

    const participantCount = rec.participants.length;
    if (participantCount === 0) continue;

    // Identify lowest score index for "last place" tracking (skip if all equal)
    const numericScores = rec.participants.map((_, idx) => Number(rec.scores[idx] ?? 0));
    const minScore = Math.min(...numericScores);
    const maxScore = Math.max(...numericScores);
    const hasSpread = maxScore !== minScore;

    rec.participants.forEach((rawName, idx) => {
      const name = (rawName || '').trim();
      if (!name) return;
      const cur = playerMap.get(name) ?? { wins: 0, losses: 0, matches: 0, netPoints: 0 };
      cur.matches += 1;
      cur.netPoints += numericScores[idx];
      if (rec.winnerName && rec.winnerName.trim() === name) {
        cur.wins += 1;
      } else if (hasSpread && numericScores[idx] === minScore) {
        cur.losses += 1;
      }
      playerMap.set(name, cur);
    });

    // If winnerName wasn't exact participant (e.g. team name in Syrian 41), still count it
    const wName = (rec.winnerName || '').trim();
    if (wName && !rec.participants.some((p) => p.trim() === wName)) {
      const cur = playerMap.get(wName) ?? { wins: 0, losses: 0, matches: 0, netPoints: 0 };
      cur.wins += 1;
      cur.matches += 1;
      playerMap.set(wName, cur);
    }
  }

  const standings: NightPlayerSummary[] = Array.from(playerMap.entries())
    .map(([name, s]) => ({
      name,
      wins: s.wins,
      losses: s.losses,
      matches: s.matches,
      netPoints: s.netPoints,
      winRate: s.matches > 0 ? Math.round((s.wins / s.matches) * 100) : 0,
    }))
    .sort((a, b) => b.wins - a.wins || b.netPoints - a.netPoints || a.losses - b.losses);

  const gameBreakdown = Array.from(gameCounts.entries())
    .map(([key, count]) => ({
      key,
      label: ARCHIVE_GAME_LABELS[key] ?? key,
      count,
    }))
    .sort((a, b) => b.count - a.count);

  const mvp = standings.length > 0 && standings[0].wins > 0 ? standings[0] : standings[0] ?? null;

  const loserCandidates = [...standings].filter((p) => p.name !== mvp?.name || standings.length === 1);
  loserCandidates.sort((a, b) => b.losses - a.losses || a.wins - b.wins || a.netPoints - b.netPoints);
  const victim = loserCandidates.length > 0 && records.length > 0 ? loserCandidates[0] : null;

  return {
    range,
    totalMatches: records.length,
    totalRounds,
    mvp,
    victim: victim && victim.name !== mvp?.name ? victim : null,
    topGame: gameBreakdown[0] ?? null,
    gameBreakdown,
    standings,
    records,
  };
}

export function formatNightSummaryText(summary: NightSummaryData, squadName = 'شِلّة بلس'): string {
  const rangeLabel =
    summary.range === 'today'
      ? 'سهرة اليوم'
      : summary.range === 'last24h'
        ? 'آخر 24 ساعة'
        : summary.range === 'week'
          ? 'هذا الأسبوع'
          : 'كل السجلات';

  if (summary.totalMatches === 0) {
    return `ملخص ${squadName} (${rangeLabel}): لا توجد مباريات مؤرشفة بعد.`;
  }

  const lines: string[] = [
    `👑 ملخص ${squadName} — ${rangeLabel}`,
    `🎮 ${summary.totalMatches} مباريات · ${summary.totalRounds} جولة`,
  ];
  if (summary.mvp) {
    lines.push(`🏆 نجم السهرة: ${summary.mvp.name} (${summary.mvp.wins} فوز · ${summary.mvp.winRate}%)`);
  }
  if (summary.victim) {
    lines.push(`😅 أكثر خسارة: ${summary.victim.name} (${summary.victim.losses} خسارة)`);
  }
  if (summary.topGame) {
    lines.push(`🔥 أكثر لعبة: ${summary.topGame.label} (${summary.topGame.count})`);
  }
  lines.push('', 'الترتيب:');
  summary.standings.slice(0, 8).forEach((p, idx) => {
    lines.push(`${idx + 1}. ${p.name} — ${p.wins} فوز / ${p.losses} خسارة (${p.netPoints >= 0 ? '+' : ''}${p.netPoints})`);
  });
  lines.push('', 'تم التسجيل عبر شِلّة بلس');
  return lines.join('\n');
}
