export type DocumentType = 'invoice' | 'receipt' | 'quote' | 'payslip';
export type SubType = 'standard' | 'recurring' | 'quote';
export type RecurringFrequency = 'none' | 'weekly' | 'monthly' | 'quarterly' | 'annually';
export type DocumentStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'archived';
export type TemplateStyle = 'classic' | 'modern' | 'minimal';
export type HeadingFont = 'display' | 'sans' | 'serif';
export type DiscountType = 'flat' | 'percent';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'PKR' | 'INR' | 'CAD' | 'AUD' | 'JPY' | 'CHF';
export type ActiveView = 'generator' | 'library' | 'templates' | 'svg-studio';

export interface LineItemDraft {
  id: string;
  description: string;
  quantity: number;
  rate: number;
}

export interface InvoiceDraft {
  id: string;
  docType: DocumentType;
  subType: SubType;
  recurringFrequency: RecurringFrequency;
  status: DocumentStatus;
  template: TemplateStyle;
  headingFont: HeadingFont;
  accentColor: string;
  invoiceNo: string;
  currency: CurrencyCode;
  issueDate: string;
  dueDate: string;
  businessName: string;
  businessEmail: string;
  businessAddress: string;
  businessPhone: string;
  businessWebsite: string;
  businessTaxId: string;
  clientName: string;
  clientEmail: string;
  clientAddress: string;
  paymentMethod: string;
  taxRate: number;
  discountValue: number;
  discountType: DiscountType;
  shippingAmount: number;
  showTax: boolean;
  showDueDate: boolean;
  showShipping: boolean;
  showStamp: boolean;
  notes: string;
  labelTitle: string;
  labelBillTo: string;
  labelNotes: string;
  labelTotal: string;
  logoData: string;
  items: LineItemDraft[];
  isPersisted?: boolean;
  updatedAtLabel?: string;
}

export interface SavedDocumentSummary extends Omit<InvoiceDraft, 'items'> {
  subtotal: number;
  taxAmount: number;
  total: number;
  itemCount: number;
  source: 'cloud' | 'local';
  items?: LineItemDraft[];
  updatedAtMs: number;
}

export interface BusinessProfileData {
  businessName: string;
  email: string;
  address: string;
  phone: string;
  website: string;
  taxId: string;
  defaultCurrency: CurrencyCode;
  defaultAccent: string;
  defaultTemplate: TemplateStyle;
  defaultNotes: string;
  logoSvg: string;
}

export interface SavedSvgAsset {
  id: string;
  name: string;
  prompt: string;
  svgMarkup: string;
  source: 'cloud' | 'local';
  updatedAtMs: number;
}

export interface ComputedTotals {
  subtotal: number;
  discountAmount: number;
  taxableBase: number;
  taxAmount: number;
  shipping: number;
  total: number;
}
