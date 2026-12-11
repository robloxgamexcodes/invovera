import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  BusinessProfileData,
  DocumentStatus,
  InvoiceDraft,
  LineItemDraft,
  SavedDocumentSummary,
  SavedSvgAsset,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  clampString,
  computeTotals,
  FIELD_LIMITS,
  generateSafeId,
  normalizeDocumentForFirestore,
  normalizeProfileForFirestore,
  PATTERNS,
  sanitizeSvgMarkup,
} from './validation';

const LOCAL_DOCS_KEY = 'invoiceize_local_documents_v1';
const LOCAL_PROFILE_KEY = 'invoiceize_local_profile_v1';
const LOCAL_SVGS_KEY = 'invoiceize_local_svgs_v1';
const LOCAL_CURRENT_KEY = 'invoiceize_current_draft_v1';

function timestampToMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  if (value && typeof (value as { toMillis?: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export function loadActiveDraftFromSession(): InvoiceDraft | null {
  try {
    const raw = localStorage.getItem(LOCAL_CURRENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as InvoiceDraft;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.items)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveDraftToSession(draft: InvoiceDraft): void {
  try {
    localStorage.setItem(LOCAL_CURRENT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

// --- Local guest persistence ---
export function listLocalDocuments(): SavedDocumentSummary[] {
  try {
    const raw = localStorage.getItem(LOCAL_DOCS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedDocumentSummary[];
    return Array.isArray(parsed) ? parsed.sort((a, b) => b.updatedAtMs - a.updatedAtMs) : [];
  } catch {
    return [];
  }
}

export function saveLocalDocument(draft: InvoiceDraft): SavedDocumentSummary {
  const existing = listLocalDocuments();
  const totals = computeTotals(draft);
  const { items, ...rest } = draft;
  const summary: SavedDocumentSummary = {
    ...rest,
    id: PATTERNS.id.test(draft.id) ? draft.id : generateSafeId('doc'),
    subtotal: totals.subtotal,
    taxAmount: totals.taxAmount,
    total: totals.total,
    itemCount: items.length,
    items,
    source: 'local',
    isPersisted: true,
    updatedAtMs: Date.now(),
  };
  const next = [summary, ...existing.filter((d) => d.id !== summary.id)].slice(0, 50);
  localStorage.setItem(LOCAL_DOCS_KEY, JSON.stringify(next));
  return summary;
}

export function deleteLocalDocument(docId: string): void {
  const next = listLocalDocuments().filter((d) => d.id !== docId);
  localStorage.setItem(LOCAL_DOCS_KEY, JSON.stringify(next));
}

export function updateLocalDocumentStatus(docId: string, status: DocumentStatus): void {
  const next = listLocalDocuments().map((d) =>
    d.id === docId
      ? { ...d, status, showStamp: status === 'paid' ? true : d.showStamp, updatedAtMs: Date.now() }
      : d
  );
  localStorage.setItem(LOCAL_DOCS_KEY, JSON.stringify(next));
}

export function loadLocalProfile(): BusinessProfileData | null {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    return raw ? (JSON.parse(raw) as BusinessProfileData) : null;
  } catch {
    return null;
  }
}

export function saveLocalProfile(profile: BusinessProfileData): void {
  localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
}

export function listLocalSvgAssets(): SavedSvgAsset[] {
  try {
    const raw = localStorage.getItem(LOCAL_SVGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedSvgAsset[];
    return Array.isArray(parsed) ? parsed.sort((a, b) => b.updatedAtMs - a.updatedAtMs) : [];
  } catch {
    return [];
  }
}

export function saveLocalSvgAsset(asset: Omit<SavedSvgAsset, 'source' | 'updatedAtMs'>): SavedSvgAsset {
  const existing = listLocalSvgAssets();
  const nextAsset: SavedSvgAsset = {
    id: PATTERNS.id.test(asset.id) ? asset.id : generateSafeId('svg'),
    name: clampString(asset.name, FIELD_LIMITS.svgName) || 'Untitled mark',
    prompt: clampString(asset.prompt, FIELD_LIMITS.svgPrompt),
    svgMarkup: sanitizeSvgMarkup(asset.svgMarkup),
    source: 'local',
    updatedAtMs: Date.now(),
  };
  const next = [nextAsset, ...existing.filter((a) => a.id !== nextAsset.id)].slice(0, 20);
  localStorage.setItem(LOCAL_SVGS_KEY, JSON.stringify(next));
  return nextAsset;
}

export function deleteLocalSvgAsset(assetId: string): void {
  const next = listLocalSvgAssets().filter((a) => a.id !== assetId);
  localStorage.setItem(LOCAL_SVGS_KEY, JSON.stringify(next));
}

// --- Cloud Firestore persistence (authenticated users) ---
export async function ensureUserAccountDoc(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: user.uid,
        displayName: clampString(user.displayName || user.email || 'Account', FIELD_LIMITS.displayName),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCloudProfile(uid: string): Promise<BusinessProfileData | null> {
  const path = `users/${uid}/private/profile`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'profile'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      businessName: String(data.businessName ?? ''),
      email: String(data.email ?? ''),
      address: String(data.address ?? ''),
      phone: String(data.phone ?? ''),
      website: String(data.website ?? ''),
      taxId: String(data.taxId ?? ''),
      defaultCurrency: data.defaultCurrency ?? 'USD',
      defaultAccent: data.defaultAccent ?? '#087b5a',
      defaultTemplate: data.defaultTemplate ?? 'classic',
      defaultNotes: String(data.defaultNotes ?? ''),
      logoSvg: String(data.logoSvg ?? ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudProfile(user: User, profile: BusinessProfileData): Promise<void> {
  const uid = user.uid;
  const path = `users/${uid}/private/profile`;
  const userRef = doc(db, 'users', uid);
  const profileRef = doc(db, 'users', uid, 'private', 'profile');
  const fields = normalizeProfileForFirestore(uid, profile);

  try {
    const [userSnap, profileSnap] = await Promise.all([getDoc(userRef), getDoc(profileRef)]);
    const batch = writeBatch(db);
    if (!userSnap.exists()) {
      batch.set(userRef, {
        ownerId: uid,
        displayName: clampString(user.displayName || user.email || 'Account', FIELD_LIMITS.displayName),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (profileSnap.exists()) {
      batch.update(profileRef, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(profileRef, {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listCloudDocuments(uid: string): Promise<SavedDocumentSummary[]> {
  const path = `users/${uid}/documents`;
  try {
    const q = query(collection(db, 'users', uid, 'documents'), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const docs: SavedDocumentSummary[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        docType: d.docType,
        subType: d.subType,
        recurringFrequency: d.recurringFrequency,
        status: d.status,
        template: d.template,
        headingFont: d.headingFont,
        accentColor: d.accentColor,
        invoiceNo: d.invoiceNo,
        currency: d.currency,
        issueDate: d.issueDate,
        dueDate: d.dueDate,
        businessName: d.businessName,
        businessEmail: d.businessEmail,
        businessAddress: d.businessAddress,
        businessPhone: d.businessPhone,
        businessWebsite: d.businessWebsite,
        businessTaxId: d.businessTaxId,
        clientName: d.clientName,
        clientEmail: d.clientEmail,
        clientAddress: d.clientAddress,
        paymentMethod: d.paymentMethod,
        taxRate: Number(d.taxRate ?? 0),
        discountValue: Number(d.discountValue ?? 0),
        discountType: d.discountType ?? 'flat',
        shippingAmount: Number(d.shippingAmount ?? 0),
        showTax: Boolean(d.showTax),
        showDueDate: Boolean(d.showDueDate),
        showShipping: Boolean(d.showShipping),
        showStamp: Boolean(d.showStamp),
        notes: d.notes ?? '',
        labelTitle: d.labelTitle ?? 'INVOICE',
        labelBillTo: d.labelBillTo ?? 'BILL TO',
        labelNotes: d.labelNotes ?? 'Notes',
        labelTotal: d.labelTotal ?? 'Total due',
        logoData: d.logoData ?? '',
        subtotal: Number(d.subtotal ?? 0),
        taxAmount: Number(d.taxAmount ?? 0),
        total: Number(d.total ?? 0),
        itemCount: Number(d.itemCount ?? 0),
        source: 'cloud',
        isPersisted: true,
        updatedAtMs: timestampToMs(d.updatedAt),
      };
    });
    return docs.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadCloudDocumentItems(uid: string, docId: string): Promise<LineItemDraft[]> {
  const path = `users/${uid}/documents/${docId}/items`;
  try {
    const q = query(
      collection(db, 'users', uid, 'documents', docId, 'items'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((s) => {
        const d = s.data();
        return {
          id: s.id,
          description: String(d.description ?? ''),
          quantity: Number(d.quantity ?? 0),
          rate: Number(d.rate ?? 0),
          sortOrder: Number(d.sortOrder ?? 0),
        };
      })
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(({ id, description, quantity, rate }) => ({ id, description, quantity, rate }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudDocument(user: User, draft: InvoiceDraft): Promise<SavedDocumentSummary> {
  const uid = user.uid;
  const { docId, documentFields, items, totals } = normalizeDocumentForFirestore(uid, draft);
  const path = `users/${uid}/documents/${docId}`;
  const userRef = doc(db, 'users', uid);
  const docRef = doc(db, 'users', uid, 'documents', docId);
  const itemsCol = collection(db, 'users', uid, 'documents', docId, 'items');

  try {
    const [userSnap, existingDocSnap] = await Promise.all([getDoc(userRef), getDoc(docRef)]);
    if (existingDocSnap.exists() && existingDocSnap.data().status === 'archived') {
      throw new Error('Archived documents are locked. Duplicate the document to make edits.');
    }

    const existingItemsMap = new Map<string, boolean>();
    if (existingDocSnap.exists()) {
      const existingItemsSnap = await getDocs(query(itemsCol, where('ownerId', '==', uid), limit(200)));
      for (const s of existingItemsSnap.docs) {
        existingItemsMap.set(s.id, true);
      }
    }

    const batch = writeBatch(db);
    if (!userSnap.exists()) {
      batch.set(userRef, {
        ownerId: uid,
        displayName: clampString(user.displayName || user.email || 'Account', FIELD_LIMITS.displayName),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (existingDocSnap.exists()) {
      batch.update(docRef, {
        ...documentFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(docRef, {
        ...documentFields,
        status: documentFields.status === 'archived' ? 'draft' : documentFields.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const keptIds = new Set<string>();
    for (const item of items) {
      keptIds.add(item.id);
      const itemRef = doc(db, 'users', uid, 'documents', docId, 'items', item.id);
      if (existingItemsMap.has(item.id)) {
        batch.update(itemRef, {
          description: item.description,
          quantity: item.quantity,
          rate: item.rate,
          sortOrder: item.sortOrder,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(itemRef, {
          ownerId: uid,
          documentId: docId,
          description: item.description,
          quantity: item.quantity,
          rate: item.rate,
          sortOrder: item.sortOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    for (const oldId of existingItemsMap.keys()) {
      if (!keptIds.has(oldId)) {
        batch.delete(doc(db, 'users', uid, 'documents', docId, 'items', oldId));
      }
    }

    await batch.commit();

    return {
      ...documentFields,
      id: docId,
      subtotal: totals.subtotal,
      taxAmount: totals.taxAmount,
      total: totals.total,
      itemCount: items.length,
      items: items.map(({ id, description, quantity, rate }) => ({ id, description, quantity, rate })),
      source: 'cloud',
      isPersisted: true,
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('Archived documents are locked')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudDocumentStatus(
  uid: string,
  docId: string,
  status: DocumentStatus,
  currentShowStamp: boolean
): Promise<void> {
  const path = `users/${uid}/documents/${docId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'documents', docId), {
      status,
      showStamp: status === 'paid' ? true : currentShowStamp,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudDocument(uid: string, docId: string): Promise<void> {
  const path = `users/${uid}/documents/${docId}`;
  const docRef = doc(db, 'users', uid, 'documents', docId);
  const itemsCol = collection(db, 'users', uid, 'documents', docId, 'items');
  try {
    const itemsSnap = await getDocs(query(itemsCol, where('ownerId', '==', uid), limit(200)));
    const batch = writeBatch(db);
    for (const s of itemsSnap.docs) {
      batch.delete(s.ref);
    }
    batch.delete(docRef);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listCloudSvgAssets(uid: string): Promise<SavedSvgAsset[]> {
  const path = `users/${uid}/svgAssets`;
  try {
    const q = query(collection(db, 'users', uid, 'svgAssets'), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((s) => {
        const d = s.data();
        return {
          id: s.id,
          name: String(d.name ?? 'Brand mark'),
          prompt: String(d.prompt ?? ''),
          svgMarkup: sanitizeSvgMarkup(String(d.svgMarkup ?? '')),
          source: 'cloud' as const,
          updatedAtMs: timestampToMs(d.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudSvgAsset(
  user: User,
  asset: { id?: string; name: string; prompt: string; svgMarkup: string }
): Promise<SavedSvgAsset> {
  const uid = user.uid;
  const assetId = asset.id && PATTERNS.id.test(asset.id) ? asset.id : generateSafeId('svg');
  const path = `users/${uid}/svgAssets/${assetId}`;
  const userRef = doc(db, 'users', uid);
  const assetRef = doc(db, 'users', uid, 'svgAssets', assetId);
  const safeName = clampString(asset.name, FIELD_LIMITS.svgName) || 'Brand mark';
  const safePrompt = clampString(asset.prompt, FIELD_LIMITS.svgPrompt);
  const safeSvg = sanitizeSvgMarkup(asset.svgMarkup);

  try {
    const [userSnap, existingSnap] = await Promise.all([getDoc(userRef), getDoc(assetRef)]);
    const batch = writeBatch(db);
    if (!userSnap.exists()) {
      batch.set(userRef, {
        ownerId: uid,
        displayName: clampString(user.displayName || user.email || 'Account', FIELD_LIMITS.displayName),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (existingSnap.exists()) {
      batch.update(assetRef, {
        name: safeName,
        prompt: safePrompt,
        svgMarkup: safeSvg,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(assetRef, {
        ownerId: uid,
        name: safeName,
        prompt: safePrompt,
        svgMarkup: safeSvg,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return {
      id: assetId,
      name: safeName,
      prompt: safePrompt,
      svgMarkup: safeSvg,
      source: 'cloud',
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudSvgAsset(uid: string, assetId: string): Promise<void> {
  const path = `users/${uid}/svgAssets/${assetId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'svgAssets', assetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
