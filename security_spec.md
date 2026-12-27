# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: All unmatched paths are denied for both reads and writes.
2. **PII Isolation**: User email addresses are stored exclusively in `/users/{userId}/private/profile`, readable and writable only by the owner (`request.auth.uid == userId`) or a verified admin.
3. **No Self-Assigned Roles**: On `/users/{userId}` creation, non-admins can only set `role: 'player'` and can never mutate `role` on update. `/admins/{adminId}` is strictly read-only from client SDKs.
4. **Verified Identity**: Standard writes require `request.auth.token.email_verified == true`. Bootstrapped admin email (`h82001999@gmail.com`) MUST also pass `request.auth.token.email_verified == true`.
5. **Strict Ownership & Query Enforcement**: `/cloudBackups/{backupId}` allows `list` only when `resource.data.ownerId == request.auth.uid || isAdmin()`. `/gamePreferences/{userId}` allows access only when `request.auth.uid == userId`.
6. **Temporal & Structural Integrity**: All `create` timestamps must equal `request.time`; all `update` `updatedAt` timestamps must equal `request.time`; `createdAt`, `uid`, `ownerId`, and `userId` are immutable on update.
7. **Size & Type Hardening**: Every string and array enforces explicit max length; IDs match `^[a-zA-Z0-9_\-]+$`; `hasAll` + `hasOnly` prevents shadow fields.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Identity Spoofing on User Create**: `POST /users/victimUid` with `{ uid: "victimUid", ... }` while signed in as `attackerUid`.
2. **Privilege Escalation on User Create**: `POST /users/attackerUid` with `{ uid: "attackerUid", role: "admin", ... }`.
3. **Privilege Escalation on User Update**: `PATCH /users/attackerUid` changing `role` from `"player"` to `"admin"`.
4. **Shadow Field Injection on CloudBackup**: `POST /cloudBackups/b1` containing all required fields plus `isVerified: true`.
5. **Email Spoofing Attack**: Request claiming `email: "h82001999@gmail.com"` with `email_verified: false`.
6. **PII Cross-User Read**: `GET /users/victimUid/private/profile` while signed in as `otherUid`.
7. **Unscoped List Query on CloudBackups**: `list /cloudBackups` without `where('ownerId', '==', auth.uid)` as a non-admin user.
8. **ID Poisoning**: `POST /cloudBackups/<130-char string with spaces/symbols>` violating `isValidId()`.
9. **Value Poisoning on Update**: `PATCH /cloudBackups/b1` setting `sizeBytes: "999999"` (string instead of number) or `title` > 140 chars.
10. **Array Exhaustion on GamePreferences**: `POST /gamePreferences/uid1` with `favoriteGameIds` containing 21 entries.
11. **Timestamp Forgery**: `POST /cloudBackups/b2` with client-supplied `createdAt` in the past instead of `request.time`.
12. **Client Admin Self-Registration**: `POST /admins/attackerUid` attempting to create an admin marker document from client SDK.
