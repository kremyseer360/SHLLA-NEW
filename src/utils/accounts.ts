import type { AccountAvatarId, ShillaAppState, UserAccount } from '../types/shilla';

const ACCOUNTS_KEY = 'shilla_plus_accounts_v1';
const ACCOUNT_SNAPSHOT_PREFIX = 'shilla_plus_acc_data_';
const NTFY_BASE = 'https://ntfy.sh';
const ACC_ENC_PREFIX = 'SHLACC1:';

export interface AccountsStore {
  activeAccountId: string | null;
  accounts: UserAccount[];
}

export interface EncryptedAccountBundle {
  v: 1;
  account: Omit<UserAccount, 'syncPass'>;
  state: ShillaAppState;
  exportedAt: number;
}

export function generateAccountCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const letter = chars[Math.floor(Math.random() * chars.length)];
  return `ACC-${letter}${num}`;
}

export function sanitizeHandle(raw: string, fallbackName = ''): string {
  const base = (raw || fallbackName || 'player')
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^\p{L}\p{N}_.-]/gu, '')
    .slice(0, 20);
  return base || 'player';
}

export function normalizeSyncCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
}

export function validateAccountDraft(draft: {
  name: string;
  handle?: string;
  syncPass?: string;
}): { ok: boolean; error?: string } {
  const name = draft.name.trim();
  if (name.length < 2) {
    return { ok: false, error: 'أدخل اسماً من حرفين على الأقل.' };
  }
  if (name.length > 28) {
    return { ok: false, error: 'الاسم طويل جداً (الحد الأقصى 28 حرفاً).' };
  }
  const pass = (draft.syncPass || '').trim();
  if (pass.length > 0 && pass.length < 4) {
    return { ok: false, error: 'كلمة سر المزامنة يجب أن تكون 4 أحرف/أرقام على الأقل أو اتركها فارغة.' };
  }
  return { ok: true };
}

