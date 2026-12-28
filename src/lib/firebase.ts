import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { ShillaAppState, UserAccount } from '../types/shilla';
import {
  generateSquadShareCode,
  hydrateStateFromSharedSquad,
  hydrateStateFromSnapshot,
  isValidSquadShareCode,
  normalizeSquadShareCode,
  sanitizeProfileForFirestore,
  sanitizeSharedSquadForFirestore,
  sanitizeSnapshotForFirestore,
} from './firebaseSanitize';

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

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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

export async function signInWithGoogleCloud(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutGoogleCloud(): Promise<void> {
  await signOut(auth);
}

export interface LoadedCloudAccount {
  profile: {
    displayName: string;
    handle: string;
    avatar: UserAccount['avatar'];
    syncCode: string;
    updatedAtMs: number;
  } | null;
  state: ShillaAppState | null;
}

/**
 * Quota-light one-time read (2 document gets max, zero polling / zero listeners).
 */
export async function loadCloudAccount(
  user: User,
  fallbackState: ShillaAppState,
): Promise<LoadedCloudAccount> {
  const uid = user.uid;
  const profilePath = `users/${uid}`;
  let profile: LoadedCloudAccount['profile'] = null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      const d = snap.data();
      profile = {
        displayName: String(d.displayName || user.displayName || 'لاعب شِلّة'),
        handle: String(d.handle || ''),
        avatar: (d.avatar || 'crown') as UserAccount['avatar'],
        syncCode: String(d.syncCode || 'ACC-FB01'),
        updatedAtMs:
          d.updatedAt && typeof d.updatedAt.toMillis === 'function'
            ? d.updatedAt.toMillis()
            : Date.now(),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  let state: ShillaAppState | null = null;
  if (profile) {
    const snapPath = `users/${uid}/snapshots/main`;
    try {
      const snapDoc = await getDoc(doc(db, 'users', uid, 'snapshots', 'main'));
      if (snapDoc.exists()) {
        state = hydrateStateFromSnapshot(fallbackState, snapDoc.data() as Record<string, unknown>);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, snapPath);
    }
  }

  return { profile, state };
}

/**
 * Quota-light save: updates owner profile first (ensuring parent exists for Master Gate),
 * then writes the compact app snapshot without any audio blobs.
 */
export async function saveCloudAccount(
  user: User,
  account: UserAccount,
  appState: ShillaAppState,
): Promise<{ syncedAt: number }> {
  const uid = user.uid;
  const profilePath = `users/${uid}`;
  const profilePayload = sanitizeProfileForFirestore({
    ownerId: uid,
    displayName: account.name || user.displayName || 'لاعب شِلّة',
    handle: account.handle || (user.email ? user.email.split('@')[0] : ''),
    avatar: account.avatar,
    syncCode: account.syncCode,
  });

  try {
    const existingProfile = await getDoc(doc(db, 'users', uid));
    if (existingProfile.exists()) {
      await setDoc(
        doc(db, 'users', uid),
        {
          displayName: profilePayload.displayName,
          handle: profilePayload.handle,
          avatar: profilePayload.avatar,
          syncCode: profilePayload.syncCode,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } else {
      await setDoc(doc(db, 'users', uid), {
        ...profilePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      profilePath,
    );
  }

  const snapPath = `users/${uid}/snapshots/main`;
  const snapshotPayload = sanitizeSnapshotForFirestore(uid, appState);
  try {
    const existingSnap = await getDoc(doc(db, 'users', uid, 'snapshots', 'main'));
    if (existingSnap.exists()) {
      const { ownerId: _ignore, ...updateFields } = snapshotPayload;
      await setDoc(
        doc(db, 'users', uid, 'snapshots', 'main'),
        {
          ...updateFields,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } else {
      await setDoc(doc(db, 'users', uid, 'snapshots', 'main'), {
        ...snapshotPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, snapPath);
  }

  return { syncedAt: Date.now() };
}

export interface SharedSquadInfo {
  code: string;
  squadName: string;
  ownerId: string;
  memberCount: number;
  updatedBy: string;
  updatedAtMs: number;
  state: ShillaAppState;
}

/**
 * Creates a new shareable squad room (or returns an existing one if reusing a code owned by the user).
 */
export async function createSharedSquadRoom(
  user: User,
  displayName: string,
  appState: ShillaAppState,
  preferredCode?: string,
): Promise<{ code: string; memberCount: number }> {
  const candidate = preferredCode ? normalizeSquadShareCode(preferredCode) : '';
  const code = isValidSquadShareCode(candidate) ? candidate : generateSquadShareCode();
  const path = `sharedSquads/${code}`;
  try {
    const ref = doc(db, 'sharedSquads', code);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const d = existing.data();
      const members = Array.isArray(d.memberUids) ? (d.memberUids as string[]) : [];
      if (members.includes(user.uid)) {
        const payload = sanitizeSharedSquadForFirestore(String(d.ownerId), members, displayName, appState);
        await updateDoc(ref, {
          squadName: payload.squadName,
          updatedBy: payload.updatedBy,
          appVersion: payload.appVersion,
          activeTable: payload.activeTable,
          tables: payload.tables,
          challenges: payload.challenges,
          champions: payload.champions,
          archive: payload.archive,
          debts: payload.debts,
          draw: payload.draw,
          updatedAt: serverTimestamp(),
        });
        return { code, memberCount: members.length };
      }
      // Collision with another user's room — generate a fresh code
      return createSharedSquadRoom(user, displayName, appState);
    }

    const payload = sanitizeSharedSquadForFirestore(user.uid, [user.uid], displayName, appState);
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { code, memberCount: 1 };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Joins an existing shared squad room by exact share code and returns its latest state.
 */
export async function joinSharedSquadRoom(
  user: User,
  rawCode: string,
  currentState: ShillaAppState,
): Promise<SharedSquadInfo | null> {
  const code = normalizeSquadShareCode(rawCode);
  if (!isValidSquadShareCode(code)) {
    throw new Error('كود الشلة غير صالح (مثال: SHL-7421AB)');
  }
  const path = `sharedSquads/${code}`;
  try {
    const ref = doc(db, 'sharedSquads', code);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    const members = Array.isArray(d.memberUids) ? (d.memberUids as string[]) : [];
    let finalCount = members.length;
    if (!members.includes(user.uid)) {
      if (members.length >= 10) {
        throw new Error('وصلت الشلة للحد الأقصى (10 أجهزة)');
      }
      const nextMembers = [...members, user.uid];
      await updateDoc(ref, {
        memberUids: nextMembers,
        updatedAt: serverTimestamp(),
      });
      finalCount = nextMembers.length;
    }
    const updatedAtRaw = d.updatedAt as { toMillis?: () => number } | undefined;
    return {
      code,
      squadName: String(d.squadName || 'شلة السهرة'),
      ownerId: String(d.ownerId || ''),
      memberCount: finalCount,
      updatedBy: String(d.updatedBy || 'عضو الشلة'),
      updatedAtMs: updatedAtRaw?.toMillis ? updatedAtRaw.toMillis() : Date.now(),
      state: hydrateStateFromSharedSquad(currentState, d),
    };
  } catch (error) {
    if (error instanceof Error && (error.message.includes('كود الشلة') || error.message.includes('الحد الأقصى'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function pushSharedSquadState(
  user: User,
  code: string,
  displayName: string,
  appState: ShillaAppState,
): Promise<void> {
  const cleanCode = normalizeSquadShareCode(code);
  if (!isValidSquadShareCode(cleanCode)) return;
  const path = `sharedSquads/${cleanCode}`;
  try {
    const payload = sanitizeSharedSquadForFirestore(user.uid, [user.uid], displayName, appState);
    await updateDoc(doc(db, 'sharedSquads', cleanCode), {
      squadName: payload.squadName,
      updatedBy: payload.updatedBy,
      appVersion: payload.appVersion,
      activeTable: payload.activeTable,
      tables: payload.tables,
      challenges: payload.challenges,
      champions: payload.champions,
      archive: payload.archive,
      debts: payload.debts,
      draw: payload.draw,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function leaveSharedSquadRoom(user: User, code: string): Promise<void> {
  const cleanCode = normalizeSquadShareCode(code);
  if (!isValidSquadShareCode(cleanCode)) return;
  const path = `sharedSquads/${cleanCode}`;
  try {
    const ref = doc(db, 'sharedSquads', cleanCode);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const d = snap.data() as Record<string, unknown>;
    if (String(d.ownerId) === user.uid) return; // Owner stays owner; just disconnect locally
    const members = Array.isArray(d.memberUids) ? (d.memberUids as string[]) : [];
    const nextMembers = members.filter((uid) => uid !== user.uid);
    if (nextMembers.length !== members.length) {
      await updateDoc(ref, {
        memberUids: nextMembers,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeSharedSquad(
  code: string,
  onData: (raw: Record<string, unknown>, meta: { memberCount: number; updatedBy: string; squadName: string; ownerId: string; updatedAtMs: number }) => void,
  onError: (err: unknown) => void,
): () => void {
  const cleanCode = normalizeSquadShareCode(code);
  if (!isValidSquadShareCode(cleanCode)) return () => {};
  const path = `sharedSquads/${cleanCode}`;
  return onSnapshot(
    doc(db, 'sharedSquads', cleanCode),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data() as Record<string, unknown>;
      const members = Array.isArray(d.memberUids) ? d.memberUids : [];
      const updatedAtRaw = d.updatedAt as { toMillis?: () => number } | undefined;
      onData(d, {
        memberCount: members.length,
        updatedBy: String(d.updatedBy || 'عضو الشلة'),
        squadName: String(d.squadName || 'شلة السهرة'),
        ownerId: String(d.ownerId || ''),
        updatedAtMs: updatedAtRaw?.toMillis ? updatedAtRaw.toMillis() : Date.now(),
      });
    },
    (err) => {
      console.error('SharedSquad listener error:', path, err);
      onError(err);
    },
  );
}

