import type { AccountAvatarId } from '../types/shilla';
import { formatSquadBadgeCode, importVaultKeyBase64 } from '../utils/squadCrypto';

const SESSION_KEY = 'shilla_plus_squad_session_v2';

/**
 * Stored locally so the squad stays unlocked across refreshes WITHOUT storing
 * the user's raw password anywhere on disk or in Firestore.
 */
export interface PersistedSquadSession {
  squadId: string;
  squadName: string;
  badgeCode: string;
  displayName: string;
  avatar: AccountAvatarId;
  verifierHash: string;
  /** Exported derived AES-GCM key (never the raw password). */
  vaultKeyB64: string;
  mode: 'cloud' | 'local';
  role?: 'editor' | 'viewer';
  providerDisabled?: boolean;
  lastSyncedAt: number | null;
  rev: number;
  createdAt: number;
}

export interface ActiveSquadSession extends PersistedSquadSession {
  vaultKey: CryptoKey;
}

export function loadPersistedSquadSession(): PersistedSquadSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSquadSession>;
    if (
      typeof parsed.squadId !== 'string' ||
      typeof parsed.squadName !== 'string' ||
      typeof parsed.vaultKeyB64 !== 'string' ||
      typeof parsed.verifierHash !== 'string'
    ) {
      return null;
    }
    return {
      squadId: parsed.squadId,
      squadName: parsed.squadName,
      badgeCode: parsed.badgeCode || formatSquadBadgeCode(parsed.squadId),
      displayName: parsed.displayName || 'لاعب شِلّة',
      avatar: (parsed.avatar || 'crown') as AccountAvatarId,
      verifierHash: parsed.verifierHash,
      vaultKeyB64: parsed.vaultKeyB64,
      mode: parsed.mode === 'cloud' ? 'cloud' : 'local',
      role: parsed.role === 'viewer' ? 'viewer' : 'editor',
      providerDisabled: Boolean(parsed.providerDisabled),
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
      rev: typeof parsed.rev === 'number' && parsed.rev >= 1 ? parsed.rev : 1,
      createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function savePersistedSquadSession(session: PersistedSquadSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
      return;
    }
    const {
      squadId,
      squadName,
      badgeCode,
      displayName,
      avatar,
      verifierHash,
      vaultKeyB64,
      mode,
      role,
      providerDisabled,
      lastSyncedAt,
      rev,
      createdAt,
    } = session;
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        squadId,
        squadName,
        badgeCode,
        displayName,
        avatar,
        verifierHash,
        vaultKeyB64,
        mode,
        role: role === 'viewer' ? 'viewer' : 'editor',
        providerDisabled: Boolean(providerDisabled),
        lastSyncedAt,
        rev,
        createdAt,
      }),
    );
  } catch {
    // ignore storage errors
  }
}

export async function hydrateActiveSquadSession(
  persisted: PersistedSquadSession | null,
): Promise<ActiveSquadSession | null> {
  if (!persisted) return null;
  try {
    const vaultKey = await importVaultKeyBase64(persisted.vaultKeyB64);
    return { ...persisted, vaultKey };
  } catch {
    return null;
  }
}

/**
 * Local encrypted vault backup per squadId so offline / pre-setup squads never lose progress.
 */
const LOCAL_VAULT_PREFIX = 'shilla_plus_vault_v2_';

export function saveLocalEncryptedVault(squadId: string, envelope: { v: 1; iv: string; ct: string }): void {
  try {
    localStorage.setItem(`${LOCAL_VAULT_PREFIX}${squadId}`, JSON.stringify(envelope));
  } catch {
    // ignore storage errors
  }
}

export function loadLocalEncryptedVault(squadId: string): { v: 1; iv: string; ct: string } | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_VAULT_PREFIX}${squadId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { v?: number; iv?: string; ct?: string };
    if (parsed.v === 1 && typeof parsed.iv === 'string' && typeof parsed.ct === 'string') {
      return { v: 1, iv: parsed.iv, ct: parsed.ct };
    }
    return null;
  } catch {
    return null;
  }
}
