import type { InvoiceDraft } from '../types';
import { computeTotals, formatMoney, sanitizeHexColor, sanitizeLogoData } from './validation';

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function multiline(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, '<br />');
}

export function buildStandaloneInvoiceHtml(draft: InvoiceDraft): string {
  const accent = sanitizeHexColor(draft.accentColor);
  const totals = computeTotals(draft);
  const money = (n: number) => formatMoney(n, draft.currency);
  const safeLogo = sanitizeLogoData(draft.logoData);

  const headingFontStack =
    draft.headingFont === 'sans'
      ? '"IBM Plex Sans", Arial, sans-serif'
      : draft.headingFont === 'serif'
        ? '"IBM Plex Serif", Georgia, serif'
        : '"Fraunces", Georgia, serif';

  const logoBlock = safeLogo
    ? safeLogo.startsWith('data:image/')
      ? `<img src="${escapeHtml(safeLogo)}" alt="${escapeHtml(draft.businessName)}" style="max-height:52px;max-width:190px;object-fit:contain;margin-bottom:8px;display:block;" />`
      : `<div style="max-height:52px;max-width:190px;margin-bottom:8px;">${safeLogo}</div>`
    : `<div style="font-family:${draft.template === 'classic' ? '"IBM Plex Serif", Georgia, serif' : headingFontStack};font-size:21px;font-weight:600;color:${draft.template === 'minimal' ? '#202522' : accent};margin-bottom:6px;">${escapeHtml(draft.businessName || 'Your Business')}</div>`;

  const dueLabel = draft.docType === 'quote' ? 'Valid until' : draft.docType === 'payslip' ? 'Pay period end' : 'Due';
  const rowsHtml = draft.items
    .map(
      (item) => `
      <tr>
        <td style="padding:11px 10px;border-bottom:1px solid #eceee9;">${escapeHtml(item.description || '—')}</td>
        <td style="padding:11px 10px;border-bottom:1px solid #eceee9;text-align:right;font-variant-numeric:tabular-nums;">${escapeHtml(String(item.quantity))}</td>
        <td style="padding:11px 10px;border-bottom:1px solid #eceee9;text-align:right;font-variant-numeric:tabular-nums;">${escapeHtml(money(item.rate))}</td>
        <td style="padding:11px 10px;border-bottom:1px solid #eceee9;text-align:right;font-variant-numeric:tabular-nums;font-weight:500;">${escapeHtml(money(item.quantity * item.rate))}</td>
      </tr>`
    )
    .join('');

  const thStyle =
    draft.template === 'minimal'
      ? `text-align:left;padding:9px 10px;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#646c66;border-bottom:1.5px solid #202522;`
      : `background:${accent};color:#ffffff;text-align:left;padding:10px;font-size:11px;text-transform:uppercase;letter-spacing:.05em;`;

  const stampText = draft.docType === 'receipt' || draft.status === 'paid' ? 'PAID' : draft.status.toUpperCase();
  const stampHtml = draft.showStamp
    ? `<div style="display:inline-block;margin-top:8px;padding:3px 10px;border:2px solid ${accent};color:${accent};font-size:11px;font-weight:700;letter-spacing:.12em;border-radius:4px;">${escapeHtml(stampText)}</div>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(draft.labelTitle)} ${escapeHtml(draft.invoiceNo)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Serif:wght@400;600&display=swap" rel="stylesheet" />
<style>
  *{box-sizing:border-box}
  body{margin:0;padding:36px 20px;background:#f5f4ef;color:#2c332e;font:13px/1.55 "IBM Plex Sans",Arial,sans-serif}
  .sheet{max-width:780px;margin:0 auto;background:#fff;padding:48px 52px;box-shadow:0 8px 30px rgba(0,0,0,.07);border-top:${draft.template === 'modern' ? `6px solid ${accent}` : 'none'}}
  .sheet svg{max-height:52px;width:auto;display:block}
  @media print{body{background:#fff;padding:0;print-color-adjust:exact;-webkit-print-color-adjust:exact}.sheet{box-shadow:none;max-width:none;padding:0}}
</style>
</head>
<body>
  <article class="sheet">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:24px;padding-bottom:22px;border-bottom:${draft.template === 'classic' ? `2px solid ${accent}` : '1px solid #e7e9e4'};">
      <div>
        ${logoBlock}
        ${safeLogo ? `<div style="font-weight:600;font-size:14px;color:#202522;">${escapeHtml(draft.businessName)}</div>` : ''}
        ${draft.businessAddress ? `<div style="color:#5c655f;">${multiline(draft.businessAddress)}</div>` : ''}
        ${draft.businessEmail ? `<div style="color:#5c655f;">${escapeHtml(draft.businessEmail)}</div>` : ''}
        ${draft.businessPhone ? `<div style="color:#5c655f;">${escapeHtml(draft.businessPhone)}</div>` : ''}
        ${draft.businessWebsite ? `<div style="color:#5c655f;">${escapeHtml(draft.businessWebsite)}</div>` : ''}
        ${draft.businessTaxId ? `<div style="color:#5c655f;">Tax ID: ${escapeHtml(draft.businessTaxId)}</div>` : ''}
      </div>
      <div style="text-align:right;">
        <div style="font-family:${headingFontStack};font-size:30px;font-weight:600;line-height:1.1;color:${accent};">${escapeHtml(draft.labelTitle || 'INVOICE')}</div>
        ${draft.subType === 'recurring' && draft.recurringFrequency !== 'none' ? `<div style="font-size:11px;color:#646c66;margin-top:4px;text-transform:capitalize;">Recurring · ${escapeHtml(draft.recurringFrequency)}</div>` : ''}
        ${stampHtml}
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;gap:24px;margin:26px 0;${draft.template === 'modern' ? 'background:#f7f8f6;padding:16px 18px;border-radius:8px;' : ''}">
      <div>
        <div style="font-size:10px;font-weight:700;letter-spacing:.08em;color:#646c66;margin-bottom:6px;text-transform:uppercase;">${escapeHtml(draft.labelBillTo || 'BILL TO')}</div>
        <div style="font-weight:600;color:#202522;font-size:14px;">${escapeHtml(draft.clientName || 'Client')}</div>
        ${draft.clientEmail ? `<div style="color:#5c655f;">${escapeHtml(draft.clientEmail)}</div>` : ''}
        ${draft.clientAddress ? `<div style="color:#5c655f;">${multiline(draft.clientAddress)}</div>` : ''}
      </div>
      <div style="text-align:right;font-variant-numeric:tabular-nums;">
        <div style="font-size:10px;font-weight:700;letter-spacing:.08em;color:#646c66;margin-bottom:6px;text-transform:uppercase;">DETAILS</div>
        <div style="font-weight:600;color:#202522;">${escapeHtml(draft.invoiceNo)}</div>
        ${draft.issueDate ? `<div style="color:#5c655f;">Date: ${escapeHtml(draft.issueDate)}</div>` : ''}
        ${draft.showDueDate && draft.dueDate ? `<div style="color:#5c655f;">${dueLabel}: ${escapeHtml(draft.dueDate)}</div>` : ''}
        ${draft.paymentMethod ? `<div style="color:#5c655f;">Method: ${escapeHtml(draft.paymentMethod)}</div>` : ''}
      </div>
    </div>

    <table style="width:100%;border-collapse:collapse;margin-top:16px;">
      <thead>
        <tr>
          <th style="${thStyle}">Description</th>
          <th style="${thStyle}text-align:right;">Qty</th>
          <th style="${thStyle}text-align:right;">Rate</th>
          <th style="${thStyle}text-align:right;">Total</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div style="margin:24px 0 0 auto;width:270px;font-variant-numeric:tabular-nums;">
      <div style="display:flex;justify-content:space-between;padding:5px 0;color:#525b55;"><span>Subtotal</span><span>${escapeHtml(money(totals.subtotal))}</span></div>
      ${totals.discountAmount > 0 ? `<div style="display:flex;justify-content:space-between;padding:5px 0;color:#525b55;"><span>Discount${draft.discountType === 'percent' ? ` (${draft.discountValue}%)` : ''}</span><span>−${escapeHtml(money(totals.discountAmount))}</span></div>` : ''}
      ${draft.showTax ? `<div style="display:flex;justify-content:space-between;padding:5px 0;color:#525b55;"><span>Tax (${draft.taxRate}%)</span><span>${escapeHtml(money(totals.taxAmount))}</span></div>` : ''}
      ${draft.showShipping ? `<div style="display:flex;justify-content:space-between;padding:5px 0;color:#525b55;"><span>Shipping</span><span>${escapeHtml(money(totals.shipping))}</span></div>` : ''}
      <div style="display:flex;justify-content:space-between;padding:11px 0 4px;margin-top:6px;border-top:1.5px solid ${accent};font-weight:700;font-size:16px;color:${accent};">
        <span>${escapeHtml(draft.labelTotal || 'Total due')}</span>
        <span>${escapeHtml(money(totals.total))}</span>
      </div>
    </div>

    ${draft.notes ? `<div style="margin-top:42px;padding-top:18px;border-top:1px solid #eceee9;font-family:'IBM Plex Serif',Georgia,serif;color:#5f6862;"><div style="font-family:'IBM Plex Sans',Arial,sans-serif;font-size:11px;font-weight:700;color:#202522;margin-bottom:5px;">${escapeHtml(draft.labelNotes || 'Notes')}</div><div>${multiline(draft.notes)}</div></div>` : ''}
  </article>
</body>
</html>`;
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
