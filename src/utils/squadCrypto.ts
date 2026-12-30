/**
 * End-to-end client-side cryptography and invite helpers for Shilla Plus Squad Accounts.
 * Works identically in browsers (Safari / Chrome / Android WebView) and Node 20+ (node:test).
 *
 * Security design:
 * - The user's raw password is NEVER stored in Firestore or localStorage and is NOT sent
 *   directly to Firebase Auth.
 * - Three domain-separated outputs are derived via PBKDF2 (SHA-256, 120,000 iterations):
 *     1. authPass      -> synthetic credential sent to Firebase Email/Password Auth
 *     2. vaultKey      -> AES-GCM 256-bit key encrypting all squad payloads client-side
 *     3. verifierHash  -> SHA-256 hex digest stored in Firestore for integrity checks
 */

export interface EncryptedEnvelope {
  v: 1;
  iv: string;
  ct: string;
}

export interface SquadCredentials {
  normalizedName: string;
  squadId: string;
  authEmail: string;
  authPass: string;
  verifierHash: string;
  vaultKey: CryptoKey;
  vaultKeyB64: string;
}

export interface SquadInvitePayload {
  v: 2;
  /** Original display name of the squad */
  n: string;
  /** Optional raw password when user chooses "instant join" QR mode */
  p?: string;
  /** Optional invite role: 'editor' (scorekeeper) or 'viewer' (read-only watcher) */
  r?: 'editor' | 'viewer';
}

const PBKDF2_ITERATIONS = 120_000;
const INVITE_FRAGMENT_KEY = 'shilla_invite=';

function getSubtle(): SubtleCrypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle) {
    throw new Error('Web Crypto API is unavailable in this environment');
  }
  return cryptoObj.subtle;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, i + chunk);
    bin += String.fromCharCode(...slice);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const normalized = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return base64ToBytes(normalized + '='.repeat(padLen));
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/**
 * Normalizes Arabic & Latin squad names so small spacing/hamza/case differences
 * resolve deterministically to the same squad vault.
 */
export function normalizeSquadName(raw: string): string {
  return raw
    .normalize('NFKC')
    .trim()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip Arabic diacritics & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function validateSquadInputs(
  squadName: string,
  password: string,
): { ok: true; cleanName: string; normalizedName: string } | { ok: false; error: string } {
  const cleanName = squadName.trim().replace(/\s+/g, ' ');
  const normalizedName = normalizeSquadName(cleanName);
  if (normalizedName.length < 2) {
    return { ok: false, error: 'اكتب اسم الشلة (حرفين على الأقل).' };
  }
  if (cleanName.length > 40) {
    return { ok: false, error: 'اسم الشلة طويل جداً (الحد الأقصى 40 حرفاً).' };
  }
  if (password.length < 6) {
    return { ok: false, error: 'كلمة السر يجب أن تكون 6 أحرف أو أرقام على الأقل لحماية الشلة.' };
  }
  if (password.length > 128) {
    return { ok: false, error: 'كلمة السر طويلة جداً.' };
  }
  return { ok: true, cleanName, normalizedName };
}

export async function sha256Hex(text: string): Promise<string> {
  const enc = new TextEncoder();
  const digest = await getSubtle().digest('SHA-256', enc.encode(text));
  return bytesToHex(new Uint8Array(digest));
}

export async function deriveSquadId(squadName: string): Promise<string> {
  const norm = normalizeSquadName(squadName);
  const hash = await sha256Hex(`shilla_id_v2::${norm}`);
  return `sq_${hash.slice(0, 32)}`;
}

export async function deriveSquadCredentials(
  squadName: string,
  password: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<SquadCredentials> {
  const subtle = getSubtle();
  const enc = new TextEncoder();
  const normalizedName = normalizeSquadName(squadName);
  const squadId = await deriveSquadId(normalizedName);
  const authEmail = `${squadId}@shilla.app`;

  // Import base password material once
  const baseKey = await subtle.importKey(
    'raw',
    enc.encode(`${normalizedName}\u0000${password}`),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );

  // Domain-separated 32-byte derivations
  const [authBits, vaultBits, verifyBits] = await Promise.all([
    subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: enc.encode(`shilla_auth_v2::${squadId}`),
        iterations,
        hash: 'SHA-256',
      },
      baseKey,
      256,
    ),
    subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: enc.encode(`shilla_vault_v2::${squadId}`),
        iterations,
        hash: 'SHA-256',
      },
      baseKey,
      256,
    ),
    subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: enc.encode(`shilla_verify_v2::${squadId}`),
        iterations,
        hash: 'SHA-256',
      },
      baseKey,
      256,
    ),
  ]);

  const authPass = `Sh2!${bytesToBase64Url(new Uint8Array(authBits))}`;
  const vaultBytes = new Uint8Array(vaultBits);
  const vaultKeyB64 = bytesToBase64(vaultBytes);
  const vaultKey = await subtle.importKey(
    'raw',
    toArrayBuffer(vaultBytes),
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  const verifierDigest = await subtle.digest('SHA-256', new Uint8Array(verifyBits));
  const verifierHash = bytesToHex(new Uint8Array(verifierDigest));

  return {
    normalizedName,
    squadId,
    authEmail,
    authPass,
    verifierHash,
    vaultKey,
    vaultKeyB64,
  };
}