export function createUserAccount(input: {
  name: string;
  handle?: string;
  avatar: AccountAvatarId;
  syncPass?: string;
  syncCode?: string;
}): UserAccount {
  const name = input.name.trim();
  return {
    id: `acc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    handle: sanitizeHandle(input.handle || '', name),
    avatar: input.avatar,
    syncCode: normalizeSyncCode(input.syncCode || '') || generateAccountCode(),
    syncPass: (input.syncPass || '').trim(),
    createdAt: Date.now(),
    lastSyncedAt: null,
  };
}

export function loadAccountsStore(): AccountsStore {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return { activeAccountId: null, accounts: [] };
    const parsed = JSON.parse(raw) as Partial<AccountsStore>;
    const accounts = Array.isArray(parsed.accounts) ? parsed.accounts : [];
    const activeAccountId =
      typeof parsed.activeAccountId === 'string' && accounts.some((a) => a.id === parsed.activeAccountId)
        ? parsed.activeAccountId
        : null;
    return { activeAccountId, accounts };
  } catch {
    return { activeAccountId: null, accounts: [] };
  }
}

export function saveAccountsStore(store: AccountsStore): void {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(store));
  } catch {
    // ignore storage errors
  }
}

export function saveAccountStateSnapshot(accountId: string, state: ShillaAppState): void {
  try {
    localStorage.setItem(`${ACCOUNT_SNAPSHOT_PREFIX}${accountId}`, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function loadAccountStateSnapshot(accountId: string): ShillaAppState | null {
  try {
    const raw = localStorage.getItem(`${ACCOUNT_SNAPSHOT_PREFIX}${accountId}`);
    if (!raw) return null;
    return JSON.parse(raw) as ShillaAppState;
  } catch {
    return null;
  }
}

export function deleteAccountStateSnapshot(accountId: string): void {
  try {
    localStorage.removeItem(`${ACCOUNT_SNAPSHOT_PREFIX}${accountId}`);
  } catch {
    // ignore
  }
}

export function estimateLocalStorageKB(): number {
  try {
    let bytes = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('shilla_plus_')) continue;
      const v = localStorage.getItem(k) || '';
      bytes += k.length + v.length;
    }
    return Math.max(1, Math.round((bytes * 2) / 1024));
  } catch {
    return 0;
  }
}

export function getAccountTopic(syncCode: string): string {
  const clean = normalizeSyncCode(syncCode);
  return `shilla_plus_acc_v1_${clean || 'EMPTY'}`;
}

export function buildAccountBundle(account: UserAccount, state: ShillaAppState): EncryptedAccountBundle {
  const { syncPass: _omit, ...publicAccount } = account;
  void _omit;
  return {
    v: 1,
    account: publicAccount,
    state,
    exportedAt: Date.now(),
  };
}

export function parseAccountBundle(obj: unknown): EncryptedAccountBundle | null {
  if (!obj || typeof obj !== 'object') return null;
  const candidate = obj as Partial<EncryptedAccountBundle>;
  if (candidate.v !== 1 || !candidate.account || !candidate.state) return null;
  if (typeof candidate.account.name !== 'string' || typeof candidate.account.syncCode !== 'string') {
    return null;
  }
  if (!candidate.state.tables || typeof candidate.state.tables !== 'object') return null;
  return candidate as EncryptedAccountBundle;
}

async function deriveAccountKey(syncCode: string, syncPass: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const cleanCode = normalizeSyncCode(syncCode);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(`${cleanCode}::ACC::${syncPass.trim()}`),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: enc.encode(`shilla_plus_acc_salt_v1_${cleanCode}`),
      iterations: 60000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function encryptAccountBundle(
  bundle: EncryptedAccountBundle,
  syncCode: string,
  syncPass: string
): Promise<string> {
  const key = await deriveAccountKey(syncCode, syncPass);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(bundle));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
  const combined = new Uint8Array(iv.length + cipher.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(cipher), iv.length);
  return ACC_ENC_PREFIX + bytesToBase64(combined);
}

export async function decryptAccountBundle(
  rawText: string,
  syncCode: string,
  syncPass: string
): Promise<EncryptedAccountBundle | null> {
  const trimmed = rawText.trim();
  if (!trimmed.startsWith(ACC_ENC_PREFIX)) return null;
  try {
    const combined = base64ToBytes(trimmed.slice(ACC_ENC_PREFIX.length));
    if (combined.length < 13) return null;
    const iv = combined.slice(0, 12);
    const cipher = combined.slice(12);
    const key = await deriveAccountKey(syncCode, syncPass);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
    const parsed = JSON.parse(new TextDecoder().decode(plain));
    return parseAccountBundle(parsed);
  } catch {
    return null;
  }
}

export async function pushEncryptedAccount(
  account: UserAccount,
  state: ShillaAppState
): Promise<{ ok: boolean; error?: string; byteLength?: number }> {
  if (!account.syncCode.trim()) return { ok: false, error: 'رمز الحساب غير موجود.' };
  if (account.syncPass.trim().length < 4) {
    return { ok: false, error: 'عيّن كلمة سر للمزامنة (4 أحرف على الأقل) لحماية حسابك.' };
  }
  try {
    const bundle = buildAccountBundle(account, state);
    const payload = await encryptAccountBundle(bundle, account.syncCode, account.syncPass);
    const byteLength = new TextEncoder().encode(payload).byteLength;
    const res = await fetch(`${NTFY_BASE}/${getAccountTopic(account.syncCode)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      body: payload,
    });
    if (!res.ok) return { ok: false, error: `تعذر رفع نسخة الحساب (${res.status}).` };
    return { ok: true, byteLength };
  } catch {
    return { ok: false, error: 'لا يوجد اتصال بالإنترنت أو تعذر الوصول لخادم المزامنة.' };
  }
}

export async function pullEncryptedAccount(
  syncCode: string,
  syncPass: string
): Promise<{ ok: boolean; bundle?: EncryptedAccountBundle; error?: string }> {
  const cleanCode = normalizeSyncCode(syncCode);
  if (!cleanCode) return { ok: false, error: 'أدخل رمز الحساب أولاً.' };
  if (syncPass.trim().length < 4) return { ok: false, error: 'أدخل كلمة سر المزامنة (4 أحرف على الأقل).' };
  try {
    const url = `${NTFY_BASE}/${getAccountTopic(cleanCode)}/json?poll=1&since=24h`;
    const res = await fetch(url);
    if (!res.ok) return { ok: false, error: `تعذر الاتصال (${res.status}).` };
    const text = await res.text();
    const lines = text.split('\n').filter((l) => l.trim().length > 0);
    let newest: EncryptedAccountBundle | null = null;
    let hadEncrypted = false;
    for (const line of lines) {
      try {
        const env = JSON.parse(line) as { event?: string; message?: string };
        if (env.event !== 'message' || typeof env.message !== 'string') continue;
        if (env.message.trim().startsWith(ACC_ENC_PREFIX)) hadEncrypted = true;
        const decoded = await decryptAccountBundle(env.message, cleanCode, syncPass);
        if (decoded && (!newest || decoded.exportedAt >= newest.exportedAt)) {
          newest = decoded;
        }
      } catch {
        // skip bad line
      }
    }
    if (!newest) {
      return {
        ok: false,
        error: hadEncrypted
          ? 'تم العثور على نسخة للحساب لكن كلمة السر غير مطابقة.'
          : 'لا توجد نسخة مرفوعة لهذا الرمز خلال آخر 24 ساعة. استخدم استيراد ملف النسخة الاحتياطية.',
      };
    }
    return { ok: true, bundle: newest };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بالسيرفر.' };
  }
}
