import test from 'node:test';
import assert from 'node:assert/strict';
import type { ArchiveRecord, HistoryEntry } from '../types/shilla';
import {
  buildHistoryKingdomGroups,
  combinePartnerDeltas,
  computeKingdomSummary,
  computeSeasonStats,
  computeSessionAwards,
  deleteHistoryEntry,
  editHistoryEntry,
  evaluateClassicWinner,
  evaluateSyrianWinner,
  getDealerIndex,
  recomputeScoresFromHistory,
} from './statsAndRounds';

const sampleHistory: HistoryEntry[] = [
  { id: 'r1', timestamp: 1, label: 'شيخ الكبة', deltas: [-75, 0, 0, 0], snapshot: null },
  { id: 'r2', timestamp: 2, label: 'التركس', deltas: [200, 150, 100, 50], snapshot: null },
  { id: 'r3', timestamp: 3, label: 'الديناري', deltas: [-30, -40, -20, -40], snapshot: null },
];

test('combinePartnerDeltas sums each partnership pair accurately', () => {
  assert.deepEqual(combinePartnerDeltas([200, 150, 100, 50]), [350, 150]);
  assert.deepEqual(combinePartnerDeltas([-75, 0, 75, -25]), [-75, 50]);
  assert.deepEqual(combinePartnerDeltas([-30, -40, -20, -40]), [-70, -60]);
});

test('getDealerIndex rotates cleanly across 4 seats', () => {
  assert.equal(getDealerIndex(0, 4), 0);
  assert.equal(getDealerIndex(1, 4), 1);
  assert.equal(getDealerIndex(3, 4), 3);
  assert.equal(getDealerIndex(4, 4), 0);
  assert.equal(getDealerIndex(5, 4, 2), 3);
});

test('recomputeScoresFromHistory sums deltas accurately', () => {
  assert.deepEqual(recomputeScoresFromHistory(sampleHistory, 4), [95, 110, 80, 10]);
  assert.deepEqual(recomputeScoresFromHistory([], 2), [0, 0]);
});

test('editHistoryEntry updates round deltas and recalculates totals', () => {
  const res = editHistoryEntry(sampleHistory, 'r1', [-150, 75, 0, 0], 4, 'دبل');
  assert.equal(res.history[0].note, 'دبل');
  assert.deepEqual(res.history[0].deltas, [-150, 75, 0, 0]);
  assert.deepEqual(res.scores, [20, 185, 80, 10]);
});

test('deleteHistoryEntry removes target round and recalculates totals', () => {
  const res = deleteHistoryEntry(sampleHistory, 'r2', 4);
  assert.equal(res.history.length, 2);
  assert.equal(res.removed?.id, 'r2');
  assert.deepEqual(res.scores, [-105, -40, -20, -40]);
});

test('evaluateClassicWinner and evaluateSyrianWinner recompute winners', () => {
  assert.equal(evaluateClassicWinner([32, 20], 31), 0);
  assert.equal(evaluateClassicWinner([20, 25], 31), null);
  assert.equal(evaluateSyrianWinner([42, 5, 10, 12], 41), 0);
  assert.equal(evaluateSyrianWinner([42, -3, 10, 12], 41), null);
});

test('computeSeasonStats ranks champions and finds highest score & favorite game', () => {
  const archive: ArchiveRecord[] = [
    {
      id: 'a1',
      game: 'trix',
      table: 'table1',
      date: 100,
      title: 'أحمد يتصدر التركس',
      modeLabel: 'فردي',
      participants: ['أحمد', 'خالد', 'عمر', 'يوسف'],
      scores: [320, 150, -50, 80],
      winnerName: 'أحمد',
      rounds: 20,
      summary: '',
    },
    {
      id: 'a2',
      game: 'trix',
      table: 'table1',
      date: 200,
      title: 'أحمد يتصدر التركس',
      modeLabel: 'فردي',
      participants: ['أحمد', 'خالد', 'عمر', 'يوسف'],
      scores: [400, 120, 90, -10],
      winnerName: 'أحمد',
      rounds: 20,
      summary: '',
    },
    {
      id: 'a3',
      game: 'syrian',
      table: 'table2',
      date: 300,
      title: 'خالد يتصدر السوري 41',
      modeLabel: 'شراكة 41',
      participants: ['أحمد', 'خالد', 'عمر', 'يوسف'],
      scores: [20, 44, 10, 18],
      winnerName: 'خالد',
      rounds: 7,
      summary: '',
    },
  ];

  const stats = computeSeasonStats(archive);
  assert.equal(stats.totalMatches, 3);
  assert.equal(stats.totalRounds, 47);
  assert.equal(stats.topChampion?.name, 'أحمد');
  assert.equal(stats.topChampion?.wins, 2);
  assert.equal(stats.highestScoreRecord?.player, 'أحمد');
  assert.equal(stats.highestScoreRecord?.score, 400);
  assert.equal(stats.mostPlayedGame?.game, 'trix');
  assert.equal(stats.mostPlayedGame?.count, 2);
  assert.equal(stats.leaderboard[1].name, 'خالد');
  assert.equal(stats.leaderboard[1].wins, 1);
  assert.equal(stats.recentScores.length, 3);
});

