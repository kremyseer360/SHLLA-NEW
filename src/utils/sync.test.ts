import assert from 'node:assert/strict';
import test from 'node:test';
import { decryptSnapshot, encryptSnapshot, getTopicName } from './sync.ts';
import type { RemoteRoomSnapshot } from '../types/shilla.ts';

const sample: RemoteRoomSnapshot = {
  clientId: 'cli_test_1',
  sender: 'أحمد',
  slot: 'table1',
  sentAt: 1735140000000,
  players: ['أحمد', 'خالد', 'عمر', 'يوسف'],
  teams: ['فريق أ', 'فريق ب'],
  tx: [-150, 0, 75, 0],
  cx: [0, 0, 0, 0],
  sy: [12, 8, 5, 10],
  cl: [18, 12],
  trixMode: 'individual',
  complexMode: 'teams',
  classicTarget: 31,
  classicRuleMode: 'custom50',
  summary: 'تركس (-150/0/75/0)',
};

test('getTopicName normalizes room codes safely', () => {
  assert.equal(getTopicName('shl-1234!@#'), 'shilla_plus_v17_SHL-1234');
  assert.equal(getTopicName('   '), 'shilla_plus_v17_DEFAULT');
});

test('encryptSnapshot and decryptSnapshot round-trip E2E AES-GCM cleanly', async () => {
  const cipher = await encryptSnapshot(sample, 'SHL-7788', 'secret-99');
  assert.ok(cipher.startsWith('SHLENC1:'));
  assert.ok(cipher.length < 4096, 'Encrypted payload must fit ntfy inline message limit');

  const decoded = await decryptSnapshot(cipher, 'shl-7788', 'secret-99');
  assert.deepEqual(decoded, sample);
});

test('decryptSnapshot rejects wrong password, wrong code, and corrupted ciphertext', async () => {
  const cipher = await encryptSnapshot(sample, 'SHL-7788', 'secret-99');
  assert.equal(await decryptSnapshot(cipher, 'SHL-7788', 'wrong-pass'), null);
  assert.equal(await decryptSnapshot(cipher, 'SHL-0000', 'secret-99'), null);
  assert.equal(await decryptSnapshot('SHLENC1:corrupt!!!', 'SHL-7788', 'secret-99'), null);
  assert.equal(await decryptSnapshot('plaintext message', 'SHL-7788', 'secret-99'), null);
});
