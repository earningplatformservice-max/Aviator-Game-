import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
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
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Single shared Firebase app instance across Firestore & Auth.
export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Keep all Google Drive scopes configured in the applet OAuth setup in sync.
export const GOOGLE_WORKSPACE_SCOPES: string[] = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity',
  'https://www.googleapis.com/auth/drive.activity.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.apps.readonly',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.install',
  'https://www.googleapis.com/auth/drive.meet.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.scripts',
];

const googleProvider = new GoogleAuthProvider();
for (const scope of GOOGLE_WORKSPACE_SCOPES) {
  googleProvider.addScope(scope);
}

// Structured Firestore error contract required for diagnostics.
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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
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

// Startup Firestore connectivity probe (runs once on boot).
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.toLowerCase().includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied when signed out is expected; server is reachable.
    return true;
  }
}

void testConnection();

// In-memory ONLY Google Drive OAuth access token cache.
// Never stored in localStorage or sessionStorage.
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initFirebaseAuth = (
  onAuthSuccess?: (user: User, accessToken: string | null) => void,
  onSignedOut?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (!isSigningIn && onAuthSuccess) {
        onAuthSuccess(user, cachedAccessToken);
      }
    } else {
      cachedAccessToken = null;
      if (onSignedOut) onSignedOut();
    }
  });
};

export const googleSignIn = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get Google Drive access token from sign-in.');
    }
    cachedAccessToken = credential.accessToken;
    await syncSignedInUserProfile(result.user);
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getDriveAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const clearDriveAccessToken = (): void => {
  cachedAccessToken = null;
};

export const googleSignOut = async (): Promise<void> => {
  cachedAccessToken = null;
  await auth.signOut();
};

// Synchronize non-PII user profile and isolated private email document.
const BOOTSTRAPPED_ADMIN_EMAIL = 'h82001999@gmail.com';

const clampStr = (value: string, maxLen: number): string => {
  return value.trim().slice(0, maxLen);
};

export async function syncSignedInUserProfile(user: User): Promise<void> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/profile`;

  try {
    const existingSnap = await getDoc(doc(db, 'users', uid));
    const displayName = clampStr(
      user.displayName || user.email?.split('@')[0] || 'Player',
      120
    );
    const photoURL = user.photoURL ? clampStr(user.photoURL, 500) : '';
    const isAdminEmail =
      user.emailVerified && user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

    if (!existingSnap.exists()) {
      const payload: Record<string, unknown> = {
        uid,
        displayName,
        role: isAdminEmail ? 'admin' : 'player',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL) payload.photoURL = photoURL;
      await setDoc(doc(db, 'users', uid), payload);
    } else {
      const payload: Record<string, unknown> = {
        displayName,
        updatedAt: serverTimestamp(),
      };
      if (photoURL) payload.photoURL = photoURL;
      await setDoc(doc(db, 'users', uid), payload, { merge: true });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  if (user.email) {
    try {
      const existingPrivate = await getDoc(doc(db, 'users', uid, 'private', 'profile'));
      const safeEmail = clampStr(user.email, 254);
      if (!existingPrivate.exists()) {
        await setDoc(doc(db, 'users', uid, 'private', 'profile'), {
          uid,
          email: safeEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (existingPrivate.data()?.email !== safeEmail) {
        await setDoc(
          doc(db, 'users', uid, 'private', 'profile'),
          {
            email: safeEmail,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }
}

export interface CloudBackupRecord {
  id: string;
  ownerId: string;
  title: string;
  fileName: string;
  driveFileId: string;
  mimeType: string;
  sizeBytes: number;
  summary?: string;
  createdAt?: { seconds: number; nanoseconds: number } | null;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;

const sanitizeDocId = (raw: string, fallbackPrefix = 'item'): string => {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  if (cleaned && VALID_ID_RE.test(cleaned)) return cleaned;
  return `${fallbackPrefix}_${Date.now()}`;
};

export async function saveCloudBackupRecord(input: {
  title: string;
  fileName: string;
  driveFileId: string;
  mimeType: string;
  sizeBytes: number;
  summary?: string;
}): Promise<CloudBackupRecord> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Sign in with Google before saving cloud backup records.');
  }

  const backupId = sanitizeDocId(`bkp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, 'bkp');
  const path = `cloudBackups/${backupId}`;

  const safeTitle = clampStr(input.title || 'App Backup', 140);
  const safeFileName = clampStr(input.fileName || 'backup.json', 200);
  const safeDriveFileId = sanitizeDocId(input.driveFileId, 'drive');
  const safeMimeType = clampStr(input.mimeType || 'application/json', 120);
  const safeSize = Math.max(0, Math.min(1073741824, Math.floor(Number(input.sizeBytes) || 0)));
  const safeSummary = input.summary ? clampStr(input.summary, 400) : undefined;

  const payload: Record<string, unknown> = {
    ownerId: uid,
    title: safeTitle,
    fileName: safeFileName,
    driveFileId: safeDriveFileId,
    mimeType: safeMimeType,
    sizeBytes: safeSize,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (safeSummary) {
    payload.summary = safeSummary;
  }

  try {
    await setDoc(doc(db, 'cloudBackups', backupId), payload);
    return {
      id: backupId,
      ownerId: uid,
      title: safeTitle,
      fileName: safeFileName,
      driveFileId: safeDriveFileId,
      mimeType: safeMimeType,
      sizeBytes: safeSize,
      summary: safeSummary,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listCloudBackupRecords(): Promise<CloudBackupRecord[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];

  const path = 'cloudBackups';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CloudBackupRecord, 'id'>),
    }));
  } catch (error) {
    // Retry without orderBy if composite index is still building.
    try {
      const fallbackQ = query(
        collection(db, path),
        where('ownerId', '==', uid),
        limit(25)
      );
      const snap = await getDocs(fallbackQ);
      return snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CloudBackupRecord, 'id'>),
      }));
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.LIST, path);
    }
    throw error;
  }
}

export async function deleteCloudBackupRecord(backupId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Not signed in to Google.');
  const safeId = sanitizeDocId(backupId);
  const path = `cloudBackups/${safeId}`;
  try {
    await deleteDoc(doc(db, 'cloudBackups', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadGamePreferences(
  uid: string
): Promise<{ favoriteGameIds: string[]; soundMuted: boolean } | null> {
  const path = `gamePreferences/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'gamePreferences', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      favoriteGameIds: Array.isArray(data?.favoriteGameIds)
        ? data.favoriteGameIds.filter((x: unknown): x is string => typeof x === 'string').slice(0, 20)
        : [],
      soundMuted: Boolean(data?.soundMuted),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveGamePreferences(
  favoriteGameIds: string[],
  soundMuted: boolean
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `gamePreferences/${uid}`;
  const safeFavorites = favoriteGameIds
    .filter((id) => typeof id === 'string' && id.trim().length > 0)
    .map((id) => id.trim().slice(0, 64))
    .slice(0, 20);

  try {
    const existingSnap = await getDoc(doc(db, 'gamePreferences', uid));
    if (!existingSnap.exists()) {
      await setDoc(doc(db, 'gamePreferences', uid), {
        userId: uid,
        favoriteGameIds: safeFavorites,
        soundMuted: Boolean(soundMuted),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        doc(db, 'gamePreferences', uid),
        {
          favoriteGameIds: safeFavorites,
          soundMuted: Boolean(soundMuted),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
