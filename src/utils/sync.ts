import type { RemoteRoomSnapshot } from '../types/shilla';

const NTFY_BASE = 'https://ntfy.sh';
const ENC_PREFIX = 'SHLENC1:';

export function getTopicName(squadCode: string): string {
  const clean = squadCode.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
  return `shilla_plus_v17_${clean || 'DEFAULT'}`;
}

export function getSessionClientId(): string {
  try {
    const key = 'shilla_plus_client_id';
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
    const id = `cli_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(key, id);
    return id;
  } catch {
    return `cli_${Math.random().toString(36).slice(2, 10)}`;
  }
}

async function deriveKey(squadCode: string, squadPass: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(`${squadCode.trim().toUpperCase()}::${squadPass.trim()}`),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: enc.encode(`shilla_plus_salt_v17_${squadCode.trim().toUpperCase()}`),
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

export async function encryptSnapshot(
  snapshot: RemoteRoomSnapshot,
  squadCode: string,
  squadPass: string
): Promise<string> {
  const key = await deriveKey(squadCode, squadPass);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(snapshot));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
  const combined = new Uint8Array(iv.length + cipher.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(cipher), iv.length);
  return ENC_PREFIX + bytesToBase64(combined);
}

export async function decryptSnapshot(
  rawText: string,
  squadCode: string,
  squadPass: string
): Promise<RemoteRoomSnapshot | null> {
  const trimmed = rawText.trim();
  if (!trimmed.startsWith(ENC_PREFIX)) return null;
  try {
    const combined = base64ToBytes(trimmed.slice(ENC_PREFIX.length));
    if (combined.length < 13) return null;
    const iv = combined.slice(0, 12);
    const cipher = combined.slice(12);
    const key = await deriveKey(squadCode, squadPass);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
    const obj = JSON.parse(new TextDecoder().decode(plain)) as RemoteRoomSnapshot;
    if (!obj || !Array.isArray(obj.players) || obj.players.length !== 4) return null;
    return obj;
  } catch {
    return null;
  }
}

export async function pushEncryptedRoom(
  squadCode: string,
  squadPass: string,
  snapshot: RemoteRoomSnapshot
): Promise<{ ok: boolean; error?: string; msgId?: string; byteLength?: number }> {
  if (!squadCode.trim()) return { ok: false, error: 'أدخل كود الشلة أولاً.' };
  if (!squadPass.trim()) return { ok: false, error: 'أدخل كلمة سر الغرفة للتشفير.' };
  try {
    const payload = await encryptSnapshot(snapshot, squadCode, squadPass);
    const byteLength = new TextEncoder().encode(payload).byteLength;
    const res = await fetch(`${NTFY_BASE}/${getTopicName(squadCode)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
      },
      body: payload,
    });
    if (!res.ok) {
      return { ok: false, error: `تعذر الإرسال (${res.status}).` };
    }
    const json = (await res.json().catch(() => ({}))) as { id?: string };
    return { ok: true, msgId: json.id, byteLength };
  } catch {
    return { ok: false, error: 'لا يوجد اتصال بالإنترنت أو تعذر الوصول للخادم.' };
  }
}

/**
 * Incremental pull using `since=<cursor>` with wrong-password detection.
 * Does NOT advance cursor past undecryptable encrypted messages so fixing the password recovers them.
 */
