import type {
  ClassicRuleMode,
  GameMode,
  QrPayloadV2,
  SelfDoubleRule,
  TableSlot,
} from '../types/shilla';

export interface RankEntry {
  index: number;
  score: number;
  rank: number; // 1-based tie-aware rank
}

export const TRIX_POINTS = [200, 150, 100, 50] as const;
export const TRIX_CONTRACTS = ['sheikh', 'banat', 'dinari', 'latoosh', 'trix'] as const;
export const COMPLEX_CONTRACTS = ['complexAll', 'trix'] as const;

export function getDefaultKingdomOrder(starterIndex: number): number[] {
  const s = ((starterIndex % 4) + 4) % 4;
  return [s, (s + 1) % 4, (s + 2) % 4, (s + 3) % 4];
}

export function isSameSide(a: number, b: number, mode: GameMode): boolean {
  if (a === b) return true;
  if (mode === 'teams') {
    return Math.floor(a / 2) === Math.floor(b / 2);
  }
  return false;
}

export function computeStandings(scores: number[]): RankEntry[] {
  const indexed = scores.map((score, index) => ({ index, score }));
  indexed.sort((a, b) => b.score - a.score || a.index - b.index);
  let currentRank = 1;
  return indexed.map((item, pos) => {
    if (pos > 0 && item.score < indexed[pos - 1].score) {
      currentRank = pos + 1;
    }
    return {
      index: item.index,
      score: item.score,
      rank: currentRank,
    };
  });
}

export function getTeamDisplayScores(
  scores: [number, number, number, number]
): [number, number] {
  return [scores[0] + scores[1], scores[2] + scores[3]];
}

export function setClampedSharedCount(
  counts: [number, number, number, number],
  idx: number,
  rawNext: number,
  totalLimit: number
): [number, number, number, number] {
  if (idx < 0 || idx > 3) return counts;
  const safeLimit = Math.max(0, Math.trunc(totalLimit));
  const othersSum = counts.reduce((acc, v, i) => (i === idx ? acc : acc + v), 0);
  const allowedMax = Math.max(0, safeLimit - othersSum);
  const clamped = Math.max(0, Math.min(allowedMax, Math.trunc(rawNext)));
  if (clamped === counts[idx]) return counts;
  const next: [number, number, number, number] = [...counts];
  next[idx] = clamped;
  return next;
}

export interface SheikhResult {
  deltas: [number, number, number, number];
  earnedSheikhChallenge: boolean;
  challengePlayerIdx: number | null;
}

export function calculateSheikhDeltas(params: {
  eaterIdx: number;
  doubled: boolean;
  doublerIdx: number;
  mode: GameMode;
  selfDoubleRule: SelfDoubleRule;
}): SheikhResult {
  const { eaterIdx, doubled, doublerIdx, mode, selfDoubleRule } = params;
  const deltas: [number, number, number, number] = [0, 0, 0, 0];

  if (!doubled) {
    deltas[eaterIdx] = -75;
    return { deltas, earnedSheikhChallenge: false, challengePlayerIdx: null };
  }

  if (isSameSide(eaterIdx, doublerIdx, mode)) {
    deltas[eaterIdx] = selfDoubleRule === 'full' ? -150 : -75;
    return { deltas, earnedSheikhChallenge: false, challengePlayerIdx: null };
  }

  deltas[eaterIdx] = -150;
  deltas[doublerIdx] = 75;
  return {
    deltas,
    earnedSheikhChallenge: true,
    challengePlayerIdx: doublerIdx,
  };
}

export interface BanatEntryInput {
  eaterIdx: number;
  doubled: boolean;
  doublerIdx: number;
}

export interface BanatResult {
  ok: boolean;
  error?: string;
  deltas: [number, number, number, number];
  cleanPlayers: number[];
}

