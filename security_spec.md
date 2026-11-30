# Security Specification — SinalizAi

## 1. Data Invariants
1. **PII Isolation (`users/{userId}`)**: User documents store private PII (`email`). Only the authenticated owner (`request.auth.uid == userId`) can `get`, `create`, or `update` their own profile. Collection `list` and `delete` are denied.
2. **Ownership Integrity (`occurrences/{occurrenceId}`)**: An occurrence can only be created by an authenticated user whose `request.auth.uid` strictly matches `request.resource.data.userId`.
3. **Immutability (`occurrences/{occurrenceId}`)**: Once reported, occurrences are immutable (`allow update, delete: if false;`) to prevent tampering with safety records.
4. **Temporal Integrity**: `createdAt` must strictly equal `request.time` (server timestamp) on creation for both `users` and `occurrences`.
5. **Volumetric & Type Bounds**: All strings have explicit `.size()` bounds matching `firebase-blueprint.json`, `tipo` is constrained to the 5 allowed occurrence labels, and `pontos` must be an integer between `1` and `7`.
6. **Path Variable Hardening**: Every single-document operation validates `isValidId(id)` (`^[a-zA-Z0-9_\\-]+$`, max 128 chars).

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated read on `/occurrences/occ1` (`request.auth == null`).
2. Unauthenticated write on `/occurrences/occ1` (`request.auth == null`).
3. Cross-user PII read on `/users/otherUserUid` (`request.auth.uid != 'otherUserUid'`).
4. Collection list scraping on `/users` (`list` is denied).
5. Identity spoofing on `/occurrences/occ1`: `userId: 'victim_uid'` when `request.auth.uid == 'attacker_uid'`.
6. Shadow field injection on `/occurrences/occ1`: extra field `isAdmin: true` or `verified: true`.
7. Client-forged timestamp on `/occurrences/occ1`: `createdAt: Timestamp(2020-01-01)` instead of `request.time`.
8. Invalid occurrence type on `/occurrences/occ1`: `tipo: 'FakeType'`.
9. Out-of-bounds score poisoning on `/occurrences/occ1`: `pontos: 9999` or `pontos: -5`.
10. Oversized description DoS payload on `/occurrences/occ1`: `descricao` > 280 chars.
11. Modifying or deleting an existing occurrence on `/occurrences/occ1` (`update`/`delete` denied).
12. Escalating or mutating immutable `email` or `createdAt` on `/users/{userId}` update.
