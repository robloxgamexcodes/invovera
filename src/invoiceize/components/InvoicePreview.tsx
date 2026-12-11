import { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  RotateCcw,
  Save,
} from 'lucide-react';
import type { HeadingFont, InvoiceDraft, TemplateStyle } from '../types';
import { buildStandaloneInvoiceHtml, triggerFileDownload } from '../lib/exportHtml';
import { computeTotals, formatMoney, sanitizeLogoData } from '../lib/validation';

interface InvoicePreviewProps {
  draft: InvoiceDraft;
  onChange: (updater: (prev: InvoiceDraft) => InvoiceDraft) => void;
  onSaveDocument: () => void;
  onResetDraft: () => void;
  savingDoc: boolean;
  saveFeedback: string | null;
  isSignedIn: boolean;
}

const SWATCH_CLASSES: { hex: string; name: string; bgClass: string }[] = [
  { hex: '#087b5a', name: 'Emerald', bgClass: 'bg-[#087b5a]' },
  { hex: '#273b35', name: 'Forest Slate', bgClass: 'bg-[#273b35]' },
  { hex: '#3656c8', name: 'Cobalt', bgClass: 'bg-[#3656c8]' },
  { hex: '#7544a5', name: 'Plum', bgClass: 'bg-[#7544a5]' },
  { hex: '#b66b37', name: 'Ochre', bgClass: 'bg-[#b66b37]' },
];

