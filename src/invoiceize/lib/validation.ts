import DOMPurify from 'dompurify';
import type {
  BusinessProfileData,
  ComputedTotals,
  CurrencyCode,
  DiscountType,
  DocumentStatus,
  DocumentType,
  HeadingFont,
  InvoiceDraft,
  LineItemDraft,
  RecurringFrequency,
  SubType,
  TemplateStyle,
} from '../types';

/**
 * Verbatim synchronized constants with firebase-blueprint.json & firestore.rules
 */
export const FIELD_LIMITS = {
  id: 128,
  displayName: 120,
  businessName: 160,
  clientName: 160,
  email: 160,
  address: 500,
  phone: 60,
  website: 200,
  taxId: 80,
  invoiceNo: 60,
  paymentMethod: 80,
  notes: 2000,
  label: 80,
  logoData: 65000,
  itemDescription: 300,
  maxItems: 500,
  svgName: 120,
  svgPrompt: 1000,
  svgMarkup: 65000,
} as const;

export const PATTERNS = {
  id: /^[a-zA-Z0-9_-]+$/,
  hexColor: /^#[0-9a-fA-F]{6}$/,
  date: /^(\d{4}-\d{2}-\d{2})?$/,
} as const;

export const CURRENCIES: { code: CurrencyCode; symbol: string; label: string }[] = [
  { code: 'USD', symbol: '$', label: 'USD ($)' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)' },
  { code: 'PKR', symbol: 'Rs ', label: 'PKR (Rs)' },
  { code: 'INR', symbol: '₹', label: 'INR (₹)' },
  { code: 'CAD', symbol: '$', label: 'CAD ($)' },
  { code: 'AUD', symbol: 'A$', label: 'AUD (A$)' },
  { code: 'JPY', symbol: '¥', label: 'JPY (¥)' },
  { code: 'CHF', symbol: 'Fr ', label: 'CHF (Fr)' },
];

export const ACCENT_SWATCHES = [
  { hex: '#087b5a', name: 'Emerald' },
  { hex: '#273b35', name: 'Forest Slate' },
  { hex: '#3656c8', name: 'Cobalt' },
  { hex: '#7544a5', name: 'Plum' },
  { hex: '#b66b37', name: 'Ochre' },
];

const VALID_CURRENCIES = new Set<CurrencyCode>(CURRENCIES.map((c) => c.code));
const VALID_DOC_TYPES = new Set<DocumentType>(['invoice', 'receipt', 'quote', 'payslip']);
const VALID_SUB_TYPES = new Set<SubType>(['standard', 'recurring', 'quote']);
const VALID_FREQUENCIES = new Set<RecurringFrequency>(['none', 'weekly', 'monthly', 'quarterly', 'annually']);
const VALID_STATUSES = new Set<DocumentStatus>(['draft', 'sent', 'paid', 'overdue', 'archived']);
const VALID_TEMPLATES = new Set<TemplateStyle>(['classic', 'modern', 'minimal']);
const VALID_FONTS = new Set<HeadingFont>(['display', 'sans', 'serif']);
const VALID_DISCOUNT_TYPES = new Set<DiscountType>(['flat', 'percent']);

export function clampString(value: string | undefined | null, maxLen: number): string {
  return String(value ?? '').slice(0, maxLen);
}

export function clampNumber(value: unknown, min: number, max: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.min(max, Math.max(min, Math.round(num * 100) / 100));
}

