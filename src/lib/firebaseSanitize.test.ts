import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialAppState } from '../types/shilla.ts';
import {
  hydrateStateFromSnapshot,
  sanitizeProfileForFirestore,
  sanitizeSnapshotForFirestore,
  stripUndefined,
} from './firebaseSanitize.ts';

test('stripUndefined recursively removes undefined keys while keeping null and numbers', () => {
  const cleaned = stripUndefined({
    a: 1,
    b: undefined,
    c: null,
    nested: { x: 'ok', y: undefined },
    list: [{ k: 1, u: undefined }],
  });
  assert.deepEqual(cleaned, {
    a: 1,
    c: null,
    nested: { x: 'ok' },
    list: [{ k: 1 }],
  });
});

test('sanitizeProfileForFirestore enforces blueprint length and regex constraints', () => {
  const profile = sanitizeProfileForFirestore({
    ownerId: 'uid_abc123',
    displayName: 'ك'.repeat(60),
    handle: 'bad @handle!!',
    avatar: 'crown',
    syncCode: 'acc-99$$ab',
  });
  assert.equal(profile.displayName.length, 40);
  assert.equal(profile.handle, 'badhandle');
  assert.match(profile.syncCode, /^[A-Z0-9-]+$/);
});

test('sanitizeSnapshotForFirestore bounds arrays, strips room passphrase, and round-trips via hydrate', () => {
  const state = createInitialAppState();
  state.sync.squadPass = 'SECRET_PASS';
  state.archive = Array.from({ length: 260 }, (_, i) => ({
    id: `m_${i}`,
    game: 'trix',
    table: 'table1',
    date: Date.now(),
    title: 'جولة',
    modeLabel: 'فردي',
    participants: ['أ', 'ب', 'ج', 'د'],
    scores: [100, 0, -50, -50],
    winnerName: 'أ',
    rounds: 1,
    summary: 'ملخص',
  }));
  const payload = sanitizeSnapshotForFirestore('uid_123', state);
  assert.equal(payload.archive.length, 200);
  assert.equal('squadPass' in payload.sync, false);
  const hydrated = hydrateStateFromSnapshot(createInitialAppState(), payload as unknown as Record<string, unknown>);
  assert.equal(hydrated.archive.length, 200);
  assert.equal(hydrated.tables.table1.players[0], state.tables.table1.players[0]);
});

import {
  computeStateSyncFingerprint,
  generateSquadShareCode,
  hydrateStateFromSharedSquad,
  isValidSquadShareCode,
  normalizeSquadShareCode,
  sanitizeSharedSquadForFirestore,
} from './firebaseSanitize.ts';

test('generateSquadShareCode and normalizeSquadShareCode produce valid Firestore document IDs', () => {
  const code = generateSquadShareCode();
  assert.equal(isValidSquadShareCode(code), true);
  assert.equal(normalizeSquadShareCode('shl 7421ab'), 'SHL-7421AB');
  assert.equal(normalizeSquadShareCode('  shl-abc999 '), 'SHL-ABC999');
  assert.equal(isValidSquadShareCode('bad'), false);
});

test('sanitizeSharedSquadForFirestore caps members at 10 and round-trips state accurately', () => {
  const state = createInitialAppState();
  state.sync.squadName = 'شلة الوناسة';
  state.tables.table1.players = ['كريم', 'سامي', 'يزن', 'رامي'];
  const members = Array.from({ length: 15 }, (_, i) => `u_${i}`);
  const payload = sanitizeSharedSquadForFirestore('owner_1', members, 'كريم', state);
  assert.equal(payload.memberUids.length, 10);
  assert.equal(payload.memberUids[0], 'owner_1');
  const hydrated = hydrateStateFromSharedSquad(createInitialAppState(), payload as unknown as Record<string, unknown>);
  assert.equal(hydrated.sync.squadName, 'شلة الوناسة');
  assert.equal(hydrated.tables.table1.players[0], 'كريم');
  assert.equal(computeStateSyncFingerprint(state) === computeStateSyncFingerprint(state), true);
});

