# Security Specification — Invoiceize Firestore Rules

## 1. Data Invariants

1. **Strict Single-Owner Isolation**: Every user document, private business profile (`users/{userId}/private/profile`), billing document (`users/{userId}/documents/{docId}`), line item (`users/{userId}/documents/{docId}/items/{itemId}`), and SVG asset (`users/{userId}/svgAssets/{assetId}`) may only be read, queried, written, or deleted by the authenticated owner whose `request.auth.uid == userId` and `data.ownerId == request.auth.uid`.
2. **Verified Identity on Writes**: All `create`, `update`, and `delete` operations require `request.auth.token.email_verified == true`.
3. **PII Split Isolation**: Sender business contact fields (`email`, `phone`, `address`, `taxId`) are isolated in `users/{userId}/private/profile` (document ID pinned to `'profile'`), never readable by any other authenticated user.
4. **Master Gate Relational Sync**: Access to `items/{itemId}` checks the parent document `/users/{userId}/documents/{docId}` via `get()` (and `getAfter()` for atomic batch creation of a new document with its line items). Subcollection items must have `documentId == docId` and `ownerId == request.auth.uid`.
5. **Scalable Subcollections**: Line items are stored in `documents/{docId}/items/{itemId}` rather than an unbounded array field.
6. **Terminal State Locking**: Billing documents with `status == 'archived'` are immutable (no subsequent `update` allowed; owner may still read or `delete`).
7. **Temporal & Immutable Integrity**: `ownerId`, `documentId`, and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
8. **Strict Key & Size Enforcement**: Every create enforces both `hasAll` and `hasOnly`; every update begins with `isValid[Entity](incoming())` and uses `affectedKeys().hasOnly(...)` in action-based branches. Every string field is bounded by its verbatim `maxLength` from `firebase-blueprint.json`. All document IDs match `^[a-zA-Z0-9_\-]+$` and are `<= 128` characters.

## 2. The "Dirty Dozen" Attack Payloads

1. **Unauthenticated Read**: Read `/users/alice/documents/inv-1` with `auth = null`. Expected: `PERMISSION_DENIED`.
2. **Cross-Tenant PII Read**: Authenticated as `bob`, `get` `/users/alice/private/profile`. Expected: `PERMISSION_DENIED`.
3. **Identity Spoofing on Create**: Authenticated as `bob`, create `/users/bob/documents/inv-2` with `ownerId: "alice"`. Expected: `PERMISSION_DENIED`.
4. **Shadow Ghost Field Injection**: Authenticated as `alice`, create `/users/alice/documents/inv-3` containing extra field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
5. **Unverified Email Write**: Authenticated as `alice` with `email_verified: false`, create `/users/alice/documents/inv-4`. Expected: `PERMISSION_DENIED`.
6. **Oversized ID Poisoning**: Authenticated as `alice`, create `/users/alice/documents/${'a'.repeat(200)}`. Expected: `PERMISSION_DENIED`.
7. **Backdated Timestamp Tampering**: Authenticated as `alice`, create `/users/alice/documents/inv-5` with client-supplied `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`. Expected: `PERMISSION_DENIED`.
8. **Immutable Field Hijack on Update**: Authenticated as `alice`, update `/users/alice/documents/inv-1` changing `createdAt` or `ownerId`. Expected: `PERMISSION_DENIED`.
9. **Terminal Archived Mutation**: Authenticated as `alice`, update `/users/alice/documents/inv-archived` (`status: "archived"`) to `status: "draft"`. Expected: `PERMISSION_DENIED`.
10. **Value Poisoning on Allowed Update Field**: Authenticated as `alice`, update `/users/alice/documents/inv-1` setting `accentColor: "javascript:alert(1)"` or `notes` length `> 2000`. Expected: `PERMISSION_DENIED`.
11. **Orphaned / Cross-Doc Line Item**: Authenticated as `alice`, create `/users/alice/documents/nonexistent/items/item-1` or pass `documentId: "other-doc"`. Expected: `PERMISSION_DENIED`.
12. **Blanket Collection Query Scraping**: Authenticated as `bob`, list `/users/alice/documents`. Expected: `PERMISSION_DENIED`.