export function generateSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'id';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${cleanPrefix}-${rand}`.slice(0, FIELD_LIMITS.id);
}

export function sanitizeHexColor(value: string, fallback = '#087b5a'): string {
  return PATTERNS.hexColor.test(value) ? value : fallback;
}

export function sanitizeDateString(value: string): string {
  const trimmed = String(value ?? '').trim();
  return PATTERNS.date.test(trimmed) ? trimmed : '';
}

export function sanitizeSvgMarkup(rawSvg: string): string {
  if (!rawSvg) return '';
  const cleaned = DOMPurify.sanitize(rawSvg, {
    USE_PROFILES: { svg: true, svgFilters: false },
    FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed', 'link'],
    FORBID_ATTR: ['onload', 'onerror', 'onclick', 'onmouseover', 'onfocus', 'href', 'xlink:href'],
  });
  return cleaned.trim().slice(0, FIELD_LIMITS.svgMarkup);
}

export function sanitizeLogoData(raw: string): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/png;base64,') || trimmed.startsWith('data:image/jpeg;base64,') || trimmed.startsWith('data:image/webp;base64,')) {
    return trimmed.length <= FIELD_LIMITS.logoData ? trimmed : '';
  }
  if (trimmed.includes('<svg')) {
    return sanitizeSvgMarkup(trimmed);
  }
  return '';
}

export function computeTotals(draft: Pick<InvoiceDraft, 'items' | 'discountValue' | 'discountType' | 'taxRate' | 'showTax' | 'shippingAmount' | 'showShipping'>): ComputedTotals {
  const subtotal = draft.items.reduce((sum, item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const rate = Math.max(0, Number(item.rate) || 0);
    return sum + qty * rate;
  }, 0);

  const rawDiscount = Math.max(0, Number(draft.discountValue) || 0);
  const discountAmount =
    draft.discountType === 'percent'
      ? Math.min(subtotal, (subtotal * Math.min(100, rawDiscount)) / 100)
      : Math.min(subtotal, rawDiscount);

  const taxableBase = Math.max(0, subtotal - discountAmount);
  const taxRate = draft.showTax ? Math.min(100, Math.max(0, Number(draft.taxRate) || 0)) : 0;
  const taxAmount = (taxableBase * taxRate) / 100;
  const shipping = draft.showShipping ? Math.max(0, Number(draft.shippingAmount) || 0) : 0;
  const total = Math.max(0, taxableBase + taxAmount + shipping);

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    discountAmount: Math.round(discountAmount * 100) / 100,
    taxableBase: Math.round(taxableBase * 100) / 100,
    taxAmount: Math.round(taxAmount * 100) / 100,
    shipping: Math.round(shipping * 100) / 100,
    total: Math.round(total * 100) / 100,
  };
}

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const entry = CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];
  const decimals = currency === 'JPY' ? 0 : 2;
  const formatted = Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${entry.symbol}${formatted}`;
}

export function toIsoDate(date: Date): string {
  const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return adjusted.toISOString().slice(0, 10);
}

export function getDefaultLabels(docType: DocumentType): {
  labelTitle: string;
  labelBillTo: string;
  labelNotes: string;
  labelTotal: string;
  prefix: string;
} {
  switch (docType) {
    case 'receipt':
      return {
        labelTitle: 'RECEIPT',
        labelBillTo: 'RECEIVED FROM',
        labelNotes: 'Payment notes',
        labelTotal: 'Amount paid',
        prefix: 'REC-2026-',
      };
    case 'quote':
      return {
        labelTitle: 'QUOTATION',
        labelBillTo: 'PREPARED FOR',
        labelNotes: 'Terms & validity',
        labelTotal: 'Estimated total',
        prefix: 'QUO-2026-',
      };
    case 'payslip':
      return {
        labelTitle: 'PAY SLIP',
        labelBillTo: 'EMPLOYEE',
        labelNotes: 'Payroll notes',
        labelTotal: 'Net pay',
        prefix: 'PAY-2026-',
      };
    default:
      return {
        labelTitle: 'INVOICE',
        labelBillTo: 'BILL TO',
        labelNotes: 'Notes',
        labelTotal: 'Total due',
        prefix: 'INV-2026-',
      };
  }
}

export function createDefaultDraft(docType: DocumentType = 'invoice', profile?: Partial<BusinessProfileData>): InvoiceDraft {
  const today = new Date();
  const due = new Date(today);
  due.setDate(due.getDate() + (docType === 'quote' ? 30 : 14));
  const labels = getDefaultLabels(docType);

  const defaultItems: LineItemDraft[] =
    docType === 'payslip'
      ? [
          { id: generateSafeId('item'), description: 'Base monthly salary', quantity: 1, rate: 4800 },
          { id: generateSafeId('item'), description: 'Remote workspace stipend', quantity: 1, rate: 200 },
        ]
      : docType === 'receipt'
        ? [{ id: generateSafeId('item'), description: 'Website design milestone (paid in full)', quantity: 1, rate: 500 }]
        : [{ id: generateSafeId('item'), description: 'Website design', quantity: 1, rate: 500 }];

  return {
    id: generateSafeId('doc'),
    docType,
    subType: docType === 'quote' ? 'quote' : 'standard',
    recurringFrequency: 'none',
    status: docType === 'receipt' ? 'paid' : 'draft',
    template: profile?.defaultTemplate ?? 'classic',
    headingFont: 'display',
    accentColor: sanitizeHexColor(profile?.defaultAccent ?? '#087b5a'),
    invoiceNo: `${labels.prefix}001`,
    currency: profile?.defaultCurrency ?? 'USD',
    issueDate: toIsoDate(today),
    dueDate: toIsoDate(due),
    businessName: profile?.businessName || 'Your Business Name',
    businessEmail: profile?.email || 'hello@example.com',
    businessAddress: profile?.address || '123 Business Street\nCity, Country',
    businessPhone: profile?.phone || '',
    businessWebsite: profile?.website || '',
    businessTaxId: profile?.taxId || '',
    clientName: docType === 'payslip' ? 'Alex Rivera' : 'Client Name',
    clientEmail: '',
    clientAddress: '',
    paymentMethod: docType === 'receipt' ? 'Bank transfer' : docType === 'payslip' ? 'Direct deposit' : '',
    taxRate: 0,
    discountValue: 0,
    discountType: 'flat',
    shippingAmount: 0,
    showTax: true,
    showDueDate: docType !== 'receipt',
    showShipping: false,
    showStamp: docType === 'receipt',
    notes:
      profile?.defaultNotes ||
      (docType === 'quote'
        ? 'This quotation is valid for 30 days from the issue date.'
        : docType === 'receipt'
          ? 'Payment received with thanks. Please retain this receipt for your records.'
          : docType === 'payslip'
            ? 'Direct deposit processed to account on file.'
            : 'Thank you for your business!'),
    labelTitle: labels.labelTitle,
    labelBillTo: labels.labelBillTo,
    labelNotes: labels.labelNotes,
    labelTotal: labels.labelTotal,
    logoData: profile?.logoSvg ? sanitizeLogoData(profile.logoSvg) : '',
    items: defaultItems,
    isPersisted: false,
  };
}

