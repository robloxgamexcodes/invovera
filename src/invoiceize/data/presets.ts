import type { DocumentType, InvoiceDraft } from '../types';
import { generateSafeId, toIsoDate } from '../lib/validation';

export interface TemplatePreset {
  id: string;
  name: string;
  category: DocumentType;
  summary: string;
  accentColor: string;
  template: 'classic' | 'modern' | 'minimal';
  build: () => InvoiceDraft;
}

function dates(offsetDays: number) {
  const today = new Date();
  const due = new Date(today);
  due.setDate(due.getDate() + offsetDays);
  return { issueDate: toIsoDate(today), dueDate: toIsoDate(due) };
}

export const TEMPLATE_PRESETS: TemplatePreset[] = [
  {
    id: 'freelance-web',
    name: 'Freelance Web Design',
    category: 'invoice',
    summary: 'Clean editorial billing for design sprints, frontend builds, and launch handoff.',
    accentColor: '#087b5a',
    template: 'classic',
    build: () => ({
      id: generateSafeId('doc'),
      docType: 'invoice',
      subType: 'standard',
      recurringFrequency: 'none',
      status: 'draft',
      template: 'classic',
      headingFont: 'display',
      accentColor: '#087b5a',
      invoiceNo: 'INV-2026-104',
      currency: 'USD',
      ...dates(14),
      businessName: 'Alder & Pine Studio',
      businessEmail: 'billing@alderpine.co',
      businessAddress: '418 NW Everett St, Suite 300\nPortland, OR 97209',
      businessPhone: '+1 (503) 555-0194',
      businessWebsite: 'alderpine.co',
      businessTaxId: 'EIN 84-2910442',
      clientName: 'Northwind Roasters',
      clientEmail: 'accounts@northwindroasters.com',
      clientAddress: '720 Ballard Ave NW\nSeattle, WA 98107',
      paymentMethod: 'ACH bank transfer',
      taxRate: 0,
      discountValue: 0,
      discountType: 'flat',
      shippingAmount: 0,
      showTax: true,
      showDueDate: true,
      showShipping: false,
      showStamp: false,
      notes: 'Thank you for partnering with us. Please remit payment via ACH within 14 days quoting INV-2026-104.',
      labelTitle: 'INVOICE',
      labelBillTo: 'BILL TO',
      labelNotes: 'Notes',
      labelTotal: 'Total due',
      logoData: '',
      items: [
        { id: generateSafeId('item'), description: 'Marketing website UX & visual direction', quantity: 1, rate: 2400 },
        { id: generateSafeId('item'), description: 'Responsive frontend engineering (hours)', quantity: 18, rate: 125 },
        { id: generateSafeId('item'), description: 'Performance audit & launch checklist', quantity: 1, rate: 450 },
      ],
    }),
  },
  {
    id: 'monthly-retainer',
    name: 'Monthly Advisory Retainer',
    category: 'invoice',
    summary: 'Recurring monthly invoice styled in Modern layout with structured summary band.',
    accentColor: '#273b35',
    template: 'modern',
    build: () => ({
      id: generateSafeId('doc'),
      docType: 'invoice',
      subType: 'recurring',
      recurringFrequency: 'monthly',
      status: 'sent',
      template: 'modern',
      headingFont: 'sans',
      accentColor: '#273b35',
      invoiceNo: 'INV-2026-105',
      currency: 'EUR',
      ...dates(15),
      businessName: 'Lindholm Advisory GmbH',
      businessEmail: 'finance@lindholmadvisory.de',
      businessAddress: 'Torstraße 112\n10119 Berlin, Germany',
      businessPhone: '+49 30 5557 1820',
      businessWebsite: 'lindholmadvisory.de',
      businessTaxId: 'DE319482710',
      clientName: 'Kestrel Mobility BV',
      clientEmail: 'ap@kestrelmobility.eu',
      clientAddress: 'Herengracht 450\n1017 CA Amsterdam',
      paymentMethod: 'SEPA transfer',
      taxRate: 19,
      discountValue: 0,
      discountType: 'flat',
      shippingAmount: 0,
      showTax: true,
      showDueDate: true,
      showShipping: false,
      showStamp: false,
      notes: 'Recurring monthly retainer. Reverse-charge notice applies where eligible under EU VAT Directive.',
      labelTitle: 'INVOICE',
      labelBillTo: 'BILL TO',
      labelNotes: 'Payment instructions',
      labelTotal: 'Total due',
      logoData: '',
      items: [
        { id: generateSafeId('item'), description: 'Product strategy & roadmap retainer', quantity: 1, rate: 3600 },
        { id: generateSafeId('item'), description: 'Bi-weekly leadership workshop facilitation', quantity: 2, rate: 450 },
      ],
    }),
  },
  {
    id: 'project-quotation',
    name: 'Brand Identity Quotation',
    category: 'quote',
    summary: 'Minimal editorial proposal estimate with 30-day validity and 10% bundle discount.',
    accentColor: '#3656c8',
    template: 'minimal',
    build: () => ({
      id: generateSafeId('doc'),
      docType: 'quote',
      subType: 'quote',
      recurringFrequency: 'none',
      status: 'draft',
      template: 'minimal',
      headingFont: 'display',
      accentColor: '#3656c8',
      invoiceNo: 'QUO-2026-042',
      currency: 'GBP',
      ...dates(30),
      businessName: 'Mercer Type Foundry',
      businessEmail: 'studio@mercertype.co.uk',
      businessAddress: '19 Redchurch Street\nLondon E2 7DJ',
      businessPhone: '+44 20 7946 0218',
      businessWebsite: 'mercertype.co.uk',
      businessTaxId: 'GB 284 9104 33',
      clientName: 'Harbour Books Ltd',
      clientEmail: 'editorial@harbourbooks.co.uk',
      clientAddress: '8 King Street\nBristol BS1 4EF',
      paymentMethod: '50% deposit upon approval',
      taxRate: 20,
      discountValue: 10,
      discountType: 'percent',
      shippingAmount: 0,
      showTax: true,
      showDueDate: true,
      showShipping: false,
      showStamp: false,
      notes: 'This estimate is valid for 30 days. Work begins within one week of written approval and deposit.',
      labelTitle: 'QUOTATION',
      labelBillTo: 'PREPARED FOR',
      labelNotes: 'Terms & validity',
      labelTotal: 'Estimated total',
      logoData: '',
      items: [
        { id: generateSafeId('item'), description: 'Discovery, positioning & typographic audit', quantity: 1, rate: 1200 },
        { id: generateSafeId('item'), description: 'Primary wordmark, monogram & layered SVG kit', quantity: 1, rate: 2200 },
        { id: generateSafeId('item'), description: 'Brand guidelines manual (PDF)', quantity: 1, rate: 900 },
      ],
    }),
  },
  {
    id: 'payment-receipt',
    name: 'Paid Service Receipt',
    category: 'receipt',
    summary: 'Clean proof-of-payment receipt featuring the bordered PAID stamp and payment method.',
    accentColor: '#087b5a',
    template: 'classic',
    build: () => ({
      id: generateSafeId('doc'),
      docType: 'receipt',
      subType: 'standard',
      recurringFrequency: 'none',
      status: 'paid',
      template: 'classic',
      headingFont: 'serif',
      accentColor: '#087b5a',
      invoiceNo: 'REC-2026-089',
      currency: 'USD',
      ...dates(0),
      businessName: 'Cedar Architecture Workshop',
      businessEmail: 'hello@cedarworkshop.io',
      businessAddress: '904 Congress Ave\nAustin, TX 78701',
      businessPhone: '+1 (512) 555-0147',
      businessWebsite: '',
      businessTaxId: '',
      clientName: 'Sora Kitchen Group',
      clientEmail: 'ops@sorakitchen.com',
      clientAddress: '1602 E 6th St\nAustin, TX 78702',
      paymentMethod: 'Card ending in 4242',
      taxRate: 8.25,
      discountValue: 0,
      discountType: 'flat',
      shippingAmount: 0,
      showTax: true,
      showDueDate: false,
      showShipping: false,
      showStamp: true,
      notes: 'Payment received in full. Keep this receipt for your bookkeeping records.',
      labelTitle: 'RECEIPT',
      labelBillTo: 'RECEIVED FROM',
      labelNotes: 'Payment notes',
      labelTotal: 'Amount paid',
      logoData: '',
      items: [
        { id: generateSafeId('item'), description: 'Schematic interior floorplan consultation', quantity: 1, rate: 1400 },
        { id: generateSafeId('item'), description: 'Printed architectural sample boards', quantity: 2, rate: 95 },
      ],
    }),
  },
  {
    id: 'contractor-goods',
    name: 'Contractor Materials & Labor',
    category: 'invoice',
    summary: 'Itemized labor, parts, and delivery shipping breakdown for field contractors.',
    accentColor: '#b66b37',
    template: 'modern',
    build: () => ({
      id: generateSafeId('doc'),
      docType: 'invoice',
      subType: 'standard',
      recurringFrequency: 'none',
      status: 'draft',
      template: 'modern',
      headingFont: 'display',
      accentColor: '#b66b37',
      invoiceNo: 'INV-2026-218',
      currency: 'CAD',
      ...dates(10),
      businessName: 'Copperline Millwork',
      businessEmail: 'invoices@copperlinemillwork.ca',
      businessAddress: '215 Industrial Ave\nVancouver, BC V6A 2P8',
      businessPhone: '+1 (604) 555-0162',
      businessWebsite: '',
      businessTaxId: 'GST 81204-5521',
      clientName: 'Bramble Cafe',
      clientEmail: 'manager@bramblecafe.ca',
      clientAddress: '3312 Main St\nVancouver, BC V5V 3M7',
      paymentMethod: 'Interac e-Transfer',
      taxRate: 5,
      discountValue: 150,
      discountType: 'flat',
      shippingAmount: 120,
      showTax: true,
      showDueDate: true,
      showShipping: true,
      showStamp: false,
      notes: 'All white oak shelving includes a two-year workmanship guarantee.',
      labelTitle: 'INVOICE',
      labelBillTo: 'BILL TO',
      labelNotes: 'Notes',
      labelTotal: 'Total due',
      logoData: '',
      items: [
        { id: generateSafeId('item'), description: 'Custom white oak wall shelving (linear ft)', quantity: 16, rate: 95 },
        { id: generateSafeId('item'), description: 'On-site installation labor (hours)', quantity: 8, rate: 110 },
        { id: generateSafeId('item'), description: 'Matte brass wall brackets', quantity: 12, rate: 28 },
      ],
    }),
  },
  {
    id: 'monthly-payslip',
    name: 'Monthly Employee Pay Slip',
    category: 'payslip',
    summary: 'Clear earnings statement with withholdings percentage and net pay summary.',
    accentColor: '#7544a5',
    template: 'minimal',
    build: () => ({
      id: generateSafeId('doc'),
      docType: 'payslip',
      subType: 'standard',
      recurringFrequency: 'monthly',
      status: 'paid',
      template: 'minimal',
      headingFont: 'sans',
      accentColor: '#7544a5',
      invoiceNo: 'PAY-2026-12',
      currency: 'USD',
      ...dates(0),
      businessName: 'Fieldnote Software Inc.',
      businessEmail: 'payroll@fieldnote.app',
      businessAddress: '548 Market St, PMB 41200\nSan Francisco, CA 94104',
      businessPhone: '',
      businessWebsite: 'fieldnote.app',
      businessTaxId: 'EIN 91-4402819',
      clientName: 'Maya Patel — Senior Designer',
      clientEmail: 'maya@fieldnote.app',
      clientAddress: 'Employee ID: EMP-014\nPay period: Dec 1 – Dec 31, 2026',
      paymentMethod: 'Direct deposit (•••• 8831)',
      taxRate: 0,
      discountValue: 1120,
      discountType: 'flat',
      shippingAmount: 0,
      showTax: false,
      showDueDate: false,
      showShipping: false,
      showStamp: false,
      notes: 'Discount line reflects total federal, state, and benefit withholdings for this pay cycle.',
      labelTitle: 'PAY SLIP',
      labelBillTo: 'EMPLOYEE',
      labelNotes: 'Payroll notes',
      labelTotal: 'Net pay',
      logoData: '',
      items: [
        { id: generateSafeId('item'), description: 'Base monthly salary', quantity: 1, rate: 6200 },
        { id: generateSafeId('item'), description: 'Home office & internet allowance', quantity: 1, rate: 175 },
      ],
    }),
  },
];