export function InvoicePreview({
  draft,
  onChange,
  onSaveDocument,
  onResetDraft,
  savingDoc,
  saveFeedback,
  isSignedIn,
}: InvoicePreviewProps) {
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const totals = computeTotals(draft);
  const money = (n: number) => formatMoney(n, draft.currency);
  const safeLogo = sanitizeLogoData(draft.logoData);

  const headingFontClass =
    draft.headingFont === 'sans'
      ? 'font-sans'
      : draft.headingFont === 'serif'
        ? 'font-serif-editorial'
        : 'font-display';

  const dueLabel =
    draft.docType === 'quote'
      ? 'Valid until'
      : draft.docType === 'payslip'
        ? 'Period end'
        : 'Due';

  const stampLabel =
    draft.docType === 'receipt' || draft.status === 'paid'
      ? 'PAID'
      : draft.status.toUpperCase();

  const handleCopySummary = async () => {
    const summary = [
      `${draft.labelTitle || 'INVOICE'} ${draft.invoiceNo}`,
      `From: ${draft.businessName}`,
      `To: ${draft.clientName}`,
      draft.issueDate ? `Date: ${draft.issueDate}` : '',
      draft.showDueDate && draft.dueDate ? `${dueLabel}: ${draft.dueDate}` : '',
      `Items: ${draft.items.length}`,
      `${draft.labelTotal || 'Total due'}: ${money(totals.total)}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadHtml = () => {
    const html = buildStandaloneInvoiceHtml(draft);
    const slug = (draft.invoiceNo || draft.docType).replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase();
    triggerFileDownload(html, `${slug}.html`, 'text/html;charset=utf-8');
  };

  const templates: { id: TemplateStyle; label: string }[] = [
    { id: 'classic', label: 'Classic' },
    { id: 'modern', label: 'Modern' },
    { id: 'minimal', label: 'Minimal' },
  ];

  const fonts: { id: HeadingFont; label: string }[] = [
    { id: 'display', label: 'Display' },
    { id: 'sans', label: 'Sans' },
    { id: 'serif', label: 'Serif' },
  ];

  return (
    <div className="min-w-0 lg:sticky lg:top-6 space-y-3">
      {/* Preview toolbar */}
      <div className="no-print space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-[#202522]">Live invoice preview</span>
          <div className="flex items-center gap-1.5" role="group" aria-label="Accent color">
            {SWATCH_CLASSES.map((swatch) => {
              const selected = draft.accentColor.toLowerCase() === swatch.hex;
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.name}
                  aria-label={`Select ${swatch.name} accent color`}
                  aria-pressed={selected}
                  onClick={() => onChange((prev) => ({ ...prev, accentColor: swatch.hex }))}
                  className={`w-4 h-4 rounded-full border-2 border-white transition-transform hover:scale-110 ${swatch.bgClass} ${
                    selected ? 'ring-2 ring-[#2f4239]' : 'ring-1 ring-[#d3d9d2]'
                  }`}
                />
              );
            })}
            <label
              title="Custom brand color"
              className="relative w-4 h-4 rounded-full border border-dashed border-[#8a948d] flex items-center justify-center cursor-pointer overflow-hidden text-[9px] text-[#555f58]"
            >
              +
              <input
                type="color"
                aria-label="Pick custom accent color"
                value={draft.accentColor}
                onChange={(e) => onChange((prev) => ({ ...prev, accentColor: e.target.value }))}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center rounded-lg bg-[#eaeae3] p-0.5" role="group" aria-label="Template style">
            {templates.map((tpl) => {
              const active = draft.template === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onChange((prev) => ({ ...prev, template: tpl.id }))}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                    active ? 'bg-white text-[#202522]' : 'text-[#5f6862] hover:text-[#202522]'
                  }`}
                >
                  {tpl.label}
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center rounded-lg bg-[#eaeae3] p-0.5" role="group" aria-label="Heading font">
            {fonts.map((font) => {
              const active = draft.headingFont === font.id;
              return (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => onChange((prev) => ({ ...prev, headingFont: font.id }))}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                    active ? 'bg-white text-[#202522]' : 'text-[#5f6862] hover:text-[#202522]'
                  }`}
                >
                  {font.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Archival preview backdrop */}
      <div className="print-only-container bg-[#eaeae3] rounded-xl p-4 sm:p-6 flex justify-center">
        <article
          id="invoice-sheet"
          className={`w-full max-w-[520px] min-h-[540px] bg-white shadow-[0_6px_24px_rgba(32,37,34,0.08)] p-6 sm:p-8 text-[#323a35] text-[10.5px] leading-relaxed flex flex-col ${
            draft.template === 'modern' ? 'accent-border-top-bar' : ''
          }`}
        >
          {/* Sheet header */}
          <div
            className={`flex justify-between items-start gap-4 pb-4 ${
              draft.template === 'classic'
                ? 'accent-border-bottom'
                : 'border-b border-[#e8ebe6]'
            }`}
          >
            <div className="min-w-0 max-w-[60%]">
              {safeLogo ? (
                <div className="mb-1.5">
                  {safeLogo.startsWith('data:image/') ? (
                    <img
                      src={safeLogo}
                      alt={draft.businessName || 'Business logo'}
                      referrerPolicy="no-referrer"
                      className="max-h-11 max-w-[175px] object-contain"
                    />
                  ) : (
                    <div
                      className="invoice-svg-slot max-w-[190px]"
                      dangerouslySetInnerHTML={{ __html: safeLogo }}
                    />
                  )}
                </div>
              ) : (
                <div
                  className={`text-[18px] font-semibold leading-tight break-words mb-1 ${
                    draft.template === 'classic'
                      ? 'font-serif-editorial accent-text'
                      : draft.template === 'minimal'
                        ? `${headingFontClass} text-[#202522]`
                        : `${headingFontClass} accent-text`
                  }`}
                >
                  {draft.businessName || 'Your Business'}
                </div>
              )}
              {safeLogo && draft.businessName && (
                <div className="font-semibold text-[11px] text-[#202522] break-words">
                  {draft.businessName}
                </div>
              )}
              {draft.businessAddress && (
                <div className="text-[#5e6761] whitespace-pre-line break-words">
                  {draft.businessAddress}
                </div>
              )}
              {draft.businessEmail && (
                <div className="text-[#5e6761] break-all">{draft.businessEmail}</div>
              )}
              {(draft.businessPhone || draft.businessWebsite) && (
                <div className="text-[#5e6761] break-words">
                  {[draft.businessPhone, draft.businessWebsite].filter(Boolean).join(' · ')}
                </div>
              )}
              {draft.businessTaxId && (
                <div className="text-[#6d7670] text-[9.5px] mt-0.5">Tax ID: {draft.businessTaxId}</div>
              )}
            </div>

            <div className="text-right shrink-0">
              <div
                className={`${headingFontClass} text-[22px] sm:text-[24px] font-semibold leading-none tracking-tight accent-text`}
              >
                {draft.labelTitle || 'INVOICE'}
              </div>
              {draft.subType === 'recurring' && draft.recurringFrequency !== 'none' && (
                <div className="text-[9.5px] text-[#646c66] mt-1 capitalize">
                  Recurring · {draft.recurringFrequency}
                </div>
              )}
              {draft.showStamp && (
                <div className="inline-block mt-2 px-2 py-0.5 accent-border-all accent-text text-[9px] font-bold tracking-[0.14em] rounded-sm">
                  {stampLabel}
                </div>
              )}
            </div>
          </div>

          {/* Recipient & details band */}
          <div
            className={`flex justify-between items-start gap-4 my-5 ${
              draft.template === 'modern' ? 'accent-bg-soft rounded-lg p-3.5' : ''
            }`}
          >
            <div className="min-w-0 max-w-[55%]">
              <div className="text-[9px] font-bold tracking-[0.07em] uppercase text-[#6a736d] mb-1">
                {draft.labelBillTo || 'BILL TO'}
              </div>
              <div className="font-semibold text-[11.5px] text-[#202522] break-words">
                {draft.clientName || 'Client Name'}
              </div>
              {draft.clientEmail && (
                <div className="text-[#5e6761] break-all">{draft.clientEmail}</div>
              )}
              {draft.clientAddress && (
                <div className="text-[#5e6761] whitespace-pre-line break-words">
                  {draft.clientAddress}
                </div>
              )}
            </div>

            <div className="text-right tabular-nums shrink-0">
              <div className="text-[9px] font-bold tracking-[0.07em] uppercase text-[#6a736d] mb-1">
                Details
              </div>
              <div className="font-semibold text-[#202522]">{draft.invoiceNo || '—'}</div>
              {draft.issueDate && (
                <div className="text-[#5e6761]">Date: {draft.issueDate}</div>
              )}
              {draft.showDueDate && draft.dueDate && (
                <div className="text-[#5e6761]">
                  {dueLabel}: {draft.dueDate}
                </div>
              )}
              {draft.paymentMethod && (
                <div className="text-[#5e6761]">{draft.paymentMethod}</div>
              )}
            </div>
          </div>

          {/* Line items table */}
          <table className="w-full border-collapse mt-1">
            <thead>
              <tr
                className={
                  draft.template === 'minimal'
                    ? 'border-b border-[#202522] text-[#5e6761]'
                    : 'accent-bg text-white'
                }
              >
                <th className="text-left font-semibold py-2 px-2 text-[9px] uppercase tracking-[0.05em]">
                  Description
                </th>
                <th className="text-right font-semibold py-2 px-2 text-[9px] uppercase tracking-[0.05em] w-12">
                  Qty
                </th>
                <th className="text-right font-semibold py-2 px-2 text-[9px] uppercase tracking-[0.05em] w-20">
                  Rate
                </th>
                <th className="text-right font-semibold py-2 px-2 text-[9px] uppercase tracking-[0.05em] w-22">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {draft.items.map((item) => (
                <tr key={item.id} className="border-b border-[#edf0ec]">
                  <td className="py-2.5 px-2 text-[#262d28] break-words">
                    {item.description || '—'}
                  </td>
                  <td className="py-2.5 px-2 text-right text-[#4d5650]">{item.quantity}</td>
                  <td className="py-2.5 px-2 text-right text-[#4d5650] whitespace-nowrap">
                    {money(item.rate)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-medium text-[#202522] whitespace-nowrap">
                    {money(item.quantity * item.rate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals block */}
          <div className="mt-5 ml-auto w-full max-w-[220px] space-y-1.5 tabular-nums text-[10.5px]">
            <div className="flex justify-between text-[#566059]">
              <span>Subtotal</span>
              <span className="font-medium text-[#2c342f]">{money(totals.subtotal)}</span>
            </div>
            {totals.discountAmount > 0 && (
              <div className="flex justify-between text-[#566059]">
                <span>
                  {draft.docType === 'payslip' ? 'Deductions' : 'Discount'}
                  {draft.discountType === 'percent' ? ` (${draft.discountValue}%)` : ''}
                </span>
                <span className="font-medium text-[#2c342f]">−{money(totals.discountAmount)}</span>
              </div>
            )}
            {draft.showTax && (
              <div className="flex justify-between text-[#566059]">
                <span>Tax ({draft.taxRate}%)</span>
                <span className="font-medium text-[#2c342f]">{money(totals.taxAmount)}</span>
              </div>
            )}
            {draft.showShipping && (
              <div className="flex justify-between text-[#566059]">
                <span>Shipping</span>
                <span className="font-medium text-[#2c342f]">{money(totals.shipping)}</span>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-2.5 mt-2 accent-border-top-thin font-bold text-[13px] accent-text">
              <span>{draft.labelTotal || 'Total due'}</span>
              <span>{money(totals.total)}</span>
            </div>
          </div>

          {/* Notes */}
          {draft.notes && (
            <div className="mt-auto pt-8">
              <div className="border-t border-[#f0f1ed] pt-3">
                <div className="font-semibold text-[9.5px] text-[#202522] mb-1">
                  {draft.labelNotes || 'Notes'}
                </div>
                <p className="font-serif-editorial text-[#667068] whitespace-pre-line break-words m-0">
                  {draft.notes}
                </p>
              </div>
            </div>
          )}
        </article>
      </div>

      {/* Primary & secondary action controls */}
      <div className="no-print space-y-2">
        <button
          type="button"
          onClick={() => window.print()}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#087b5a] hover:bg-[#066549] text-white px-4 py-3 text-[13px] font-semibold transition-colors whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>Download PDF / Print</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onSaveDocument}
            disabled={savingDoc || (draft.status === 'archived' && draft.isPersisted)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white border border-[#e3e7e1] hover:border-[#087b5a] hover:text-[#087b5a] px-3 py-2 text-xs font-medium text-[#2b332e] transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5 shrink-0" />
            <span>
              {savingDoc
                ? 'Saving…'
                : draft.isPersisted
                  ? isSignedIn
                    ? 'Update in cloud'
                    : 'Update draft'
                  : isSignedIn
                    ? 'Save to cloud'
                    : 'Save draft'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleDownloadHtml}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white border border-[#e3e7e1] hover:border-[#b9c6be] px-3 py-2 text-xs font-medium text-[#2b332e] transition-colors whitespace-nowrap"
          >
            <Code2 className="w-3.5 h-3.5 shrink-0" />
            <span>Download HTML</span>
          </button>

          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white border border-[#e3e7e1] hover:border-[#b9c6be] px-3 py-2 text-xs font-medium text-[#2b332e] transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#087b5a]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Summary copied' : 'Copy summary'}</span>
          </button>

          {confirmReset ? (
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onResetDraft();
                  setConfirmReset(false);
                }}
                className="flex-1 rounded-lg bg-[#a64438] text-white text-xs font-medium py-2 hover:bg-[#8f3428]"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="flex-1 rounded-lg bg-white border border-[#e3e7e1] text-xs text-[#4f5852] py-2"
              >
                Keep
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white border border-[#e3e7e1] hover:border-[#b9c6be] px-3 py-2 text-xs font-medium text-[#525c55] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Reset form</span>
            </button>
          )}
        </div>

        <div className="rounded-lg bg-white border border-[#e7e9e4] px-3.5 py-2.5 text-[11px] text-[#5e6761] leading-relaxed">
          <span className="font-semibold text-[#202522]">
            {saveFeedback ?? 'Your document is ready.'}
          </span>{' '}
          Use your browser&apos;s print dialog and pick Save as PDF for a clean, watermark-free copy.
        </div>
      </div>
    </div>
  );
}
