import type { AccountAvatarId, ShillaAppState } from '../types/shilla';
import { createInitialAppState } from '../types/shilla';

export interface CloudProfilePayload {
  ownerId: string;
  displayName: string;
  handle: string;
  avatar: AccountAvatarId;
  syncCode: string;
}

export interface CloudSnapshotPayload {
  ownerId: string;
  appVersion: string;
  activeTable: 'table1' | 'table2';
  theme: 'dark' | 'light';
  palette: 'emerald' | 'ruby' | 'sapphire' | 'amoled';
  tables: {
    table1: unknown;
    table2: unknown;
  };
  challenges: Record<string, unknown>[];
  champions: Record<string, unknown>;
  archive: Record<string, unknown>[];
  debts: Record<string, unknown>[];
  sync: Record<string, unknown>;
  draw: Record<string, unknown>;
}

const VALID_AVATARS = new Set<AccountAvatarId>(['spade', 'heart', 'diamond', 'club', 'crown', 'gem']);
const VALID_PALETTES = new Set<ShillaAppState['palette']>(['emerald', 'ruby', 'sapphire', 'amoled']);

/**
 * Recursively strips `undefined` values because Firestore rejects them.
 */
export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = stripUndefined(v);
    }
    return out as T;
  }
  return value;
}

export function sanitizeProfileForFirestore(input: CloudProfilePayload): CloudProfilePayload {
  const displayName = (input.displayName || 'لاعب شِلّة').trim().slice(0, 40) || 'لاعب شِلّة';
  const handle = (input.handle || '').replace(/[^a-zA-Z0-9_\u0600-\u06FF]/g, '').slice(0, 32);
  const avatar: AccountAvatarId = VALID_AVATARS.has(input.avatar) ? input.avatar : 'crown';
  const syncCodeClean = (input.syncCode || 'ACC-SHL1').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
  const syncCode = syncCodeClean.length >= 4 ? syncCodeClean : 'ACC-SHL1';
  return {
    ownerId: input.ownerId,
    displayName,
    handle,
    avatar,
    syncCode,
  };
}

/**
 * Shapes and bounds ShillaAppState strictly to match firebase-blueprint.json
 * and firestore.rules volumetric limits (never stores audio blobs or passphrases).
 */
export function sanitizeSnapshotForFirestore(ownerId: string, state: ShillaAppState): CloudSnapshotPayload {
  const trimmedArchive = (state.archive || []).slice(0, 200).map((r) => stripUndefined(r) as unknown as Record<string, unknown>);
  const trimmedDebts = (state.debts || []).slice(0, 200).map((d) => stripUndefined(d) as unknown as Record<string, unknown>);
  const trimmedChallenges = (state.challenges || []).slice(0, 40).map((c) => stripUndefined(c) as unknown as Record<string, unknown>);

  // Bound champions map to at most 64 entries
  const championsEntries = Object.entries(state.champions || {}).slice(0, 64);
  const champions: Record<string, unknown> = {};
  for (const [k, v] of championsEntries) {
    champions[k.slice(0, 40)] = stripUndefined(v);
  }

  // Keep room sync metadata WITHOUT persisting raw room passphrase in the cloud snapshot
  const syncSafe: Record<string, unknown> = {
    squadName: String(state.sync?.squadName || 'شلة السهرة').slice(0, 40),
    squadCode: String(state.sync?.squadCode || '').slice(0, 20),
    myName: String(state.sync?.myName || '').slice(0, 40),
    autoPush: false,
    lastCursor: '',
    lastSyncAt: state.sync?.lastSyncAt ?? null,
  };

  const drawSafe: Record<string, unknown> = stripUndefined({
    pool: (state.draw?.pool || []).slice(0, 12),
    lastSelected: (state.draw?.lastSelected || []).slice(0, 8),
    lastReserve: (state.draw?.lastReserve || []).slice(0, 8),
    lastTeams: state.draw?.lastTeams ?? null,
    history: (state.draw?.history || []).slice(0, 20),
  }) as Record<string, unknown>;

  const table1 = stripUndefined(state.tables.table1);
  const table2 = stripUndefined(state.tables.table2);

  return {
    ownerId,
    appVersion: String(state.version || '17.0.0').slice(0, 20),
    activeTable: state.activeTable === 'table2' ? 'table2' : 'table1',
    theme: state.theme === 'light' ? 'light' : 'dark',
    palette: VALID_PALETTES.has(state.palette) ? state.palette : 'emerald',
    tables: { table1, table2 },
    challenges: trimmedChallenges,
    champions,
    archive: trimmedArchive,
    debts: trimmedDebts,
    sync: syncSafe,
    draw: drawSafe,
  };
}

