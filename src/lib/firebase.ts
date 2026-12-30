import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AccountAvatarId,
  ArchiveRecord,
  DebtItem,
  ShillaAppState,
} from '../types/shilla';
import {
  decryptJsonWithKey,
  deriveSquadCredentials,
  encryptJsonWithKey,
  formatSquadBadgeCode,
  isValidEncryptedEnvelope,
  sanitizeRecordDocId,
  type EncryptedEnvelope,
} from '../utils/squadCrypto';
import { stripUndefined } from './firebaseSanitize';
import type { ActiveSquadSession } from './squadSession';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const firebaseProjectId = firebaseConfig.projectId;
export const firebaseDatabaseId = firebaseConfig.firestoreDatabaseId;
export const firebaseAuthProvidersUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

setPersistence(auth, browserLocalPersistence).catch(() => {});

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isQuotaExceededMessage(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.toLowerCase().includes('quota exceeded');
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function subscribeFirebaseAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signOutSquadCloud(): Promise<void> {
  await signOut(auth);
}

export type SquadAuthErrorCode =
  | 'provider_disabled'
  | 'wrong_password'
  | 'already_exists'
  | 'not_found'
  | 'weak_password'
  | 'network'
  | 'quota'
  | 'unknown';

export class SquadAuthError extends Error {
  code: SquadAuthErrorCode;
  constructor(code: SquadAuthErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'SquadAuthError';
  }
}

function mapFirebaseAuthCode(err: unknown): SquadAuthErrorCode {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  const msg = err instanceof Error ? err.message : String(err);
  if (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/admin-restricted-operation' ||
    msg.includes('OPERATION_NOT_ALLOWED')
  ) {
    return 'provider_disabled';
  }
  if (code === 'auth/email-already-in-use') return 'already_exists';
  if (code === 'auth/user-not-found') return 'not_found';
  if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') return 'wrong_password';
  if (code === 'auth/weak-password') return 'weak_password';
  if (code === 'auth/network-request-failed' || msg.toLowerCase().includes('offline')) return 'network';
  if (isQuotaExceededMessage(err) || code === 'auth/too-many-requests') return 'quota';
  return 'unknown';
}

/**
 * Decrypted live payload stored inside /squads/{squadId}.enc (compact — excludes archive & debts).
 */
export interface EncryptedLiveSquadPayload {
  squadName: string;
  activeTable: 'table1' | 'table2';
  theme: 'dark' | 'light';
  palette: ShillaAppState['palette'];
  tables: ShillaAppState['tables'];
  challenges: ShillaAppState['challenges'];
  champions: ShillaAppState['champions'];
  draw: ShillaAppState['draw'];
  tournament?: ShillaAppState['tournament'];
}

export function buildLiveSquadPayload(squadName: string, state: ShillaAppState): EncryptedLiveSquadPayload {
  const championsEntries = Object.entries(state.champions || {}).slice(0, 64);
  const champions: ShillaAppState['champions'] = {};
  for (const [k, v] of championsEntries) {
    champions[k.slice(0, 40)] = stripUndefined(v);
  }
  return stripUndefined({
    squadName: squadName.trim().slice(0, 40) || 'شلة السهرة',
    activeTable: state.activeTable === 'table2' ? 'table2' : 'table1',
    theme: state.theme === 'light' ? 'light' : 'dark',
    palette: state.palette,
    tables: {
      table1: state.tables.table1,
      table2: state.tables.table2,
    },
    challenges: (state.challenges || []).slice(0, 40),
    champions,
    draw: {
      pool: (state.draw?.pool || []).slice(0, 12),
      lastSelected: (state.draw?.lastSelected || []).slice(0, 8),
      lastReserve: (state.draw?.lastReserve || []).slice(0, 8),
      lastTeams: state.draw?.lastTeams ?? null,
      history: (state.draw?.history || []).slice(0, 20),
    },
    tournament: state.tournament ?? null,
  });
}

export function applyLiveSquadPayload(
  current: ShillaAppState,
  payload: EncryptedLiveSquadPayload,
): ShillaAppState {
  return {
    ...current,
    activeTable: payload.activeTable === 'table2' ? 'table2' : 'table1',
    theme: payload.theme === 'light' ? 'light' : 'dark',
    palette: payload.palette || current.palette,
    tables: {
      table1: payload.tables?.table1 || current.tables.table1,
      table2: payload.tables?.table2 || current.tables.table2,
    },
    challenges: Array.isArray(payload.challenges) ? payload.challenges : current.challenges,
    champions: payload.champions && typeof payload.champions === 'object' ? payload.champions : current.champions,
    draw: payload.draw && typeof payload.draw === 'object' ? payload.draw : current.draw,
    tournament: payload.tournament !== undefined ? payload.tournament : current.tournament,
    sync: {
      ...current.sync,
      squadName: payload.squadName || current.sync.squadName,
    },
  };
}

export interface SquadAuthResult {
  session: ActiveSquadSession;
  livePayload: EncryptedLiveSquadPayload | null;
  archiveRecords: ArchiveRecord[];
  debtRecords: DebtItem[];
  archiveCount: number;
  updatedBy: string;
  providerDisabled?: boolean;
}

/**
 * Creates a brand-new encrypted Squad Account using squad name + password.
 * If Email/Password provider isn't yet toggled on in Firebase Console, cleanly returns
 * a local encrypted session flagged with `providerDisabled: true` so the user is never blocked.
 */
export async function createSquadAccountCloud(params: {
  squadName: string;
  password: string;
  displayName: string;
  avatar: AccountAvatarId;
  state: ShillaAppState;
}): Promise<SquadAuthResult> {
  const { squadName, password, displayName, avatar, state } = params;
  const cleanDisplayName = (displayName.trim() || 'عضو الشلة').slice(0, 40);
  const cleanSquadName = squadName.trim().slice(0, 40);
  const creds = await deriveSquadCredentials(cleanSquadName, password);
  const livePayload = buildLiveSquadPayload(cleanSquadName, state);
  const encEnvelope = await encryptJsonWithKey(creds.vaultKey, livePayload);

  try {
    const cred = await createUserWithEmailAndPassword(auth, creds.authEmail, creds.authPass);
    const uid = cred.user.uid;
    const vaultPath = `squads/${creds.squadId}`;
    try {
      await setDoc(doc(db, 'squads', creds.squadId), {
        ownerId: uid,
        squadId: creds.squadId,
        verifierHash: creds.verifierHash,
        rev: 1,
        updatedBy: cleanDisplayName,
        appVersion: String(state.version || '17.0.0').slice(0, 20),
        archiveCount: state.archive.length,
        enc: encEnvelope,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (fsErr) {
      handleFirestoreError(fsErr, OperationType.CREATE, vaultPath);
    }

    const session: ActiveSquadSession = {
      squadId: creds.squadId,
      squadName: cleanSquadName,
      badgeCode: formatSquadBadgeCode(creds.squadId),
      displayName: cleanDisplayName,
      avatar,
      verifierHash: creds.verifierHash,
      vaultKeyB64: creds.vaultKeyB64,
      vaultKey: creds.vaultKey,
      mode: 'cloud',
      providerDisabled: false,
      lastSyncedAt: Date.now(),
      rev: 1,
      createdAt: Date.now(),
    };

    // Upload initial local archive & debts into unlimited subcollections (non-blocking best-effort)
    if (state.archive.length > 0) {
      syncArchiveBatchToCloud(session, state.archive).catch(() => {});
    }
    if (state.debts.length > 0) {
      syncDebtsBatchToCloud(session, state.debts).catch(() => {});
    }

    return {
      session,
      livePayload,
      archiveRecords: state.archive,
      debtRecords: state.debts,
      archiveCount: state.archive.length,
      updatedBy: cleanDisplayName,
    };
  } catch (err) {
    const code = mapFirebaseAuthCode(err);
    if (code === 'provider_disabled') {
      const localSession: ActiveSquadSession = {
        squadId: creds.squadId,
        squadName: cleanSquadName,
        badgeCode: formatSquadBadgeCode(creds.squadId),
        displayName: cleanDisplayName,
        avatar,
        verifierHash: creds.verifierHash,
        vaultKeyB64: creds.vaultKeyB64,
        vaultKey: creds.vaultKey,
        mode: 'local',
        providerDisabled: true,
        lastSyncedAt: null,
        rev: 1,
        createdAt: Date.now(),
      };
      return {
        session: localSession,
        livePayload,
        archiveRecords: state.archive,
        debtRecords: state.debts,
        archiveCount: state.archive.length,
        updatedBy: cleanDisplayName,
        providerDisabled: true,
      };
    }
    if (code === 'already_exists') {
      throw new SquadAuthError(
        'already_exists',
        'هذا الاسم محجوز لشلة ثانية! ادخل من تبويب «دخول شلة» بكلمة السر أو اختر اسماً آخر.',
      );
    }
    if (code === 'quota') {
      throw new SquadAuthError('quota', 'تم تجاوز الحد المجاني اليومي مؤقتاً — حاول لاحقاً.');
    }
    if (code === 'network') {
      throw new SquadAuthError('network', 'لا يوجد اتصال بالإنترنت — تأكد من الشبكة.');
    }
    throw new SquadAuthError('unknown', 'تعذر إنشاء حساب الشلة حالياً.');
  }
}

/**
 * Signs into an existing encrypted Squad Account using squad name + password,
 * decrypts its live vault, and loads the first page of archive & debts.
 */
export async function signInSquadAccountCloud(params: {
  squadName: string;
  password: string;
  displayName: string;
  avatar: AccountAvatarId;
}): Promise<SquadAuthResult> {
  const { squadName, password, displayName, avatar } = params;
  const cleanDisplayName = (displayName.trim() || 'عضو الشلة').slice(0, 40);
  const cleanSquadName = squadName.trim().slice(0, 40);
  const creds = await deriveSquadCredentials(cleanSquadName, password);

  try {
    const cred = await signInWithEmailAndPassword(auth, creds.authEmail, creds.authPass);
    const uid = cred.user.uid;
    const vaultPath = `squads/${creds.squadId}`;
    let livePayload: EncryptedLiveSquadPayload | null = null;
    let rev = 1;
    let archiveCount = 0;
    let updatedBy = cleanDisplayName;
    let updatedAtMs = Date.now();

    try {
      const snap = await getDoc(doc(db, 'squads', creds.squadId));
      if (snap.exists()) {
        const d = snap.data() as Record<string, unknown>;
        rev = typeof d.rev === 'number' && d.rev >= 1 ? d.rev : 1;
        archiveCount = typeof d.archiveCount === 'number' ? d.archiveCount : 0;
        updatedBy = String(d.updatedBy || 'عضو الشلة');
        const ts = d.updatedAt as { toMillis?: () => number } | undefined;
        updatedAtMs = ts?.toMillis ? ts.toMillis() : Date.now();
        if (isValidEncryptedEnvelope(d.enc)) {
          livePayload = await decryptJsonWithKey<EncryptedLiveSquadPayload>(creds.vaultKey, d.enc);
        }
      } else {
        // Vault doc missing for an authenticated account — initialize gracefully
        const emptyFallback = {
          squadName: cleanSquadName,
          activeTable: 'table1' as const,
          theme: 'dark' as const,
          palette: 'emerald' as const,
        };
        void emptyFallback;
        await setDoc(doc(db, 'squads', creds.squadId), {
          ownerId: uid,
          squadId: creds.squadId,
          verifierHash: creds.verifierHash,
          rev: 1,
          updatedBy: cleanDisplayName,
          appVersion: '17.0.0',
          archiveCount: 0,
          enc: await encryptJsonWithKey(creds.vaultKey, { squadName: cleanSquadName }),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (fsErr) {
      handleFirestoreError(fsErr, OperationType.GET, vaultPath);
    }

    const session: ActiveSquadSession = {
      squadId: creds.squadId,
      squadName: livePayload?.squadName || cleanSquadName,
      badgeCode: formatSquadBadgeCode(creds.squadId),
      displayName: cleanDisplayName,
      avatar,
      verifierHash: creds.verifierHash,
      vaultKeyB64: creds.vaultKeyB64,
      vaultKey: creds.vaultKey,
      mode: 'cloud',
      providerDisabled: false,
      lastSyncedAt: updatedAtMs,
      rev,
      createdAt: Date.now(),
    };

    const [archivePage, debtsPage] = await Promise.all([
      loadArchivePageCloud(session, 50).catch(() => ({ records: [] as ArchiveRecord[], lastDoc: null, hasMore: false })),
      loadDebtsPageCloud(session, 50).catch(() => ({ debts: [] as DebtItem[], lastDoc: null, hasMore: false })),
    ]);

    return {
      session,
      livePayload,
      archiveRecords: archivePage.records,
      debtRecords: debtsPage.debts,
      archiveCount,
      updatedBy,
    };
  } catch (err) {
    if (err instanceof SquadAuthError) throw err;
    const code = mapFirebaseAuthCode(err);
    if (code === 'provider_disabled') {
      throw new SquadAuthError(
        'provider_disabled',
        'خدمة حسابات الشلة بالسحابة تحتاج تفعيل Email/Password مرة واحدة من لوحة Firebase.',
      );
    }
    if (code === 'wrong_password' || code === 'not_found') {
      throw new SquadAuthError(
        code,
        'اسم الشلة أو كلمة السر غير صحيحة — تأكد من الأحرف أو امسح رمز QR من جوال أحد أفراد الشلة.',
      );
    }
    if (code === 'quota') {
      throw new SquadAuthError('quota', 'تم تجاوز الحصة المجانية اليومية مؤقتاً — تتجدد غداً.');
    }
    if (code === 'network') {
      throw new SquadAuthError('network', 'لا يوجد اتصال بالإنترنت — تأكد من الشبكة.');
    }
    throw new SquadAuthError('unknown', 'تعذر الدخول إلى حساب الشلة.');
  }
}

/**
 * Pushes compact AES-GCM encrypted live state to /squads/{squadId}.
 */
export async function pushEncryptedSquadLiveState(
  session: ActiveSquadSession,
  state: ShillaAppState,
  nextRev: number,
  archiveCount?: number,
): Promise<{ rev: number; updatedAtMs: number }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Not signed into squad cloud account');
  const path = `squads/${session.squadId}`;
  const livePayload = buildLiveSquadPayload(session.squadName, state);
  const enc = await encryptJsonWithKey(session.vaultKey, livePayload);

  try {
    await updateDoc(doc(db, 'squads', session.squadId), {
      rev: nextRev,
      updatedBy: (session.displayName || 'عضو الشلة').slice(0, 40),
      appVersion: String(state.version || '17.0.0').slice(0, 20),
      archiveCount: Math.max(0, Math.floor(archiveCount ?? state.archive.length)),
      enc,
      updatedAt: serverTimestamp(),
    });
    return { rev: nextRev, updatedAtMs: Date.now() };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Subscribes to the SINGLE live vault document (/squads/{squadId}).
 * Low quota cost: 1 read per real-time update across the squad.
 */
export function subscribeEncryptedSquadLiveState(
  session: ActiveSquadSession,
  onData: (
    payload: EncryptedLiveSquadPayload,
    meta: { rev: number; updatedBy: string; archiveCount: number; updatedAtMs: number },
  ) => void,
  onError: (err: unknown) => void,
): () => void {
  const path = `squads/${session.squadId}`;
  return onSnapshot(
    doc(db, 'squads', session.squadId),
    async (snap) => {
      if (!snap.exists()) return;
      const d = snap.data() as Record<string, unknown>;
      if (!isValidEncryptedEnvelope(d.enc)) return;
      const decrypted = await decryptJsonWithKey<EncryptedLiveSquadPayload>(session.vaultKey, d.enc);
      if (!decrypted || !decrypted.tables) return;
      const ts = d.updatedAt as { toMillis?: () => number } | undefined;
      onData(decrypted, {
        rev: typeof d.rev === 'number' && d.rev >= 1 ? d.rev : 1,
        updatedBy: String(d.updatedBy || 'عضو الشلة'),
        archiveCount: typeof d.archiveCount === 'number' ? d.archiveCount : 0,
        updatedAtMs: ts?.toMillis ? ts.toMillis() : Date.now(),
      });
    },
    (err) => {
      console.error('Squad vault listener error:', path, err);
      onError(err);
    },
  );
}

/* =====================================================================
   Unlimited Encrypted Subcollections: /archive & /debts (Paginated)
   ===================================================================== */

export async function saveArchiveRecordCloud(
  session: ActiveSquadSession,
  record: ArchiveRecord,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const recordId = sanitizeRecordDocId(record.id, 'arch');
  const path = `squads/${session.squadId}/archive/${recordId}`;
  const enc: EncryptedEnvelope = await encryptJsonWithKey(session.vaultKey, stripUndefined(record));
  const createdAtMs = typeof record.date === 'number' && record.date >= 0 ? Math.floor(record.date) : Date.now();
  try {
    const ref = doc(db, 'squads', session.squadId, 'archive', recordId);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        createdAtMs,
        enc,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        recordId,
        createdAtMs,
        enc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteArchiveRecordCloud(
  session: ActiveSquadSession,
  recordIdRaw: string,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const recordId = sanitizeRecordDocId(recordIdRaw, 'arch');
  const path = `squads/${session.squadId}/archive/${recordId}`;
  try {
    await deleteDoc(doc(db, 'squads', session.squadId, 'archive', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadArchivePageCloud(
  session: ActiveSquadSession,
  pageSize = 30,
  cursor?: QueryDocumentSnapshot | null,
): Promise<{ records: ArchiveRecord[]; lastDoc: QueryDocumentSnapshot | null; hasMore: boolean }> {
  const uid = auth.currentUser?.uid;
  if (!uid) return { records: [], lastDoc: null, hasMore: false };
  const path = `squads/${session.squadId}/archive`;
  try {
    const colRef = collection(db, 'squads', session.squadId, 'archive');
    const q = cursor
      ? query(
          colRef,
          where('ownerId', '==', uid),
          orderBy('createdAtMs', 'desc'),
          startAfter(cursor),
          limit(pageSize),
        )
      : query(
          colRef,
          where('ownerId', '==', uid),
          orderBy('createdAtMs', 'desc'),
          limit(pageSize),
        );
    const snap = await getDocs(q);
    const records: ArchiveRecord[] = [];
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      if (!isValidEncryptedEnvelope(data.enc)) continue;
      const rec = await decryptJsonWithKey<ArchiveRecord>(session.vaultKey, data.enc);
      if (rec && rec.id) records.push(rec);
    }
    const lastDoc = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
    return { records, lastDoc, hasMore: snap.docs.length === pageSize };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncArchiveBatchToCloud(
  session: ActiveSquadSession,
  records: ArchiveRecord[],
): Promise<number> {
  let uploaded = 0;
  for (const rec of records.slice(0, 60)) {
    try {
      await saveArchiveRecordCloud(session, rec);
      uploaded += 1;
    } catch {
      break;
    }
  }
  return uploaded;
}

export async function saveDebtRecordCloud(
  session: ActiveSquadSession,
  debt: DebtItem,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const debtId = sanitizeRecordDocId(debt.id, 'debt');
  const path = `squads/${session.squadId}/debts/${debtId}`;
  const enc: EncryptedEnvelope = await encryptJsonWithKey(session.vaultKey, stripUndefined(debt));
  const createdAtMs = typeof debt.createdAt === 'number' && debt.createdAt >= 0 ? Math.floor(debt.createdAt) : Date.now();
  try {
    const ref = doc(db, 'squads', session.squadId, 'debts', debtId);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        createdAtMs,
        enc,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        debtId,
        createdAtMs,
        enc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteDebtRecordCloud(
  session: ActiveSquadSession,
  debtIdRaw: string,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const debtId = sanitizeRecordDocId(debtIdRaw, 'debt');
  const path = `squads/${session.squadId}/debts/${debtId}`;
  try {
    await deleteDoc(doc(db, 'squads', session.squadId, 'debts', debtId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadDebtsPageCloud(
  session: ActiveSquadSession,
  pageSize = 50,
  cursor?: QueryDocumentSnapshot | null,
): Promise<{ debts: DebtItem[]; lastDoc: QueryDocumentSnapshot | null; hasMore: boolean }> {
  const uid = auth.currentUser?.uid;
  if (!uid) return { debts: [], lastDoc: null, hasMore: false };
  const path = `squads/${session.squadId}/debts`;
  try {
    const colRef = collection(db, 'squads', session.squadId, 'debts');
    const q = cursor
      ? query(
          colRef,
          where('ownerId', '==', uid),
          orderBy('createdAtMs', 'desc'),
          startAfter(cursor),
          limit(pageSize),
        )
      : query(
          colRef,
          where('ownerId', '==', uid),
          orderBy('createdAtMs', 'desc'),
          limit(pageSize),
        );
    const snap = await getDocs(q);
    const debts: DebtItem[] = [];
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      if (!isValidEncryptedEnvelope(data.enc)) continue;
      const item = await decryptJsonWithKey<DebtItem>(session.vaultKey, data.enc);
      if (item && item.id) debts.push(item);
    }
    const lastDoc = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
    return { debts, lastDoc, hasMore: snap.docs.length === pageSize };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncDebtsBatchToCloud(
  session: ActiveSquadSession,
  debts: DebtItem[],
): Promise<number> {
  let uploaded = 0;
  for (const debt of debts.slice(0, 60)) {
    try {
      await saveDebtRecordCloud(session, debt);
      uploaded += 1;
    } catch {
      break;
    }
  }
  return uploaded;
}
