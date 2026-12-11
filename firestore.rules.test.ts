/**
 * Payload-First Security Rule Test Specification (Dirty Dozen)
 * Run against the Firebase Firestore Rules Emulator using @firebase/rules-unit-testing.
 */

export interface DirtyDozenCase {
  id: string;
  name: string;
  auth: { uid: string; email_verified: boolean } | null;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenCases: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    name: 'Unauthenticated document read',
    auth: null,
    operation: 'get',
    path: '/users/alice/documents/inv-1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Cross-tenant private profile PII read',
    auth: { uid: 'bob', email_verified: true },
    operation: 'get',
    path: '/users/alice/private/profile',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Owner UID spoofing on create',
    auth: { uid: 'bob', email_verified: true },
    operation: 'create',
    path: '/users/bob/documents/inv-2',
    payload: { ownerId: 'alice', docType: 'invoice' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Shadow ghost field injection',
    auth: { uid: 'alice', email_verified: true },
    operation: 'create',
    path: '/users/alice/documents/inv-3',
    payload: { ownerId: 'alice', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Unverified email write attempt',
    auth: { uid: 'alice', email_verified: false },
    operation: 'create',
    path: '/users/alice/documents/inv-4',
    payload: { ownerId: 'alice', docType: 'invoice' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Oversized path document ID poisoning',
    auth: { uid: 'alice', email_verified: true },
    operation: 'create',
    path: `/users/alice/documents/${'a'.repeat(200)}`,
    payload: { ownerId: 'alice' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Backdated client timestamp tampering',
    auth: { uid: 'alice', email_verified: true },
    operation: 'create',
    path: '/users/alice/documents/inv-5',
    payload: { ownerId: 'alice', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Immutable ownerId modification on update',
    auth: { uid: 'alice', email_verified: true },
    operation: 'update',
    path: '/users/alice/documents/inv-1',
    payload: { ownerId: 'bob' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Terminal archived document mutation',
    auth: { uid: 'alice', email_verified: true },
    operation: 'update',
    path: '/users/alice/documents/inv-archived',
    payload: { status: 'draft' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Value poisoning on accentColor and notes length',
    auth: { uid: 'alice', email_verified: true },
    operation: 'update',
    path: '/users/alice/documents/inv-1',
    payload: { accentColor: 'javascript:alert(1)', notes: 'x'.repeat(2500) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Orphaned line item referencing nonexistent parent document',
    auth: { uid: 'alice', email_verified: true },
    operation: 'create',
    path: '/users/alice/documents/missing-doc/items/item-1',
    payload: { ownerId: 'alice', documentId: 'other-doc', description: 'Test', quantity: 1, rate: 10, sortOrder: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Cross-tenant collection list scraping',
    auth: { uid: 'bob', email_verified: true },
    operation: 'list',
    path: '/users/alice/documents',
    expected: 'PERMISSION_DENIED',
  },
];