test('buildHistoryKingdomGroups creates clean transition dividers and ignores missing metadata', () => {
  const players = ['أحمد', 'خالد', 'عمر', 'يوسف'];
  const nonKingdom = buildHistoryKingdomGroups(sampleHistory, players);
  assert.equal(nonKingdom.length, 1);
  assert.equal(nonKingdom[0].ownerName, undefined);
  assert.equal(nonKingdom[0].entries.length, 3);

  const trixHistory: HistoryEntry[] = [
    { id: 't1', timestamp: 1, label: 'شيخ الكبة', kingdomIndex: 0, kingdomOwner: 0, deltas: [-75, 0, 0, 0], snapshot: null },
    { id: 't2', timestamp: 2, label: 'تعديل يدوي', isAdjust: true, deltas: [0, 0, 0, 0], snapshot: null },
    { id: 't3', timestamp: 3, label: 'الديناري', kingdomIndex: 0, kingdomOwner: 0, deltas: [-30, -40, -20, -40], snapshot: null },
    { id: 't4', timestamp: 4, label: 'البنات', kingdomIndex: 1, kingdomOwner: 1, deltas: [-25, -25, -25, -25], snapshot: null },
    { id: 't5', timestamp: 5, label: 'التركس', kingdomIndex: 1, kingdomOwner: 1, deltas: [200, 150, 100, 50], snapshot: null },
  ];

  const groups = buildHistoryKingdomGroups(trixHistory, players);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].ownerName, 'أحمد');
  assert.equal(groups[0].prevOwnerName, undefined);
  assert.equal(groups[0].roundCount, 3);
  assert.equal(groups[1].ownerName, 'خالد');
  assert.equal(groups[1].prevOwnerName, 'أحمد');
  assert.equal(groups[1].roundCount, 2);
  assert.deepEqual(buildHistoryKingdomGroups([], players), []);
});

test('computeKingdomSummary and computeSessionAwards compute accurate stars and titles', () => {
  const players = ['أحمد', 'خالد', 'عمر', 'يوسف'];
  const hist: HistoryEntry[] = [
    { id: 'c1', timestamp: 1, label: 'شيخ الكبة', contract: 'sheikh', kingdomIndex: 0, kingdomOwner: 0, deltas: [-150, 75, 0, 0], snapshot: null },
    { id: 'c2', timestamp: 2, label: 'التركس', contract: 'trix', kingdomIndex: 0, kingdomOwner: 0, deltas: [50, 200, 150, 100], snapshot: null },
  ];
  const sum = computeKingdomSummary(hist, 0, 0, players, 'individual', undefined, 1);
  assert.ok(sum);
  assert.equal(sum.ownerName, 'أحمد');
  assert.equal(sum.nextOwnerName, 'خالد');
  assert.equal(sum.starName, 'خالد');
  assert.equal(sum.starDelta, 275);
  assert.equal(sum.heaviestName, 'أحمد');
  assert.equal(sum.heaviestDelta, -100);

  const awards = computeSessionAwards(hist, players, [-100, 275, 150, 100]);
  assert.equal(awards.find((a) => a.id === 'champion')?.playerName, 'خالد');
  assert.equal(awards.find((a) => a.id === 'trix_king')?.playerName, 'خالد');
  assert.equal(awards.find((a) => a.id === 'heaviest_round')?.playerName, 'أحمد');
  assert.equal(computeKingdomSummary([], 0, 0, players), null);
});