export function calculateBanatDeltas(params: {
  entries: BanatEntryInput[];
  mode: GameMode;
  selfDoubleRule: SelfDoubleRule;
}): BanatResult {
  const { entries, mode, selfDoubleRule } = params;
  if (entries.length !== 4) {
    return {
      ok: false,
      error: 'يجب تحديد آكل لكل بنت من البنات الأربع.',
      deltas: [0, 0, 0, 0],
      cleanPlayers: [],
    };
  }
  const deltas: [number, number, number, number] = [0, 0, 0, 0];
  const eatenCount = [0, 0, 0, 0];

  for (const b of entries) {
    eatenCount[b.eaterIdx] += 1;
    if (!b.doubled) {
      deltas[b.eaterIdx] -= 25;
    } else if (isSameSide(b.eaterIdx, b.doublerIdx, mode)) {
      deltas[b.eaterIdx] -= selfDoubleRule === 'full' ? 50 : 25;
    } else {
      deltas[b.eaterIdx] -= 50;
      deltas[b.doublerIdx] += 25;
    }
  }

  return {
    ok: true,
    deltas,
    cleanPlayers: eatenCount
      .map((c, idx) => (c === 0 ? idx : -1))
      .filter((idx) => idx >= 0),
  };
}

export interface CountContractResult {
  ok: boolean;
  error?: string;
  deltas: [number, number, number, number];
  cleanPlayers: number[];
}

export function calculateCountContractDeltas(
  counts: [number, number, number, number],
  unitPenalty: 10 | 15,
  requiredSum = 13
): CountContractResult {
  const sum = counts[0] + counts[1] + counts[2] + counts[3];
  if (counts.some((c) => !Number.isInteger(c) || c < 0)) {
    return {
      ok: false,
      error: 'الأعداد يجب أن تكون أرقاماً صحيحة موجبة.',
      deltas: [0, 0, 0, 0],
      cleanPlayers: [],
    };
  }
  if (sum !== requiredSum) {
    return {
      ok: false,
      error: `المجموع الحالي ${sum} — يجب أن يساوي ${requiredSum}.`,
      deltas: [0, 0, 0, 0],
      cleanPlayers: [],
    };
  }
  const deltas: [number, number, number, number] = [
    counts[0] === 0 ? 0 : -counts[0] * unitPenalty,
    counts[1] === 0 ? 0 : -counts[1] * unitPenalty,
    counts[2] === 0 ? 0 : -counts[2] * unitPenalty,
    counts[3] === 0 ? 0 : -counts[3] * unitPenalty,
  ];
  const cleanPlayers = counts
    .map((c, idx) => (c === 0 ? idx : -1))
    .filter((idx) => idx >= 0);
  return { ok: true, deltas, cleanPlayers };
}

export function calculateTrixOrderDeltas(
  order: [number, number, number, number]
): { ok: boolean; error?: string; deltas: [number, number, number, number]; firstPlayerIdx: number } {
  const uniq = new Set(order);
  if (uniq.size !== 4 || order.some((p) => p < 0 || p > 3)) {
    return {
      ok: false,
      error: 'اختر ترتيباً فريداً لجميع اللاعبين الأربعة.',
      deltas: [0, 0, 0, 0],
      firstPlayerIdx: 0,
    };
  }
  const deltas: [number, number, number, number] = [0, 0, 0, 0];
  order.forEach((playerIdx, rankIdx) => {
    deltas[playerIdx] = TRIX_POINTS[rankIdx];
  });
  return { ok: true, deltas, firstPlayerIdx: order[0] };
}

