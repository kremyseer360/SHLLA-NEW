import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAccountBundle,
  createUserAccount,
  decryptAccountBundle,
  encryptAccountBundle,
  normalizeSyncCode,
  parseAccountBundle,
  sanitizeHandle,
  validateAccountDraft,
} from './accounts';
import { createInitialAppState } from '../types/shilla';

test('validateAccountDraft enforces name and optional passphrase length', () => {
  assert.equal(validateAccountDraft({ name: 'أ' }).ok, false);
  assert.equal(validateAccountDraft({ name: 'أحمد' }).ok, true);
  assert.equal(validateAccountDraft({ name: 'أحمد', syncPass: '12' }).ok, false);
  assert.equal(validateAccountDraft({ name: 'أحمد', syncPass: '1234' }).ok, true);
});

test('sanitizeHandle strips @ and spaces while keeping Arabic/English letters', () => {
  assert.equal(sanitizeHandle('@Abu Khaled!'), 'abukhaled');
  assert.equal(sanitizeHandle('  أحمد_99 '), 'أحمد_99');
  assert.equal(normalizeSyncCode(' acc-a1234 '), 'ACC-A1234');
});

test('account encrypted bundle round-trips via AES-GCM and rejects wrong passphrase', async () => {
  const account = createUserAccount({
    name: 'كريم',
    handle: 'kareem',
    avatar: 'crown',
    syncPass: '9876',
    syncCode: 'ACC-K4421',
  });
  const state = createInitialAppState();
  state.tables.table1.players = ['كريم', 'خالد', 'عمر', 'يوسف'];

  const bundle = buildAccountBundle(account, state);
  assert.equal('syncPass' in bundle.account, false);
  assert.equal(parseAccountBundle(bundle)?.account.name, 'كريم');

  const cipher = await encryptAccountBundle(bundle, account.syncCode, '9876');
  assert.ok(cipher.startsWith('SHLACC1:'));

  const decrypted = await decryptAccountBundle(cipher, account.syncCode, '9876');
  assert.ok(decrypted);
  assert.equal(decrypted.account.syncCode, 'ACC-K4421');
  assert.equal(decrypted.state.tables.table1.players[0], 'كريم');

  const wrong = await decryptAccountBundle(cipher, account.syncCode, '0000');
  assert.equal(wrong, null);
});
