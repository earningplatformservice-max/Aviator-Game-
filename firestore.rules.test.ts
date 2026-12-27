// Security specification test cases matching security_spec.md ("Dirty Dozen").
// Intended to be executed against the Firestore Emulator Suite using
// @firebase/rules-unit-testing in CI or local security audits.

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity spoofing on user create',
    operation: 'create',
    path: 'users/victimUid',
    auth: { uid: 'attackerUid', email: 'a@example.com', email_verified: true },
    payload: { uid: 'victimUid', displayName: 'Spoof', role: 'player' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Privilege escalation on user create',
    operation: 'create',
    path: 'users/attackerUid',
    auth: { uid: 'attackerUid', email: 'a@example.com', email_verified: true },
    payload: { uid: 'attackerUid', displayName: 'Evil', role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Privilege escalation on user update',
    operation: 'update',
    path: 'users/attackerUid',
    auth: { uid: 'attackerUid', email: 'a@example.com', email_verified: true },
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field injection on cloudBackups',
    operation: 'create',
    path: 'cloudBackups/b1',
    auth: { uid: 'user1', email: 'u@example.com', email_verified: true },
    payload: {
      ownerId: 'user1',
      title: 'Backup',
      fileName: 'b.json',
      driveFileId: 'drive1',
      mimeType: 'application/json',
      sizeBytes: 100,
      isVerified: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Email spoofing with email_verified=false',
    operation: 'list',
    path: 'users',
    auth: { uid: 'spoofUid', email: 'h82001999@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Cross-user PII private profile read',
    operation: 'get',
    path: 'users/victimUid/private/profile',
    auth: { uid: 'otherUid', email: 'other@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Unscoped list query on cloudBackups',
    operation: 'list',
    path: 'cloudBackups',
    auth: { uid: 'nonAdmin', email: 'na@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'ID poisoning on cloudBackups',
    operation: 'create',
    path: `cloudBackups/${'bad id!'.repeat(25)}`,
    auth: { uid: 'user1', email: 'u@example.com', email_verified: true },
    payload: { ownerId: 'user1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Value poisoning on cloudBackups update',
    operation: 'update',
    path: 'cloudBackups/b1',
    auth: { uid: 'user1', email: 'u@example.com', email_verified: true },
    payload: { sizeBytes: '999999', title: 'x'.repeat(141) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Array exhaustion on gamePreferences',
    operation: 'create',
    path: 'gamePreferences/user1',
    auth: { uid: 'user1', email: 'u@example.com', email_verified: true },
    payload: {
      userId: 'user1',
      favoriteGameIds: Array.from({ length: 21 }, (_, i) => `game-${i}`),
      soundMuted: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Timestamp forgery on cloudBackups create',
    operation: 'create',
    path: 'cloudBackups/b2',
    auth: { uid: 'user1', email: 'u@example.com', email_verified: true },
    payload: {
      ownerId: 'user1',
      title: 'Forged',
      fileName: 'f.json',
      driveFileId: 'drive2',
      mimeType: 'application/json',
      sizeBytes: 10,
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Client self-registration in admins collection',
    operation: 'create',
    path: 'admins/attackerUid',
    auth: { uid: 'attackerUid', email: 'a@example.com', email_verified: true },
    payload: { uid: 'attackerUid', email: 'a@example.com' },
    expected: 'PERMISSION_DENIED',
  },
];
