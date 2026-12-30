import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNightSummary,
  calculateBalootRound,
  computeFreeStandings,
  computeWheelSpin,
  DEFAULT_PUNISHMENTS,
  formatNightSummaryText,
  pickFreeWinner,
} from './newGames';
import type { ArchiveRecord } from '../types/shilla';

test('Baloot sun normal scoring adds points and detects winner at 152', () => {
  const res = calculateBalootRound({
    currentScores: [140, 110],
    mode: 'sun',
    buyerTeam: 0,
    mult: 'normal',
    kaboot: false,
    ptsA: 16,
    ptsB: 10,
    projA: 0,
    projB: 0,
  });
  assert.equal(res.ok, true);
  assert.deepEqual(res.deltas, [16, 10]);
  assert.deepEqual(res.nextScores, [156, 120]);
  assert.equal(res.winnerTeam, 0);
});

test('Baloot doubled round awards full multiplied pot to higher team', () => {
  const res = calculateBalootRound({
    currentScores: [0, 0],
    mode: 'hokm',
    buyerTeam: 0,
    mult: 'double',
    kaboot: false,
    ptsA: 6,
    ptsB: 10,
    projA: 0,
    projB: 2,
  });
  assert.equal(res.ok, true);
  // pot = (6 + 10) * 2 + 2 = 34 to team B
  assert.deepEqual(res.deltas, [0, 34]);
  assert.equal(res.winnerTeam, null);
});

test('Baloot kaboot in Sun awards 44 points and Gahwa wins immediately', () => {
  const kaboot = calculateBalootRound({
    currentScores: [20, 10],
    mode: 'sun',
    buyerTeam: 0,
    mult: 'normal',
    kaboot: true,
    ptsA: 0,
    ptsB: 0,
    projA: 4,
    projB: 0,
  });
  assert.equal(kaboot.ok, true);
  assert.deepEqual(kaboot.deltas, [48, 0]);

  const gahwa = calculateBalootRound({
    currentScores: [10, 80],
    mode: 'hokm',
    buyerTeam: 0,
    mult: 'gahwa',
    kaboot: false,
    ptsA: 1,
    ptsB: 0,
    projA: 0,
    projB: 0,
  });
  assert.equal(gahwa.ok, true);
  assert.equal(gahwa.winnerTeam, 0);
});

test('Free counter standings support both high and low win rules and targets', () => {
  const high = computeFreeStandings(['أحمد', 'خالد', 'عمر'], [20, 45, 10], 'high');
  assert.equal(high[0].name, 'خالد');
  assert.equal(high[2].name, 'عمر');

  const low = computeFreeStandings(['أحمد', 'خالد', 'عمر'], [20, 45, 10], 'low');
  assert.equal(low[0].name, 'عمر');

  assert.equal(pickFreeWinner(['أحمد', 'خالد'], [30, 52], 'high', 50), 'خالد');
  assert.equal(pickFreeWinner(['أحمد', 'خالد'], [30, 40], 'high', 50), null);
});

test('Punishment wheel spin lands accurately on selected segment center', () => {
  const count = DEFAULT_PUNISHMENTS.length;
  const { winnerIndex, nextAngle } = computeWheelSpin(120, count, 0.35, 5);
  assert.equal(winnerIndex, Math.floor(0.35 * count));
  assert.ok(nextAngle > 120 + 4 * 360);
  const seg = 360 / count;
  const expectedOffset = (360 - (winnerIndex + 0.5) * seg + 360) % 360;
  const actualOffset = ((nextAngle % 360) + 360) % 360;
  assert.ok(Math.abs(actualOffset - expectedOffset) < 0.001);
});

test('Night summary computes MVP, victim, top game, and WhatsApp text', () => {
  const now = new Date('2026-12-30T22:00:00Z').getTime();
  const archive: ArchiveRecord[] = [
    {
      id: '1',
      game: 'trix',
      table: 'table1',
      date: now - 30 * 60 * 1000,
      title: 'مباراة 1',
      modeLabel: 'فردي',
      participants: ['أحمد', 'خالد', 'عمر', 'يوسف'],
      scores: [400, 120, 50, -150],
      winnerName: 'أحمد',
      rounds: 20,
      summary: '',
    },
    {
      id: '2',
      game: 'trix',
      table: 'table1',
      date: now - 15 * 60 * 1000,
      title: 'مباراة 2',
      modeLabel: 'فردي',
      participants: ['أحمد', 'خالد', 'عمر', 'يوسف'],
      scores: [300, 100, -50, -200],
      winnerName: 'أحمد',
      rounds: 20,
      summary: '',
    },
    {
      id: '3',
      game: 'baloot',
      table: 'table1',
      date: now - 10 * 24 * 60 * 60 * 1000,
      title: 'قديمة',
      modeLabel: '152',
      participants: ['لنا', 'لهم'],
      scores: [155, 80],
      winnerName: 'لنا',
      rounds: 9,
      summary: '',
    },
  ];

  const today = buildNightSummary(archive, 'last24h', now);
  assert.equal(today.totalMatches, 2);
  assert.equal(today.totalRounds, 40);
  assert.equal(today.mvp?.name, 'أحمد');
  assert.equal(today.mvp?.wins, 2);
  assert.equal(today.victim?.name, 'يوسف');
  assert.equal(today.victim?.losses, 2);
  assert.equal(today.topGame?.key, 'trix');

  const text = formatNightSummaryText(today, 'شلة السهرة');
  assert.ok(text.includes('أحمد'));
  assert.ok(text.includes('يوسف'));
  assert.ok(text.includes('تركس عادي'));
});