export async function pullEncryptedRoom(params: {
  squadCode: string;
  squadPass: string;
  sinceCursor?: string;
  fullHistory?: boolean;
}): Promise<{
  ok: boolean;
  snapshots: RemoteRoomSnapshot[];
  nextCursor: string;
  undecryptableCount: number;
  error?: string;
}> {
  const { squadCode, squadPass, sinceCursor, fullHistory } = params;
  if (!squadCode.trim() || !squadPass.trim()) {
    return {
      ok: false,
      snapshots: [],
      nextCursor: sinceCursor || '',
      undecryptableCount: 0,
      error: 'أدخل كود الشلة وكلمة السر.',
    };
  }

  const since = fullHistory || !sinceCursor ? '24h' : sinceCursor;
  const url = `${NTFY_BASE}/${getTopicName(squadCode)}/json?poll=1&since=${encodeURIComponent(since)}`;

  try {
    const res = await fetch(url);
    if (!res.ok) {
      return {
        ok: false,
        snapshots: [],
        nextCursor: sinceCursor || '',
        undecryptableCount: 0,
        error: `تعذر التحديث (${res.status}).`,
      };
    }
    const text = await res.text();
    const lines = text.split('\n').filter((l) => l.trim().length > 0);
    const snapshots: RemoteRoomSnapshot[] = [];
    let latestValidId = sinceCursor || '';
    let undecryptableCount = 0;

    for (const line of lines) {
      try {
        const env = JSON.parse(line) as { id?: string; event?: string; message?: string };
        if (env.event !== 'message' || typeof env.message !== 'string') continue;
        const decoded = await decryptSnapshot(env.message, squadCode, squadPass);
        if (decoded) {
          snapshots.push({ ...decoded, msgId: env.id });
          if (env.id) latestValidId = env.id;
        } else if (env.message.trim().startsWith(ENC_PREFIX)) {
          undecryptableCount += 1;
        }
      } catch {
        // Skip malformed line
      }
    }

    snapshots.sort((a, b) => b.sentAt - a.sentAt);
    return {
      ok: true,
      snapshots,
      nextCursor: latestValidId,
      undecryptableCount,
    };
  } catch {
    return {
      ok: false,
      snapshots: [],
      nextCursor: sinceCursor || '',
      undecryptableCount: 0,
      error: 'تعذر الاتصال بالسيرفر.',
    };
  }
}

export function openRoomWebSocket(params: {
  squadCode: string;
  squadPass: string;
  sinceCursor?: string;
  onSnapshot: (snap: RemoteRoomSnapshot) => void;
  onDecryptError?: () => void;
  onStatusChange: (status: 'connecting' | 'connected' | 'offline') => void;
}): () => void {
  const { squadCode, squadPass, sinceCursor, onSnapshot, onDecryptError, onStatusChange } = params;
  if (!squadCode.trim() || !squadPass.trim()) {
    onStatusChange('offline');
    return () => {};
  }

  let currentCursor = sinceCursor || 'latest';
  let closedByUser = false;
  let ws: WebSocket | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;

  const connect = () => {
    if (closedByUser) return;
    onStatusChange('connecting');
    const wsUrl = `wss://ntfy.sh/${getTopicName(squadCode)}/ws?since=${encodeURIComponent(currentCursor)}`;
    try {
      ws = new WebSocket(wsUrl);
      ws.onopen = () => {
        attempt = 0;
        onStatusChange('connected');
      };
      ws.onmessage = async (ev) => {
        try {
          const env = JSON.parse(String(ev.data)) as { id?: string; event?: string; message?: string };
          if (env.event !== 'message' || typeof env.message !== 'string') return;
          const snap = await decryptSnapshot(env.message, squadCode, squadPass);
          if (snap) {
            if (env.id) currentCursor = env.id;
            onSnapshot({ ...snap, msgId: env.id });
          } else if (env.message.trim().startsWith(ENC_PREFIX)) {
            onDecryptError?.();
          }
        } catch {
          // ignore malformed frame
        }
      };
      ws.onerror = () => {
        onStatusChange('offline');
      };
      ws.onclose = () => {
        if (closedByUser) return;
        onStatusChange('offline');
        const delay = Math.min(30000, 2000 * Math.pow(2, attempt++));
        retryTimer = setTimeout(connect, delay);
      };
    } catch {
      onStatusChange('offline');
    }
  };

  connect();

  return () => {
    closedByUser = true;
    if (retryTimer) clearTimeout(retryTimer);
    if (ws) {
      try {
        ws.close();
      } catch {
        // ignore
      }
    }
  };
}
