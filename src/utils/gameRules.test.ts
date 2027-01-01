import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildArchiveCsv,
  calculateBanatDeltas,
  calculateClassicRound,
  calculateComplexAllDeltas,
  calculateCountContractDeltas,
  calculateSheikhDeltas,
  calculateSyrianRound,
  calculateTrixOrderDeltas,
  computeStandings,
  decodeQrPayload,
  encodeQrPayloadV2,
  escapeCsvCell,
  getDefaultKingdomOrder,
  getSyrianMinBid,
  runSquadDraw,
  safeEvaluateExpression,
  setClampedSharedCount,
} from './gameRules.ts';

test('getDefaultKingdomOrder wraps clockwise around 4 seats', () => {
  assert.deepEqual(getDefaultKingdomOrder(2), [2, 3, 0, 1]);
  assert.deepEqual(getDefaultKingdomOrder(0), [0, 1, 2, 3]);
});

test('Sheikh doubled opposite side gives -150 and +75 with challenge', () => {
  const res = calculateSheikhDeltas({
    eaterIdx: 0,
    doubled: true,
    doublerIdx: 2,
    mode: 'individual',
    selfDoubleRule: 'net',
  });
  assert.deepEqual(res.deltas, [-150, 0, 75, 0]);
  assert.equal(res.earnedSheikhChallenge, true);
  assert.equal(res.challengePlayerIdx, 2);
});

test('Sheikh doubled same side respects net vs full rule', () => {
  const net = calculateSheikhDeltas({
    eaterIdx: 0,
    doubled: true,
    doublerIdx: 1,
    mode: 'teams',
    selfDoubleRule: 'net',
  });
  assert.deepEqual(net.deltas, [-75, 0, 0, 0]);
  assert.equal(net.earnedSheikhChallenge, false);

  const full = calculateSheikhDeltas({
    eaterIdx: 0,
    doubled: true,
    doublerIdx: 1,
    mode: 'teams',
    selfDoubleRule: 'full',
  });
  assert.deepEqual(full.deltas, [-150, 0, 0, 0]);
});

test('Banat handles 4 queens with opposite double and clean player tracking', () => {
  const res = calculateBanatDeltas({
    entries: [
      { eaterIdx: 0, doubled: false, doublerIdx: 0 },
      { eaterIdx: 0, doubled: true, doublerIdx: 2 },
      { eaterIdx: 1, doubled: false, doublerIdx: 1 },
      { eaterIdx: 1, doubled: true, doublerIdx: 0 },
    ],
    mode: 'individual',
    selfDoubleRule: 'net',
  });
  assert.equal(res.ok, true);
  assert.deepEqual(res.deltas, [-50, -75, 25, 0]);
  assert.deepEqual(res.cleanPlayers, [2, 3]);
});

test('Banat doubled by same player/team under full rule takes -50 with zero +25 bonus', () => {
  const full = calculateBanatDeltas({
    entries: [
      { eaterIdx: 0, doubled: true, doublerIdx: 0 },
      { eaterIdx: 1, doubled: false, doublerIdx: 1 },
      { eaterIdx: 2, doubled: false, doublerIdx: 2 },
      { eaterIdx: 3, doubled: false, doublerIdx: 3 },
    ],
    mode: 'individual',
    selfDoubleRule: 'full',
  });
  assert.equal(full.ok, true);
  assert.deepEqual(full.deltas, [-50, -25, -25, -25]);
});

test('Dinari & Latoosh validate sum=13 and award clean players', () => {
  const bad = calculateCountContractDeltas([4, 4, 4, 0], 10, 13);
  assert.equal(bad.ok, false);

  const dinari = calculateCountContractDeltas([6, 7, 0, 0], 10, 13);
  assert.equal(dinari.ok, true);
  assert.deepEqual(dinari.deltas, [-60, -70, 0, 0]);
  assert.deepEqual(dinari.cleanPlayers, [2, 3]);

  const latoosh = calculateCountContractDeltas([5, 5, 3, 0], 15, 13);
  assert.equal(latoosh.ok, true);
  assert.deepEqual(latoosh.deltas, [-75, -75, -45, 0]);
  assert.deepEqual(latoosh.cleanPlayers, [3]);
});