export function hydrateStateFromSnapshot(
  current: ShillaAppState,
  data: Record<string, unknown>,
): ShillaAppState {
  const base = createInitialAppState();
  const tables = (data.tables && typeof data.tables === 'object' ? data.tables : current.tables) as ShillaAppState['tables'];
  const remoteSync = (data.sync && typeof data.sync === 'object' ? data.sync : {}) as Partial<ShillaAppState['sync']>;
  const palette = typeof data.palette === 'string' && VALID_PALETTES.has(data.palette as ShillaAppState['palette'])
    ? (data.palette as ShillaAppState['palette'])
    : current.palette;

  return {
    ...base,
    ...current,
    version: typeof data.appVersion === 'string' ? data.appVersion : current.version,
    activeTable: data.activeTable === 'table2' ? 'table2' : 'table1',
    theme: data.theme === 'light' ? 'light' : 'dark',
    palette,
    tables: {
      table1: tables.table1 || current.tables.table1,
      table2: tables.table2 || current.tables.table2,
    },
    challenges: Array.isArray(data.challenges) ? (data.challenges as ShillaAppState['challenges']) : current.challenges,
    champions:
      data.champions && typeof data.champions === 'object'
        ? (data.champions as ShillaAppState['champions'])
        : current.champions,
    archive: Array.isArray(data.archive) ? (data.archive as ShillaAppState['archive']) : current.archive,
    debts: Array.isArray(data.debts) ? (data.debts as ShillaAppState['debts']) : current.debts,
    sync: {
      ...current.sync,
      squadName: typeof remoteSync.squadName === 'string' ? remoteSync.squadName : current.sync.squadName,
      squadCode: typeof remoteSync.squadCode === 'string' && remoteSync.squadCode ? remoteSync.squadCode : current.sync.squadCode,
      myName: typeof remoteSync.myName === 'string' && remoteSync.myName ? remoteSync.myName : current.sync.myName,
      lastSyncAt: typeof remoteSync.lastSyncAt === 'number' ? remoteSync.lastSyncAt : current.sync.lastSyncAt,
    },
    draw: data.draw && typeof data.draw === 'object' ? (data.draw as ShillaAppState['draw']) : current.draw,
  };
}

export function generateSquadShareCode(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += letters[Math.floor(Math.random() * letters.length)];
  }
  return `SHL-${suffix}`;
}

export function normalizeSquadShareCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('SHL-')) return cleaned.slice(0, 20);
  if (cleaned.startsWith('SHL') && cleaned.length > 3) return `SHL-${cleaned.slice(3)}`.slice(0, 20);
  return cleaned.slice(0, 20);
}

export function isValidSquadShareCode(code: string): boolean {
  return /^[A-Z0-9-]{6,20}$/.test(code);
}

/**
 * Compact deterministic fingerprint used to skip no-op auto-sync Firestore writes.
 */
export function computeStateSyncFingerprint(state: ShillaAppState): string {
  const snap = {
    activeTable: state.activeTable,
    tables: state.tables,
    challenges: state.challenges,
    champions: state.champions,
    archive: state.archive,
    debts: state.debts,
    draw: state.draw,
    squadName: state.sync?.squadName || '',
  };
  return JSON.stringify(snap);
}

export interface SharedSquadPayload {
  ownerId: string;
  squadName: string;
  memberUids: string[];
  updatedBy: string;
  appVersion: string;
  activeTable: 'table1' | 'table2';
  tables: { table1: unknown; table2: unknown };
  challenges: Record<string, unknown>[];
  champions: Record<string, unknown>;
  archive: Record<string, unknown>[];
  debts: Record<string, unknown>[];
  draw: Record<string, unknown>;
}

export function sanitizeSharedSquadForFirestore(
  ownerId: string,
  memberUids: string[],
  updatedBy: string,
  state: ShillaAppState,
): SharedSquadPayload {
  const base = sanitizeSnapshotForFirestore(ownerId, state);
  const safeMembers = Array.from(new Set([ownerId, ...memberUids])).slice(0, 10);
  return {
    ownerId,
    squadName: (state.sync?.squadName || 'شلة السهرة').trim().slice(0, 40) || 'شلة السهرة',
    memberUids: safeMembers,
    updatedBy: (updatedBy || 'عضو الشلة').trim().slice(0, 40) || 'عضو الشلة',
    appVersion: base.appVersion,
    activeTable: base.activeTable,
    tables: base.tables,
    challenges: base.challenges,
    champions: base.champions,
    archive: base.archive,
    debts: base.debts,
    draw: base.draw,
  };
}

export function hydrateStateFromSharedSquad(
  current: ShillaAppState,
  data: Record<string, unknown>,
): ShillaAppState {
  const tables = (data.tables && typeof data.tables === 'object' ? data.tables : current.tables) as ShillaAppState['tables'];
  return {
    ...current,
    activeTable: data.activeTable === 'table2' ? 'table2' : 'table1',
    tables: {
      table1: tables.table1 || current.tables.table1,
      table2: tables.table2 || current.tables.table2,
    },
    challenges: Array.isArray(data.challenges) ? (data.challenges as ShillaAppState['challenges']) : current.challenges,
    champions:
      data.champions && typeof data.champions === 'object'
        ? (data.champions as ShillaAppState['champions'])
        : current.champions,
    archive: Array.isArray(data.archive) ? (data.archive as ShillaAppState['archive']) : current.archive,
    debts: Array.isArray(data.debts) ? (data.debts as ShillaAppState['debts']) : current.debts,
    draw: data.draw && typeof data.draw === 'object' ? (data.draw as ShillaAppState['draw']) : current.draw,
    sync: {
      ...current.sync,
      squadName: typeof data.squadName === 'string' && data.squadName.trim() ? data.squadName : current.sync.squadName,
    },
  };
}

