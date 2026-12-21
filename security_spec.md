# Confeita Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Private Account Isolation (`/users/{userId}`)**: A baker can only read or write their own `/users/{uid}` document (`userId == request.auth.uid`). No listing or cross-user access is ever permitted.
2. **Storefront Ownership (`/storefronts/{slug}`)**: Only the verified owner (`ownerId == request.auth.uid`) can create, update, or delete a storefront. `ownerId`, `slug`, and `createdAt` are immutable after creation.
3. **Master Gate for Products (`/storefronts/{slug}/products/{productId}`)**: Every product write verifies the parent `/storefronts/{slug}` exists and belongs to `request.auth.uid` via `get()`. Public visitors can only read active products (`active == true`).
4. **Master Gate & PII Isolation for Orders (`/storefronts/{slug}/orders/{orderId}`)**:
   - Orders contain customer PII (`customerName`, `phone`, `address`, `notes`).
   - Only the storefront owner (`ownerId == request.auth.uid`) OR the originating customer (`customerUid == request.auth.uid`) may read an order.
   - Tier 1 (Baker Owner): Can update order details, kitchen status, and verify payments (`confirmedPaidCents`, `reportedPaidCents`), except once locked in a terminal state (`Entregue` or `Cancelado`).
   - Tier 2 (Customer): Can ONLY report a Pix payment (`reportedPaidCents`, `updatedAt`) when order is non-terminal — NEVER able to modify `status`, `confirmedPaidCents`, `totalCents`, or `ownerId`.
5. **Strict Server Timestamps & Volumetric Bounds**: All `createdAt` and `updatedAt` fields must equal `request.time`, all IDs must satisfy `^[a-zA-Z0-9_\-]+$` (<= 128 chars), and every string/array has explicit `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Rejected)
1. **Cross-user account read**: User B attempts `get /users/{userA}`.
2. **Shadow field injection on Storefront create**: Payload adds `"isVerified": true` beyond `hasOnly` allowlist.
3. **Owner spoofing on Product create**: User B attempts to create a product under User A's storefront with `ownerId: userA`.
4. **Orphaned Product create**: Creating a product under a nonexistent `/storefronts/fake-slug`.
5. **ID Poisoning**: Creating a document with a 200-character ID or special characters (`../admin`).
6. **Client-forged Timestamp**: Creating an order with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
7. **PII Leak**: User C (neither baker nor customer) attempts `get` or `list` on `/storefronts/{slug}/orders/{orderId}`.
8. **Tier 2 Privilege Escalation**: Customer attempts to update `status: "Confirmado"` or `confirmedPaidCents: 21000` on their own order.
9. **Terminal State Mutation**: Baker or customer attempts to update an order already marked `status: "Entregue"` or `status: "Cancelado"`.
10. **Immutable Field Tampering**: Baker attempts to change `ownerId` or `createdAt` during a Storefront or Order update.
11. **Unbounded Array / Denial of Wallet**: Creating a Product with `batters` array of 50 strings or `notes` of 5000 characters.
12. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts any `create`/`update`/`delete`.