export function calculateComplexAllDeltas(params: {
  sheikhEater: number;
  sheikhDoubled: boolean;
  sheikhDoubler: number;
  banatCounts: [number, number, number, number];
  dinariCounts: [number, number, number, number];
  latooshCounts: [number, number, number, number];
  banatDoubles?: Array<{ eaterIdx: number; doublerIdx: number }>;
  mode: GameMode;
  selfDoubleRule: SelfDoubleRule;
}): {
  ok: boolean;
  error?: string;
  deltas: [number, number, number, number];
  earnedSheikh: boolean;
  sheikhHeroIdx: number | null;
  cleanPlayers: number[];
} {
  const banatSum = params.banatCounts.reduce((a, b) => a + b, 0);
  if (banatSum !== 4 || params.banatCounts.some((n) => n < 0 || !Number.isInteger(n))) {
    return {
      ok: false,
      error: `مجموع البنات يجب أن يكون 4 (الحالي: ${banatSum}).`,
      deltas: [0, 0, 0, 0],
      earnedSheikh: false,
      sheikhHeroIdx: null,
      cleanPlayers: [],
    };
  }
  const dinariRes = calculateCountContractDeltas(params.dinariCounts, 10, 13);
  if (!dinariRes.ok) {
    return {
      ok: false,
      error: `الديناري: ${dinariRes.error}`,
      deltas: [0, 0, 0, 0],
      earnedSheikh: false,
      sheikhHeroIdx: null,
      cleanPlayers: [],
    };
  }
  const latooshRes = calculateCountContractDeltas(params.latooshCounts, 15, 13);
  if (!latooshRes.ok) {
    return {
      ok: false,
      error: `اللطوش: ${latooshRes.error}`,
      deltas: [0, 0, 0, 0],
      earnedSheikh: false,
      sheikhHeroIdx: null,
      cleanPlayers: [],
    };
  }

  const sheikhRes = calculateSheikhDeltas({
    eaterIdx: params.sheikhEater,
    doubled: params.sheikhDoubled,
    doublerIdx: params.sheikhDoubler,
    mode: params.mode,
    selfDoubleRule: params.selfDoubleRule,
  });

  // Expand banat counts into 4 individual entries applying any optional doubles
  const banatEntries: BanatEntryInput[] = [];
  const usedDoubles = new Map<number, number[]>();
  for (const d of params.banatDoubles || []) {
    const arr = usedDoubles.get(d.eaterIdx) || [];
    arr.push(d.doublerIdx);
    usedDoubles.set(d.eaterIdx, arr);
  }
  for (let p = 0; p < 4; p++) {
    const doublers = usedDoubles.get(p) || [];
    for (let k = 0; k < params.banatCounts[p]; k++) {
      if (k < doublers.length) {
        banatEntries.push({ eaterIdx: p, doubled: true, doublerIdx: doublers[k] });
      } else {
        banatEntries.push({ eaterIdx: p, doubled: false, doublerIdx: p });
      }
    }
  }
  const banatRes = calculateBanatDeltas({
    entries: banatEntries,
    mode: params.mode,
    selfDoubleRule: params.selfDoubleRule,
  });

  const deltas: [number, number, number, number] = [
    sheikhRes.deltas[0] + banatRes.deltas[0] + dinariRes.deltas[0] + latooshRes.deltas[0],
    sheikhRes.deltas[1] + banatRes.deltas[1] + dinariRes.deltas[1] + latooshRes.deltas[1],
    sheikhRes.deltas[2] + banatRes.deltas[2] + dinariRes.deltas[2] + latooshRes.deltas[2],
    sheikhRes.deltas[3] + banatRes.deltas[3] + dinariRes.deltas[3] + latooshRes.deltas[3],
  ];

  const cleanSet = new Set<number>([...dinariRes.cleanPlayers, ...latooshRes.cleanPlayers]);
  return {
    ok: true,
    deltas,
    earnedSheikh: sheikhRes.earnedSheikhChallenge,
    sheikhHeroIdx: sheikhRes.challengePlayerIdx,
    cleanPlayers: Array.from(cleanSet),
  };
}

export function getSyrianMinBid(currentScore: number): number {
  if (currentScore >= 50) return 5;
  if (currentScore >= 40) return 4;
  if (currentScore >= 30) return 3;
  return 2;
}

export interface SyrianRoundInput {
  currentScores: [number, number, number, number];
  bids: [number, number, number, number];
  won: [boolean, boolean, boolean, boolean];
  doubled: [boolean, boolean, boolean, boolean];
  target?: number;
}