export async function importVaultKeyBase64(vaultKeyB64: string): Promise<CryptoKey> {
  const bytes = base64ToBytes(vaultKeyB64);
  if (bytes.length !== 32) {
    throw new Error('Invalid vault key length');
  }
  return getSubtle().importKey(
    'raw',
    toArrayBuffer(bytes),
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptJsonWithKey(key: CryptoKey, value: unknown): Promise<EncryptedEnvelope> {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(value));
  const cipher = await getSubtle().encrypt({ name: 'AES-GCM', iv: toArrayBuffer(iv) }, key, plain);
  return {
    v: 1,
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipher)),
  };
}

export async function decryptJsonWithKey<T = unknown>(
  key: CryptoKey,
  envelope: EncryptedEnvelope | null | undefined,
): Promise<T | null> {
  if (!envelope || envelope.v !== 1 || typeof envelope.iv !== 'string' || typeof envelope.ct !== 'string') {
    return null;
  }
  try {
    const iv = base64ToBytes(envelope.iv);
    const ct = base64ToBytes(envelope.ct);
    if (iv.length < 12 || ct.length < 1) return null;
    const plain = await getSubtle().decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      key,
      toArrayBuffer(ct),
    );
    return JSON.parse(new TextDecoder().decode(plain)) as T;
  } catch {
    return null;
  }
}

export function isValidEncryptedEnvelope(value: unknown): value is EncryptedEnvelope {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Partial<EncryptedEnvelope>;
  return (
    obj.v === 1 &&
    typeof obj.iv === 'string' &&
    obj.iv.length >= 12 &&
    obj.iv.length <= 32 &&
    typeof obj.ct === 'string' &&
    obj.ct.length >= 1
  );
}

/**
 * Encodes a squad QR invite into a URL fragment string (never sent to HTTP servers/logs).
 */
export function buildSquadInviteFragment(
  squadName: string,
  password?: string,
  role?: 'editor' | 'viewer',
): string {
  const payload: SquadInvitePayload = {
    v: 2,
    n: squadName.trim().slice(0, 40),
    ...(password ? { p: password.slice(0, 128) } : {}),
    ...(role === 'viewer' ? { r: 'viewer' } : {}),
  };
  const encoded = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  return `#${INVITE_FRAGMENT_KEY}${encoded}`;
}

export function buildSquadInviteUrl(
  origin: string,
  basePath: string,
  squadName: string,
  password?: string,
  role?: 'editor' | 'viewer',
): string {
  const cleanBase = basePath.endsWith('/') ? basePath : `${basePath}/`;
  return `${origin}${cleanBase}?join=1${buildSquadInviteFragment(squadName, password, role)}`;
}

/**
 * Parses either a full invite URL, a bare hash fragment (`#shilla_invite=...`),
 * or a raw `shilla_invite=...` token scanned from QR / pasted by the user.
 */
export function parseSquadInviteInput(raw: string): SquadInvitePayload | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const idx = trimmed.indexOf(INVITE_FRAGMENT_KEY);
  if (idx === -1) return null;
  const tail = trimmed.slice(idx + INVITE_FRAGMENT_KEY.length);
  const token = tail.split(/[&#\s]/)[0];
  if (!token) return null;
  try {
    const json = new TextDecoder().decode(base64UrlToBytes(token));
    const parsed = JSON.parse(json) as Partial<SquadInvitePayload>;
    if (parsed.v !== 2 || typeof parsed.n !== 'string' || parsed.n.trim().length < 2) {
      return null;
    }
    return {
      v: 2,
      n: parsed.n.trim().slice(0, 40),
      ...(typeof parsed.p === 'string' && parsed.p.length >= 6 ? { p: parsed.p.slice(0, 128) } : {}),
      ...(parsed.r === 'viewer' ? { r: 'viewer' } : {}),
    };
  } catch {
    return null;
  }
}

/**
 * Deterministic ID safe for Firestore doc paths (^[a-zA-Z0-9_-]+$).
 */
export function sanitizeRecordDocId(raw: string, fallbackPrefix = 'rec'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').slice(0, 96);
  if (cleaned.length >= 3) return cleaned;
  return `${fallbackPrefix}_${Date.now().toString(36)}`;
}

/**
 * Produces a lightweight deterministic fingerprint for the live state (excluding audio
 * and full archive/debts arrays which are synced individually as subcollection docs).
 */
export function computeLiveFingerprint(input: {
  squadName: string;
  activeTable: string;
  tables: unknown;
  challenges: unknown;
  champions: unknown;
  draw: unknown;
  tournament?: unknown;
}): string {
  return JSON.stringify({
    squadName: input.squadName,
    activeTable: input.activeTable,
    tables: input.tables,
    challenges: input.challenges,
    champions: input.champions,
    draw: input.draw,
    tournament: input.tournament ?? null,
  });
}

/**
 * Lightweight readable tag for display inside the account badge (e.g. SQ-9A4F).
 */
export function formatSquadBadgeCode(squadId: string): string {
  const tail = squadId.replace(/^sq_/, '').slice(0, 6).toUpperCase();
  return `SQ-${tail}`;
}