export function normalizeDocumentForFirestore(ownerId: string, draft: InvoiceDraft) {
  const safeItems = draft.items.slice(0, FIELD_LIMITS.maxItems).map((item, index) => ({
    id: PATTERNS.id.test(item.id) ? item.id.slice(0, FIELD_LIMITS.id) : generateSafeId(`item${index}`),
    description: clampString(item.description, FIELD_LIMITS.itemDescription),
    quantity: clampNumber(item.quantity, 0, 1_000_000),
    rate: clampNumber(item.rate, 0, 100_000_000),
    sortOrder: index,
  }));

  const normalizedDraft: InvoiceDraft = {
    ...draft,
    id: PATTERNS.id.test(draft.id) ? draft.id.slice(0, FIELD_LIMITS.id) : generateSafeId('doc'),
    docType: VALID_DOC_TYPES.has(draft.docType) ? draft.docType : 'invoice',
    subType: VALID_SUB_TYPES.has(draft.subType) ? draft.subType : 'standard',
    recurringFrequency: VALID_FREQUENCIES.has(draft.recurringFrequency) ? draft.recurringFrequency : 'none',
    status: VALID_STATUSES.has(draft.status) ? draft.status : 'draft',
    template: VALID_TEMPLATES.has(draft.template) ? draft.template : 'classic',
    headingFont: VALID_FONTS.has(draft.headingFont) ? draft.headingFont : 'display',
    accentColor: sanitizeHexColor(draft.accentColor),
    currency: VALID_CURRENCIES.has(draft.currency) ? draft.currency : 'USD',
    discountType: VALID_DISCOUNT_TYPES.has(draft.discountType) ? draft.discountType : 'flat',
    taxRate: clampNumber(draft.taxRate, 0, 100),
    discountValue: clampNumber(draft.discountValue, 0, 100_000_000),
    shippingAmount: clampNumber(draft.shippingAmount, 0, 100_000_000),
    items: safeItems,
  };

  const totals = computeTotals(normalizedDraft);

  return {
    docId: normalizedDraft.id,
    documentFields: {
      ownerId: clampString(ownerId, FIELD_LIMITS.id),
      docType: normalizedDraft.docType,
      subType: normalizedDraft.subType,
      recurringFrequency: normalizedDraft.recurringFrequency,
      status: normalizedDraft.status,
      template: normalizedDraft.template,
      headingFont: normalizedDraft.headingFont,
      accentColor: normalizedDraft.accentColor,
      invoiceNo: clampString(normalizedDraft.invoiceNo, FIELD_LIMITS.invoiceNo),
      currency: normalizedDraft.currency,
      issueDate: sanitizeDateString(normalizedDraft.issueDate),
      dueDate: sanitizeDateString(normalizedDraft.dueDate),
      businessName: clampString(normalizedDraft.businessName, FIELD_LIMITS.businessName),
      businessEmail: clampString(normalizedDraft.businessEmail, FIELD_LIMITS.email),
      businessAddress: clampString(normalizedDraft.businessAddress, FIELD_LIMITS.address),
      businessPhone: clampString(normalizedDraft.businessPhone, FIELD_LIMITS.phone),
      businessWebsite: clampString(normalizedDraft.businessWebsite, FIELD_LIMITS.website),
      businessTaxId: clampString(normalizedDraft.businessTaxId, FIELD_LIMITS.taxId),
      clientName: clampString(normalizedDraft.clientName, FIELD_LIMITS.clientName),
      clientEmail: clampString(normalizedDraft.clientEmail, FIELD_LIMITS.email),
      clientAddress: clampString(normalizedDraft.clientAddress, FIELD_LIMITS.address),
      paymentMethod: clampString(normalizedDraft.paymentMethod, FIELD_LIMITS.paymentMethod),
      taxRate: normalizedDraft.taxRate,
      discountValue: normalizedDraft.discountValue,
      discountType: normalizedDraft.discountType,
      shippingAmount: normalizedDraft.shippingAmount,
      showTax: Boolean(normalizedDraft.showTax),
      showDueDate: Boolean(normalizedDraft.showDueDate),
      showShipping: Boolean(normalizedDraft.showShipping),
      showStamp: Boolean(normalizedDraft.showStamp),
      notes: clampString(normalizedDraft.notes, FIELD_LIMITS.notes),
      labelTitle: clampString(normalizedDraft.labelTitle, FIELD_LIMITS.label),
      labelBillTo: clampString(normalizedDraft.labelBillTo, FIELD_LIMITS.label),
      labelNotes: clampString(normalizedDraft.labelNotes, FIELD_LIMITS.label),
      labelTotal: clampString(normalizedDraft.labelTotal, FIELD_LIMITS.label),
      subtotal: clampNumber(totals.subtotal, 0, 10_000_000_000),
      taxAmount: clampNumber(totals.taxAmount, 0, 10_000_000_000),
      total: clampNumber(totals.total, 0, 10_000_000_000),
      logoData: sanitizeLogoData(normalizedDraft.logoData),
      itemCount: safeItems.length,
    },
    items: safeItems,
    totals,
  };
}