export function calculateSyrianRound(input: SyrianRoundInput): {
  ok: boolean;
  error?: string;
  deltas: [number, number, number, number];
  nextScores: [number, number, number, number];
  totalBids: number;
  winnerTeam: number | null;
  playersOver45: number[];
} {
  const { currentScores, bids, won, doubled, target = 41 } = input;
  for (let i = 0; i < 4; i++) {
    const min = getSyrianMinBid(currentScores[i]);
    if (bids[i] < min || bids[i] > 13) {
      return {
        ok: false,
        error: `اللاعب رقم ${i + 1}: أقل طلب مسموح له ${min} (حسب رصيده ${currentScores[i]}).`,
        deltas: [0, 0, 0, 0],
        nextScores: [...currentScores] as [number, number, number, number],
        totalBids: bids.reduce((a, b) => a + b, 0),
        winnerTeam: null,
        playersOver45: [],
      };
    }
  }
  const totalBids = bids[0] + bids[1] + bids[2] + bids[3];
  if (totalBids < 11) {
    return {
      ok: false,
      error: `مجموع الطلبات ${totalBids} أقل من 11 — الجولة فرطت!`,
      deltas: [0, 0, 0, 0],
      nextScores: [...currentScores] as [number, number, number, number],
      totalBids,
      winnerTeam: null,
      playersOver45: [],
    };
  }

  const deltas: [number, number, number, number] = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const mult = doubled[i] ? 2 : 1;
    if (won[i]) {
      deltas[i] = (bids[i] === 13 ? 26 : bids[i]) * mult;
    } else {
      deltas[i] = (bids[i] === 13 ? -16 : -bids[i]) * mult;
    }
  }

  const nextScores: [number, number, number, number] = [
    currentScores[0] + deltas[0],
    currentScores[1] + deltas[1],
    currentScores[2] + deltas[2],
    currentScores[3] + deltas[3],
  ];

  // Win condition: partner pair where one player >= target and partner > 0
  const team0Qualifies =
    (nextScores[0] >= target && nextScores[1] > 0) ||
    (nextScores[1] >= target && nextScores[0] > 0);
  const team1Qualifies =
    (nextScores[2] >= target && nextScores[3] > 0) ||
    (nextScores[3] >= target && nextScores[2] > 0);

  let winnerTeam: number | null = null;
  if (team0Qualifies && !team1Qualifies) winnerTeam = 0;
  else if (team1Qualifies && !team0Qualifies) winnerTeam = 1;
  else if (team0Qualifies && team1Qualifies) {
    const s0 = nextScores[0] + nextScores[1];
    const s1 = nextScores[2] + nextScores[3];
    if (s0 !== s1) winnerTeam = s0 > s1 ? 0 : 1;
  }

  const playersOver45 = nextScores
    .map((s, idx) => (s >= 45 && currentScores[idx] < 45 ? idx : -1))
    .filter((idx) => idx >= 0);

  return {
    ok: true,
    deltas,
    nextScores,
    totalBids,
    winnerTeam,
    playersOver45,
  };
}

export interface ClassicRoundInput {
  currentScores: [number, number];
  bidderTeam: 0 | 1;
  bid: number; // 7..14 (14 = kaboot)
  tricksWon: number; // 0..13
  target: 31 | 61;
  ruleMode: ClassicRuleMode;
  passBidAt50?: boolean;
}

export function calculateClassicRound(input: ClassicRoundInput): {
  ok: boolean;
  error?: string;
  deltas: [number, number];
  nextScores: [number, number];
  won: boolean;
  winnerTeam: number | null;
} {
  const { currentScores, bidderTeam, bid, tricksWon, target, ruleMode, passBidAt50 } = input;
  const oppTeam: 0 | 1 = bidderTeam === 0 ? 1 : 0;

  if (bid < 7 || bid > 14 || !Number.isInteger(bid)) {
    return {
      ok: false,
      error: 'الطلب يجب أن يكون بين 7 و 13 (أو 14 للكابوت).',
      deltas: [0, 0],
      nextScores: [...currentScores] as [number, number],
      won: false,
      winnerTeam: null,
    };
  }
  if (tricksWon < 0 || tricksWon > 13 || !Number.isInteger(tricksWon)) {
    return {
      ok: false,
      error: 'عدد الأكلات المحققة يجب أن يكون بين 0 و 13.',
      deltas: [0, 0],
      nextScores: [...currentScores] as [number, number],
      won: false,
      winnerTeam: null,
    };
  }

  if (ruleMode === 'custom50' && !passBidAt50 && currentScores[bidderTeam] >= 50 && bid < 10) {
    return {
      ok: false,
      error: 'بما أن الفريق وصل 50+ يجب أن يطلب 10 أو أكثر (أو يستخدم تمرير الطلب للخصم).',
      deltas: [0, 0],
      nextScores: [...currentScores] as [number, number],
      won: false,
      winnerTeam: null,
    };
  }

  const requiredTricks = bid === 14 ? 13 : bid;
  const won = tricksWon >= requiredTricks;
  const deltas: [number, number] = [0, 0];

  if (won) {
    const bidderPts = bid === 14 ? 26 : bid === 13 ? 16 : bid;
    deltas[bidderTeam] = bidderPts;
    if (ruleMode === 'both' && tricksWon < 13) {
      deltas[oppTeam] = 13 - tricksWon;
    }
  } else {
    const penalty = bid === 14 ? 26 : bid === 13 ? 16 : bid;
    deltas[bidderTeam] = -penalty;
    const oppTricks = 13 - tricksWon;
    deltas[oppTeam] = oppTricks === 13 ? 16 : oppTricks;
  }

  const nextScores: [number, number] = [
    currentScores[0] + deltas[0],
    currentScores[1] + deltas[1],
  ];

  let winnerTeam: number | null = null;
  if ((nextScores[0] >= target || nextScores[1] >= target) && nextScores[0] !== nextScores[1]) {
    winnerTeam = nextScores[0] > nextScores[1] ? 0 : 1;
  }

  return { ok: true, deltas, nextScores, won, winnerTeam };
}

