import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAutoTeamLabel,
  isAutoTeamLabel,
  syncAutoTeamNames,
  syncBalootTeams,
  syncFreeCounterPlayers,
} from './nameSync';

test('isAutoTeamLabel detects auto-generated team labels and leaves custom names alone', () => {
  assert.equal(isAutoTeamLabel('فريق أ (أحمد وخالد)', 0), true);
  assert.equal(isAutoTeamLabel('فريق ب (عمر ويوسف)', 1), true);
  assert.equal(isAutoTeamLabel('النسور', 0), false);
  assert.equal(isAutoTeamLabel('لنا', 0), false);
});

test('syncAutoTeamNames updates auto labels on player rename while preserving custom team names', () => {
  assert.deepEqual(
    syncAutoTeamNames(
      ['كريم', 'غيث', 'علي', 'حسن'],
      ['فريق أ (أحمد وخالد)', 'فريق ب (عمر ويوسف)'],
      ['أحمد', 'خالد', 'عمر', 'يوسف'],
    ),
    [buildAutoTeamLabel('كريم', 'غيث', 0), buildAutoTeamLabel('علي', 'حسن', 1)],
  );

  assert.deepEqual(
    syncAutoTeamNames(
      ['كريم', 'غيث', 'علي', 'حسن'],
      ['الصقور', 'فريق ب (عمر ويوسف)'],
      ['أحمد', 'خالد', 'عمر', 'يوسف'],
    ),
    ['الصقور', 'فريق ب (علي وحسن)'],
  );
});

test('syncFreeCounterPlayers updates default/previous table slots while preserving extra players', () => {
  assert.deepEqual(
    syncFreeCounterPlayers(
      ['أحمد', 'خالد', 'عمر', 'يوسف', 'مازن'],
      ['أحمد', 'خالد', 'عمر', 'يوسف'],
      ['كريم', 'غيث', 'علي', 'حسن'],
    ),
    ['كريم', 'غيث', 'علي', 'حسن', 'مازن'],
  );

  assert.deepEqual(
    syncFreeCounterPlayers(
      ['كريم', 'سامي', 'علي', 'حسن'],
      ['كريم', 'غيث', 'علي', 'حسن'],
      ['يزن', 'غيث', 'علي', 'حسن'],
    ),
    ['يزن', 'سامي', 'علي', 'حسن'],
  );
});

test('syncBalootTeams keeps traditional لنا/لهم unless user enters custom team names', () => {
  assert.deepEqual(
    syncBalootTeams(
      ['لنا', 'لهم'],
      ['فريق أ (أحمد وخالد)', 'فريق ب (عمر ويوسف)'],
      ['فريق أ (كريم وغيث)', 'فريق ب (علي وحسن)'],
    ),
    ['لنا', 'لهم'],
  );

  assert.deepEqual(
    syncBalootTeams(
      ['لنا', 'لهم'],
      ['فريق أ (أحمد وخالد)', 'فريق ب (عمر ويوسف)'],
      ['الشباب', 'الخصم'],
    ),
    ['الشباب', 'الخصم'],
  );
});