test('Trix order rewards [+200, +150, +100, +50]', () => {
  const res = calculateTrixOrderDeltas([3, 1, 0, 2]);
  assert.equal(res.ok, true);
  assert.deepEqual(res.deltas, [100, 150, 50, 200]);
  assert.equal(res.firstPlayerIdx, 3);
  assert.equal(calculateTrixOrderDeltas([1, 1, 2, 3]).ok, false);
});

test('ComplexAll combines sheikh + banat + dinari + latoosh accurately', () => {
  const res = calculateComplexAllDeltas({
    sheikhEater: 0,
    sheikhDoubled: true,
    sheikhDoubler: 2,
    banatCounts: [1, 1, 1, 1],
    dinariCounts: [4, 3, 3, 3],
    latooshCounts: [4, 3, 3, 3],
    mode: 'individual',
    selfDoubleRule: 'net',
  });
  assert.equal(res.ok, true);
  assert.equal(res.earnedSheikh, true);
  // p0: -150 -25 -40 -60 = -275
  // p1: 0 -25 -30 -45 = -100
  // p2: +75 -25 -30 -45 = -25
  // p3: 0 -25 -30 -45 = -100
  assert.deepEqual(res.deltas, [-275, -100, -25, -100]);
});

test('setClampedSharedCount never lets Dinari/Latoosh exceed 13 or drop below 0', () => {
  assert.deepEqual(setClampedSharedCount([8, 4, 0, 0], 2, 5, 13), [8, 4, 1, 0]);
  assert.deepEqual(setClampedSharedCount([8, 4, 1, 0], 3, 1, 13), [8, 4, 1, 0]);
  assert.deepEqual(setClampedSharedCount([0, 4, 1, 0], 0, -2, 13), [0, 4, 1, 0]);
  assert.deepEqual(setClampedSharedCount([1, 1, 1, 1], 0, 2, 4), [1, 1, 1, 1]);
  assert.deepEqual(setClampedSharedCount([0, 1, 1, 1], 0, 2, 4), [1, 1, 1, 1]);
});

test('Syrian 41 enforces min bid thresholds, total >= 11, double x2, and partner > 0 win rule', () => {
  assert.equal(getSyrianMinBid(15), 2);
  assert.equal(getSyrianMinBid(30), 3);
  assert.equal(getSyrianMinBid(41), 4);
  assert.equal(getSyrianMinBid(55), 5);

  const fartat = calculateSyrianRound({
    currentScores: [0, 0, 0, 0],
    bids: [2, 2, 2, 2],
    won: [true, true, true, true],
    doubled: [false, false, false, false],
  });
  assert.equal(fartat.ok, false);

  const blockedWin = calculateSyrianRound({
    currentScores: [35, -4, 10, 10],
    bids: [6, 2, 2, 2],
    won: [true, false, true, true],
    doubled: [false, false, false, false],
  });
  assert.equal(blockedWin.ok, true);
  assert.equal(blockedWin.nextScores[0], 41);
  assert.equal(blockedWin.nextScores[1], -6);
  assert.equal(blockedWin.winnerTeam, null);

  const realWin = calculateSyrianRound({
    currentScores: [39, 5, 10, 10],
    bids: [3, 2, 3, 3],
    won: [true, true, true, false],
    doubled: [true, false, false, false],
  });
  assert.equal(realWin.ok, true);
  assert.equal(realWin.deltas[0], 6);
  assert.equal(realWin.nextScores[0], 45);
  assert.equal(realWin.winnerTeam, 0);
  assert.deepEqual(realWin.playersOver45, [0]);
});

