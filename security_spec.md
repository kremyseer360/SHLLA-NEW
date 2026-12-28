# Shilla Plus Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Default Deny:** All paths outside `/users/{userId}` and `/users/{userId}/snapshots/{snapshotId}` deny all reads and writes.
2. **Strict Owner Isolation:** Only an authenticated user whose `request.auth.uid == userId` can read, create, update, or delete their own `/users/{userId}` profile and `/users/{userId}/snapshots/{snapshotId}` snapshot.
3. **Verified Identity for Writes:** Every write requires `request.auth != null && request.auth.token.email_verified == true`.
4. **No Cross-User List Scraping:** `allow list` is explicitly denied on `/users` and restricted to `resource.data.ownerId == request.auth.uid` on `/users/{userId}/snapshots`.
5. **Parent Existence (Master Gate):** Creating `/users/{userId}/snapshots/{snapshotId}` requires the parent `/users/{userId}` document to exist with `ownerId == request.auth.uid`.
6. **Immutability & Server Timestamps:** `ownerId` and `createdAt` cannot change after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
7. **Strict Schema & Bounds:** Exact `hasAll`/`hasOnly` keys on create, `affectedKeys().hasOnly(...)` on update, bounded sizes on every string, list, and map to prevent Denial-of-Wallet attacks.
8. **Path Variable Hardening:** Single-document rules validate `isValidId(userId)` and `snapshotId == 'main'`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-user read:** User B calls `get('/users/userA')`.
2. **Cross-user write:** User B calls `set('/users/userA', validProfile)`.
3. **Identity spoofing:** User A creates `/users/userA` with `{ ownerId: 'userB', ... }`.
4. **Unverified email write:** User with `email_verified: false` creates `/users/userA`.
5. **Shadow/ghost field on create:** User A creates `/users/userA` with extra field `isAdmin: true`.
6. **Shadow/ghost field on update:** User A updates `/users/userA` with extra field `role: 'admin'`.
7. **OwnerId tampering on update:** User A updates `/users/userA` changing `ownerId` to `'userB'`.
8. **Client-forged timestamp:** User A creates `/users/userA` with `createdAt: new Date('2020-01-01')`.
9. **Oversized string poisoning:** User A creates `/users/userA` with `displayName` of 5,000 chars.
10. **Invalid avatar enum:** User A writes `avatar: 'evil_svg'` to `/users/userA`.
11. **Orphaned snapshot write:** User A creates `/users/userA/snapshots/main` before `/users/userA` exists.
12. **Unbounded array / list scraping:** User A writes `archive` with 500 items, or User B calls `list('/users')`.
