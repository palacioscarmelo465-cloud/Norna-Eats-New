# Security Specification — Norna Eats & Delivery

## 1. Data Invariants
1. A `/users/{userId}` document can only exist when `userId == request.auth.uid` and `email_verified == true`.
2. A `/users/{userId}/private/info` PII document cannot exist without a valid parent `/users/{userId}` document (checked via `exists()` or `existsAfter()`).
3. All `/orders/{orderId}` records must bind `userId == request.auth.uid`, enforce non-negative `tipAmount` and `total`, and restrict `orderType` to `'food'` or `'package'`.
4. Once `/orders/{orderId}` reaches `status == 'delivered'`, `status` is terminally locked and immutable fields (`userId`, `id`, `orderType`, `createdAt`) cannot change.

## 2. Dirty Dozen Adversarial Payloads
1. **Shadow Field Injection on Profile**: `{ uid, displayName, savedCity, isAdmin: true, createdAt, updatedAt }` -> Rejected by `keys().hasOnly(...)`.
2. **Identity Spoofing on Order Create**: `{ id: 'NE-1001', userId: 'other-uid', ... }` -> Rejected by `incoming().userId == request.auth.uid`.
3. **Unverified Email Write**: Authenticated token with `email_verified: false` -> Rejected by `isVerifiedUser()`.
4. **Cross-User PII Read**: Non-owner reading `/users/victimUid/private/info` -> Rejected by `isOwner(userId)`.
5. **Blanket List Scraping on Orders**: Query without `where('userId', '==', uid)` -> Rejected by `resource.data.userId == request.auth.uid`.
6. **Terminal State Rollback**: Updating an order with `status: 'delivered'` back to `status: 'en_route'` -> Rejected by terminal status lock.
7. **ID Poisoning**: Document ID longer than 128 chars or containing invalid symbols `../hack` -> Rejected by `isValidId()`.
8. **Client-Forged Timestamp**: Setting `createdAt` to an arbitrary timestamp != `request.time` -> Rejected by `incoming().createdAt == request.time`.
9. **Resource Exhaustion String**: Sending 50KB string in `dropoffAddress` -> Rejected by `.size() <= 200`.
10. **Negative Tip Fraud**: Sending `tipAmount: -50` or `total: -10` -> Rejected by `>= 0` numeric check.
11. **Orphan Private Doc**: Writing `/users/{uid}/private/info` without parent `/users/{uid}` -> Rejected by Master Gate (`exists`/`existsAfter`).
12. **Immutable Ownership Hijack**: Updating `/orders/{orderId}` to change `userId` or `orderType` -> Rejected by `affectedKeys().hasOnly(...)` + equality checks.