export function normalizeProfileForFirestore(ownerId: string, profile: BusinessProfileData) {
  return {
    ownerId: clampString(ownerId, FIELD_LIMITS.id),
    businessName: clampString(profile.businessName, FIELD_LIMITS.businessName),
    email: clampString(profile.email, FIELD_LIMITS.email),
    address: clampString(profile.address, FIELD_LIMITS.address),
    phone: clampString(profile.phone, FIELD_LIMITS.phone),
    website: clampString(profile.website, FIELD_LIMITS.website),
    taxId: clampString(profile.taxId, FIELD_LIMITS.taxId),
    defaultCurrency: VALID_CURRENCIES.has(profile.defaultCurrency) ? profile.defaultCurrency : 'USD',
    defaultAccent: sanitizeHexColor(profile.defaultAccent),
    defaultTemplate: VALID_TEMPLATES.has(profile.defaultTemplate) ? profile.defaultTemplate : 'classic',
    defaultNotes: clampString(profile.defaultNotes, FIELD_LIMITS.notes),
    logoSvg: sanitizeLogoData(profile.logoSvg),
  };
}

/**
 * Parse tab-separated (Excel / Google Sheets) or CSV pasted rows into invoice line items.
 */
export function parseSpreadsheetRows(rawText: string): LineItemDraft[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const parsed: LineItemDraft[] = [];

  for (const line of lines) {
    const delimiter = line.includes('\t') ? '\t' : ',';
    const cells = line.split(delimiter).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cells.length === 0) continue;

    // Skip obvious header rows
    const firstLower = cells[0].toLowerCase();
    if (
      (firstLower === 'description' || firstLower === 'item' || firstLower === 'service') &&
      cells.length >= 2 &&
      Number.isNaN(Number(cells[1].replace(/[^0-9.-]/g, '')))
    ) {
      continue;
    }

    const cleanNum = (val: string | undefined, fallback: number) => {
      if (!val) return fallback;
      const num = Number(val.replace(/[^0-9.-]/g, ''));
      return Number.isFinite(num) && num >= 0 ? num : fallback;
    };

    const description = clampString(cells[0], FIELD_LIMITS.itemDescription);
    if (!description) continue;

    let quantity = 1;
    let rate = 0;

    if (cells.length === 2) {
      rate = cleanNum(cells[1], 0);
    } else if (cells.length >= 3) {
      quantity = cleanNum(cells[1], 1);
      rate = cleanNum(cells[2], 0);
    }

    parsed.push({
      id: generateSafeId('item'),
      description,
      quantity,
      rate,
    });
  }

  return parsed.slice(0, 100);
}
