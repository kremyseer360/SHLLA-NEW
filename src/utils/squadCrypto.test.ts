import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSquadInviteFragment,
  buildSquadInviteUrl,
  decryptJsonWithKey,
  deriveSquadCredentials,
  deriveSquadId,
  encryptJsonWithKey,
  formatSquadBadgeCode,
  importVaultKeyBase64,
  normalizeSquadName,
  parseSquadInviteInput,
  sanitizeRecordDocId,
  validateSquadInputs,
} from './squadCrypto';

describe('squadCrypto', () => {
  it('normalizes Arabic and Latin squad names consistently', () => {
    assert.equal(normalizeSquadName('  شَلّة   الشباب  '), 'شله الشباب');
    assert.equal(normalizeSquadName('أحمد وإخوانه'), 'احمد واخوانه');
    assert.equal(normalizeSquadName('Al-Shilla  Club'), 'al-shilla club');
    assert.equal(normalizeSquadName('مقهى  موسى'), 'مقهي موسي');
  });

  it('validates squad name and password boundaries', () => {
    assert.equal(validateSquadInputs('ا', '123456').ok, false);
    assert.equal(validateSquadInputs('شلة السهرة', '12345').ok, false);
    const valid = validateSquadInputs('  شلة السهرة  ', 'secret123');
    assert.equal(valid.ok, true);
    if (valid.ok) {
      assert.equal(valid.cleanName, 'شلة السهرة');
      assert.equal(valid.normalizedName, 'شله السهره');
    }
  });

  it('derives stable Firestore-safe squadId across equivalent Arabic spellings', async () => {
    const id1 = await deriveSquadId('شلة الشباب');
    const id2 = await deriveSquadId('  شَلّه   الشباب ');
    const id3 = await deriveSquadId('شلة ثانية');
    assert.equal(id1, id2);
    assert.notEqual(id1, id3);
    assert.match(id1, /^sq_[a-f0-9]{32}$/);
    assert.match(formatSquadBadgeCode(id1), /^SQ-[A-F0-9]{6}$/);
  });

  it('derives separate authPass, vaultKey, and verifierHash and never exposes raw password', async () => {
    const rawPass = 'MyUltraSecret99!';
    const creds = await deriveSquadCredentials('شلة أبو علي', rawPass, 5000);
    const sameCreds = await deriveSquadCredentials('شله ابو علي', rawPass, 5000);
    const wrongCreds = await deriveSquadCredentials('شلة أبو علي', 'WrongPassword99!', 5000);

    assert.equal(creds.squadId, sameCreds.squadId);
    assert.equal(creds.authPass, sameCreds.authPass);
    assert.equal(creds.verifierHash, sameCreds.verifierHash);
    assert.equal(creds.vaultKeyB64, sameCreds.vaultKeyB64);

    assert.equal(creds.authPass.includes(rawPass), false);
    assert.equal(creds.verifierHash.includes(rawPass), false);
    assert.notEqual(creds.authPass, wrongCreds.authPass);
    assert.notEqual(creds.verifierHash, wrongCreds.verifierHash);
    assert.notEqual(creds.vaultKeyB64, wrongCreds.vaultKeyB64);
  });

  it('round-trips AES-GCM encryption and rejects wrong password decryption', async () => {
    const right = await deriveSquadCredentials('شلة القهوة', 'coffee2026', 5000);
    const wrong = await deriveSquadCredentials('شلة القهوة', 'wrongpass2026', 5000);
    const sample = { squadName: 'شلة القهوة', scores: [120, -45, 80, -155], player: 'كريم' };

    const envelope = await encryptJsonWithKey(right.vaultKey, sample);
    assert.equal(envelope.v, 1);
    assert.equal(JSON.stringify(envelope).includes('كريم'), false);

    const decrypted = await decryptJsonWithKey<typeof sample>(right.vaultKey, envelope);
    assert.deepEqual(decrypted, sample);

    const reimported = await importVaultKeyBase64(right.vaultKeyB64);
    const decryptedAfterReload = await decryptJsonWithKey<typeof sample>(reimported, envelope);
    assert.deepEqual(decryptedAfterReload, sample);

    const rejected = await decryptJsonWithKey(wrong.vaultKey, envelope);
    assert.equal(rejected, null);
  });

  it('builds and parses QR invite URLs with fragment-only secrets', () => {
    const fullUrl = buildSquadInviteUrl(
      'https://kremyseer360.github.io',
      '/shilla-plus/',
      'شلة الخميس',
      'thursday99',
    );
    assert.ok(fullUrl.includes('/shilla-plus/?join=1#shilla_invite='));
    assert.equal(fullUrl.split('#')[0].includes('thursday99'), false);

    const parsedFull = parseSquadInviteInput(fullUrl);
    assert.deepEqual(parsedFull, { v: 2, n: 'شلة الخميس', p: 'thursday99' });

    const nameOnlyFrag = buildSquadInviteFragment('شلة الخميس');
    const parsedNameOnly = parseSquadInviteInput(nameOnlyFrag);
    assert.deepEqual(parsedNameOnly, { v: 2, n: 'شلة الخميس' });

    const viewerUrl = buildSquadInviteUrl(
      'https://kremyseer360.github.io',
      '/shilla-plus/',
      'شلة الخميس',
      'thursday99',
      'viewer',
    );
    assert.deepEqual(parseSquadInviteInput(viewerUrl), {
      v: 2,
      n: 'شلة الخميس',
      p: 'thursday99',
      r: 'viewer',
    });

    assert.equal(parseSquadInviteInput('https://example.com/?foo=bar'), null);
    assert.equal(parseSquadInviteInput('#shilla_invite=not-valid-base64!!!'), null);
  });

  it('sanitizes record document IDs for Firestore paths', () => {
    assert.match(sanitizeRecordDocId('match/2026:12#1?x=y'), /^[a-zA-Z0-9_-]+$/);
    assert.equal(sanitizeRecordDocId('', 'arch').startsWith('arch_'), true);
  });
});
