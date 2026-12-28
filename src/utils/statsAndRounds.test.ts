import test from 'node:test';
import assert from 'node:assert/strict';
import type { ArchiveRecord, HistoryEntry } from '../types/shilla';
import {
  combinePartnerDeltas,
  computeSeasonStats,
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