test('Classic Tarneeb supports official, custom50 forced 10+, and both modes', () => {
  const blocked = calculateClassicRound({
    currentScores: [52, 20],
    bidderTeam: 0,
    bid: 8,
    tricksWon: 8,
    target: 61,
    ruleMode: 'custom50',
  });
  assert.equal(blocked.ok, false);

  const kaboot = calculateClassicRound({
    currentScores: [10, 15],
    bidderTeam: 0,
    bid: 14,
    tricksWon: 13,
    target: 31,
    ruleMode: 'official',
  });
  assert.equal(kaboot.ok, true);
  assert.deepEqual(kaboot.deltas, [26, 0]);
  assert.equal(kaboot.winnerTeam, 0);

  const bothMode = calculateClassicRound({
    currentScores: [0, 0],
    bidderTeam: 0,
    bid: 8,
    tricksWon: 9,
    target: 31,
    ruleMode: 'both',
  });
  assert.equal(bothMode.ok, true);
  assert.deepEqual(bothMode.deltas, [8, 4]);

  const loss = calculateClassicRound({
    currentScores: [0, 0],
    bidderTeam: 0,
    bid: 9,
    tricksWon: 7,
    target: 31,
    ruleMode: 'official',
  });
  assert.equal(loss.ok, true);
  assert.deepEqual(loss.deltas, [-9, 6]);
});

test('computeStandings produces tie-aware ranks', () => {
  const standings = computeStandings([100, 200, 200, 50]);
  assert.deepEqual(
    standings.map((s) => [s.index, s.rank]),
    [
      [1, 1],
      [2, 1],
      [0, 3],
      [3, 4],
    ]
  );
});

test('safeEvaluateExpression computes safely without eval/Function', () => {
  assert.equal(safeEvaluateExpression('25+15*2'), 55);
  assert.equal(safeEvaluateExpression('(25+15)*2÷4'), 20);
  assert.equal(safeEvaluateExpression('-5+12.5'), 7.5);
  assert.throws(() => safeEvaluateExpression('10/0'));
  assert.throws(() => safeEvaluateExpression('alert(1)'));
});

test('escapeCsvCell prevents spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(escapeCsvCell('-75'), `"-75"`);
  const csv = buildArchiveCsv([
    {
      date: '2026-12-25',
      game: 'تركس',
      table: 'طاولة 1',
      mode: 'فردي',
      participants: 'أحمد، خالد',
      scores: '100 | -50',
      winner: 'أحمد',
      rounds: 5,
      summary: 'تجربة',
    },
  ]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('تركس'));
});

test('QR v2 payload round-trips full room settings and scores, and still reads legacy v1', () => {
  const encoded = encodeQrPayloadV2({
    v: 2,
    code: 'SHL-7788',
    pass: '1234',
    slot: 'table2',
    players: ['أحمد', 'خالد', 'عمر', 'يوسف'],
    teams: ['النسور', 'الصقور'],
    trixMode: 'teams',
    complexMode: 'individual',
    classicTarget: 61,
    classicRuleMode: 'custom50',
    tx: [100, -50, 75, -125],
    cx: [200, -100, 0, -100],
    sy: [12, 18, 9, 4],
    cl: [52, 41],
  });
  const decoded = decodeQrPayload(encoded);
  assert.ok(decoded);
  assert.equal(decoded.code, 'SHL-7788');
  assert.equal(decoded.slot, 'table2');
  assert.deepEqual(decoded.teams, ['النسور', 'الصقور']);
  assert.equal(decoded.trixMode, 'teams');
  assert.equal(decoded.classicTarget, 61);
  assert.equal(decoded.classicRuleMode, 'custom50');
  assert.deepEqual(decoded.tx, [100, -50, 75, -125]);

  const legacy = decodeQrPayload(
    'SHILLA|SHL-1111|abc|table1|أ,ب,ج,د|1,2,3,4|5,6,7,8|9,10,11,12|20,15'
  );
  assert.ok(legacy);
  assert.equal(legacy.code, 'SHL-1111');
  assert.deepEqual(legacy.cl, [20, 15]);
});

test('runSquadDraw splits 4..8 players into 4 active + reserve + 2 teams', () => {
  const res = runSquadDraw(['أ', 'ب', 'ج', 'د', 'هـ', 'و'], () => 0.1);
  assert.equal(res.selected.length, 4);
  assert.equal(res.reserve.length, 2);
  assert.ok(res.teams);
});