/**
 * Safe recursive-descent arithmetic expression evaluator (replaces Function/eval).
 * Supports +, -, *, /, parentheses, decimals, and unary +/-.
 */
export function safeEvaluateExpression(raw: string): number {
  const cleaned = raw.replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  if (!cleaned) return 0;
  if (!/^[0-9+\-*/().]+$/.test(cleaned)) {
    throw new Error('عملية غير صالحة');
  }
  let pos = 0;

  function peek(): string {
    return cleaned[pos] || '';
  }

  function consume(): string {
    return cleaned[pos++] || '';
  }

  function parseExpression(): number {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parseFactor();
      if (op === '/') {
        if (right === 0) throw new Error('لا يمكن القسمة على صفر');
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseFactor(): number {
    if (peek() === '+') {
      consume();
      return parseFactor();
    }
    if (peek() === '-') {
      consume();
      return -parseFactor();
    }
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (consume() !== ')') throw new Error('أقواس غير مكتملة');
      return val;
    }
    const start = pos;
    let dots = 0;
    while (/[0-9.]/.test(peek())) {
      if (peek() === '.') dots++;
      if (dots > 1) throw new Error('رقم غير صالح');
      consume();
    }
    if (start === pos) throw new Error('صيغة غير مكتملة');
    const num = Number(cleaned.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error('قيمة غير صالحة');
    return num;
  }

  const result = parseExpression();
  if (pos !== cleaned.length || !Number.isFinite(result)) {
    throw new Error('صيغة غير مكتملة');
  }
  return Math.round(result * 1e8) / 1e8;
}

/**
 * CSV cell escaping with formula-injection neutralization (CWE-1236).
 */
export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = str.trimStart();
  const isPureNumber = /^-?\d+(\.\d+)?$/.test(trimmed);
  const safe =
    !isPureNumber && /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildArchiveCsv(
  rows: Array<{
    date: string;
    game: string;
    table: string;
    mode: string;
    participants: string;
    scores: string;
    winner: string;
    rounds: number;
    summary: string;
  }>
): string {
  const headers = ['التاريخ', 'اللعبة', 'الطاولة', 'النظام', 'المشاركون', 'النتائج', 'الفائز', 'الجولات', 'الملخص'];
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.date,
        r.game,
        r.table,
        r.mode,
        r.participants,
        r.scores,
        r.winner,
        r.rounds,
        r.summary,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return '\uFEFF' + lines.join('\n');
}

/**
 * Fixed QR v2 payload preserving teams, modes, target, ruleMode, and all 4 game scores.
 */
export function encodeQrPayloadV2(payload: QrPayloadV2): string {
  const compact = JSON.stringify({
    v: 2,
    c: payload.code,
    k: payload.pass,
    s: payload.slot === 'table2' ? 2 : 1,
    p: payload.players,
    t: payload.teams,
    tm: payload.trixMode === 'teams' ? 't' : 'i',
    cm: payload.complexMode === 'teams' ? 't' : 'i',
    ct: payload.classicTarget,
    cr: payload.classicRuleMode,
    tx: payload.tx,
    cx: payload.cx,
    sy: payload.sy,
    cl: payload.cl,
  });
  return `SHILLA2:${compact}`;
}

export function decodeQrPayload(raw: string): QrPayloadV2 | null {
  const trimmed = raw.trim();
  if (trimmed.startsWith('SHILLA2:')) {
    try {
      const obj = JSON.parse(trimmed.slice('SHILLA2:'.length));
      if (obj && obj.v === 2 && typeof obj.c === 'string' && Array.isArray(obj.p) && obj.p.length === 4) {
        return {
          v: 2,
          code: obj.c,
          pass: typeof obj.k === 'string' ? obj.k : '',
          slot: obj.s === 2 ? 'table2' : 'table1',
          players: obj.p.map((x: unknown, i: number) => String(x || `لاعب ${i + 1}`)) as [string, string, string, string],
          teams: Array.isArray(obj.t) && obj.t.length === 2
            ? [String(obj.t[0] || 'فريق أ'), String(obj.t[1] || 'فريق ب')]
            : ['فريق أ', 'فريق ب'],
          trixMode: obj.tm === 't' ? 'teams' : 'individual',
          complexMode: obj.cm === 't' ? 'teams' : 'individual',
          classicTarget: obj.ct === 61 ? 61 : 31,
          classicRuleMode:
            obj.cr === 'custom50' || obj.cr === 'both' ? obj.cr : 'official',
          tx: normalize4(obj.tx),
          cx: normalize4(obj.cx),
          sy: normalize4(obj.sy),
          cl: normalize2(obj.cl),
        };
      }
    } catch {
      return null;
    }
  }

  // Backward compatibility with legacy v1 pipe format: SHILLA|CODE|PASS|SLOT|names|tx|cx|sy|cl
  if (trimmed.startsWith('SHILLA|')) {
    const parts = trimmed.split('|');
    if (parts.length >= 9) {
      const names = parts[4].split(',').slice(0, 4);
      while (names.length < 4) names.push(`لاعب ${names.length + 1}`);
      return {
        v: 2,
        code: parts[1] || 'SHL-0000',
        pass: parts[2] || '',
        slot: parts[3] === 'table2' ? 'table2' : 'table1',
        players: names as [string, string, string, string],
        teams: ['فريق أ', 'فريق ب'],
        trixMode: 'individual',
        complexMode: 'individual',
        classicTarget: 31,
        classicRuleMode: 'official',
        tx: normalize4(parts[5].split(',').map(Number)),
        cx: normalize4(parts[6].split(',').map(Number)),
        sy: normalize4(parts[7].split(',').map(Number)),
        cl: normalize2(parts[8].split(',').map(Number)),
      };
    }
  }

  return null;
}

function normalize4(arr: unknown): [number, number, number, number] {
  if (!Array.isArray(arr)) return [0, 0, 0, 0];
  return [0, 1, 2, 3].map((i) => (Number.isFinite(Number(arr[i])) ? Number(arr[i]) : 0)) as [
    number,
    number,
    number,
    number,
  ];
}

function normalize2(arr: unknown): [number, number] {
  if (!Array.isArray(arr)) return [0, 0];
  return [0, 1].map((i) => (Number.isFinite(Number(arr[i])) ? Number(arr[i]) : 0)) as [
    number,
    number,
  ];
}

export function shuffleArray<T>(input: T[], rand: () => number = Math.random): T[] {
  const out = [...input];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function runSquadDraw(pool: string[], rand: () => number = Math.random): {
  selected: string[];
  reserve: string[];
  teams: [[string, string], [string, string]] | null;
} {
  const clean = pool.map((n) => n.trim()).filter(Boolean);
  const shuffled = shuffleArray(clean, rand);
  const selected = shuffled.slice(0, 4);
  const reserve = shuffled.slice(4);
  const teams: [[string, string], [string, string]] | null =
    selected.length === 4 ? [[selected[0], selected[1]], [selected[2], selected[3]]] : null;
  return { selected, reserve, teams };
}