export interface StarterSvgTemplate {
  id: string;
  name: string;
  description: string;
  build: (businessName: string, accent: string) => string;
}

function initialsFrom(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'IN';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export const STARTER_SVG_TEMPLATES: StarterSvgTemplate[] = [
  {
    id: 'editorial-wordmark',
    name: 'Geometric Monogram Lockup',
    description: 'Four cleanly separated layers: tile frame, inner emblem, business wordmark, and subtitle.',
    build: (businessName, accent) => {
      const label = escapeXml((businessName || 'Your Studio').slice(0, 24));
      const initials = escapeXml(initialsFrom(businessName || 'Your Studio'));
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 84" width="320" height="84">
  <g id="Emblem-Tile">
    <rect x="6" y="12" width="60" height="60" rx="12" fill="${accent}" />
  </g>
  <g id="Emblem-Inner">
    <rect x="16" y="22" width="40" height="40" rx="7" fill="none" stroke="#ffffff" stroke-width="2.5" />
    <text x="36" y="49" text-anchor="middle" font-family="Georgia, serif" font-size="20" font-weight="700" fill="#ffffff">${initials}</text>
  </g>
  <g id="Brand-Wordmark">
    <text x="82" y="45" font-family="Georgia, serif" font-size="23" font-weight="700" fill="#202522">${label}</text>
  </g>
  <g id="Tagline-Rule">
    <rect x="82" y="54" width="36" height="2.5" rx="1" fill="${accent}" />
    <text x="126" y="60" font-family="Arial, sans-serif" font-size="10" letter-spacing="1.6" fill="#646c66">INVOICE STUDIO</text>
  </g>
</svg>`;
    },
  },
  {
    id: 'minimal-crest',
    name: 'Editorial Seal Crest',
    description: 'Circular double-ring seal for studios, architects, and advisory invoices.',
    build: (businessName, accent) => {
      const label = escapeXml((businessName || 'Studio Mark').slice(0, 22));
      const initials = escapeXml(initialsFrom(businessName || 'Studio Mark'));
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 84" width="320" height="84">
  <g id="Outer-Ring">
    <circle cx="40" cy="42" r="32" fill="none" stroke="${accent}" stroke-width="2.5" />
    <circle cx="40" cy="42" r="25" fill="none" stroke="${accent}" stroke-width="1" stroke-dasharray="3 3" />
  </g>
  <g id="Seal-Core">
    <text x="40" y="49" text-anchor="middle" font-family="Georgia, serif" font-size="19" font-weight="700" fill="${accent}">${initials}</text>
  </g>
  <g id="Title-Copy">
    <text x="88" y="40" font-family="Georgia, serif" font-size="21" font-weight="600" fill="#202522">${label}</text>
    <text x="88" y="58" font-family="Arial, sans-serif" font-size="10" letter-spacing="1.8" fill="#646c66">EST. 2026</text>
  </g>
</svg>`;
    },
  },
  {
    id: 'ledger-bars',
    name: 'Ledger Grid Mark',
    description: 'Sharp overlapping grid bars paired with modern grotesque typography.',
    build: (businessName, accent) => {
      const label = escapeXml((businessName || 'Ledger Co.').slice(0, 22));
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 84" width="320" height="84">
  <g id="Grid-Back">
    <rect x="8" y="16" width="24" height="52" rx="4" fill="#202522" />
  </g>
  <g id="Grid-Accent-Top">
    <rect x="38" y="16" width="24" height="22" rx="4" fill="${accent}" />
  </g>
  <g id="Grid-Accent-Bottom">
    <rect x="38" y="44" width="24" height="24" rx="4" fill="${accent}" opacity="0.35" />
  </g>
  <g id="Company-Name">
    <text x="78" y="49" font-family="Arial, sans-serif" font-size="24" font-weight="700" fill="#202522">${label}</text>
  </g>
</svg>`;
    },
  },
];
