import type { ChangeEvent, ClipboardEvent } from 'react';
import { useRef, useState } from 'react';
import {
  BookmarkCheck,
  ClipboardPaste,
  Copy,
  Layers,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CurrencyCode, DocumentStatus, InvoiceDraft, RecurringFrequency, SubType } from '../types';
import {
  CURRENCIES,
  FIELD_LIMITS,
  formatMoney,
  generateSafeId,
  parseSpreadsheetRows,
  sanitizeLogoData,
} from '../lib/validation';

interface InvoiceFormProps {
  draft: InvoiceDraft;
  onChange: (updater: (prev: InvoiceDraft) => InvoiceDraft) => void;
  onSelectSubType: (subType: SubType) => void;
  onOpenSvgStudio: () => void;
  onSaveBusinessDefaults: () => void;
  savingDefaults: boolean;
  defaultsSavedNotice: string | null;
  isSignedIn: boolean;
}

const inputClass =
  'w-full rounded-md border border-[#e3e7e1] bg-white px-3 py-2 text-[13px] text-[#262d28] placeholder:text-[#969e98] outline-none transition-colors focus:border-[#087b5a] focus:ring-2 focus:ring-[#e4f4ec]';

const labelClass = 'text-[11px] font-medium text-[#5e6761]';

export function InvoiceForm({
  draft,
  onChange,
  onSelectSubType,
  onOpenSvgStudio,
  onSaveBusinessDefaults,
  savingDefaults,
  defaultsSavedNotice,
  isSignedIn,
}: InvoiceFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteBuffer, setPasteBuffer] = useState('');
  const [pasteMessage, setPasteMessage] = useState<string | null>(null);
  const [showLabelEditor, setShowLabelEditor] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);

  const isLocked = draft.status === 'archived' && draft.isPersisted;

  const setField = <K extends keyof InvoiceDraft>(key: K, value: InvoiceDraft[K]) => {
    onChange((prev) => ({ ...prev, [key]: value }));
  };

  const updateItem = (id: string, field: 'description' | 'quantity' | 'rate', value: string) => {
    onChange((prev) => ({
      ...prev,
      items: prev.items.map((item) => {
        if (item.id !== id) return item;
        if (field === 'description') {
          return { ...item, description: value.slice(0, FIELD_LIMITS.itemDescription) };
        }
        const parsed = value === '' ? 0 : Math.max(0, Number(value) || 0);
        return { ...item, [field]: parsed };
      }),
    }));
  };

  const addItem = () => {
    onChange((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { id: generateSafeId('item'), description: '', quantity: 1, rate: 0 },
      ],
    }));
  };

  const duplicateItem = (id: string) => {
    onChange((prev) => {
      const idx = prev.items.findIndex((i) => i.id === id);
      if (idx === -1) return prev;
      const source = prev.items[idx];
      const next = [...prev.items];
      next.splice(idx + 1, 0, { ...source, id: generateSafeId('item') });
      return { ...prev, items: next };
    });
  };

  const removeItem = (id: string) => {
    onChange((prev) => {
      const filtered = prev.items.filter((i) => i.id !== id);
      return {
        ...prev,
        items:
          filtered.length > 0
            ? filtered
            : [{ id: generateSafeId('item'), description: '', quantity: 1, rate: 0 }],
      };
    });
  };

  const handleInlinePaste = (e: ClipboardEvent<HTMLInputElement>, rowId: string) => {
    const text = e.clipboardData.getData('text/plain');
    if (!text.includes('\t') && !text.includes('\n')) return;
    const imported = parseSpreadsheetRows(text);
    if (imported.length === 0) return;
    e.preventDefault();
    onChange((prev) => {
      const idx = prev.items.findIndex((i) => i.id === rowId);
      const isEmptyCurrent =
        idx !== -1 && prev.items[idx].description.trim() === '' && prev.items[idx].rate === 0;
      const next = [...prev.items];
      if (isEmptyCurrent) {
        next.splice(idx, 1, ...imported);
      } else {
        next.push(...imported);
      }
      return { ...prev, items: next.slice(0, FIELD_LIMITS.maxItems) };
    });
    setPasteMessage(`Imported ${imported.length} row${imported.length === 1 ? '' : 's'} from clipboard.`);
  };

  const handleBulkPasteImport = () => {
    const imported = parseSpreadsheetRows(pasteBuffer);
    if (imported.length === 0) {
      setPasteMessage('No valid rows detected. Use tab or comma-separated columns: Description, Qty, Rate.');
      return;
    }
    onChange((prev) => ({
      ...prev,
      items: [
        ...prev.items.filter((i) => i.description.trim() !== '' || i.rate > 0),
        ...imported,
      ].slice(0, FIELD_LIMITS.maxItems),
    }));
    setPasteBuffer('');
    setShowPasteBox(false);
    setPasteMessage(`Added ${imported.length} line item${imported.length === 1 ? '' : 's'}.`);
  };

  const handleLogoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    setLogoError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
      const reader = new FileReader();
      reader.onload = () => {
        const raw = typeof reader.result === 'string' ? reader.result : '';
        const clean = sanitizeLogoData(raw);
        if (!clean) {
          setLogoError('Could not read a valid SVG within the 65 KB size limit.');
          return;
        }
        setField('logoData', clean);
      };
      reader.readAsText(file);
      return;
    }

    if (file.type.startsWith('image/')) {
      if (file.size > 46_000) {
        // Resize cleanly onto a compact canvas so logo fits well inside Firestore doc limits
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const maxW = 320;
            const maxH = 110;
            const scale = Math.min(1, maxW / img.width, maxH / img.height);
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/png');
            const safe = sanitizeLogoData(dataUrl);
            if (!safe) {
              setLogoError('Image is still too large after scaling. Try a simpler logo or SVG.');
              return;
            }
            setField('logoData', safe);
          };
          img.src = typeof reader.result === 'string' ? reader.result : '';
        };
        reader.readAsDataURL(file);
      } else {
        const reader = new FileReader();
        reader.onload = () => {
          const safe = sanitizeLogoData(typeof reader.result === 'string' ? reader.result : '');
          if (!safe) {
            setLogoError('Unsupported image format. Please upload PNG, JPG, WebP, or SVG.');
            return;
          }
          setField('logoData', safe);
        };
        reader.readAsDataURL(file);
      }
    }
  };

  const clientSectionTitle =
    draft.docType === 'receipt'
      ? '2. Received from (your client)'
      : draft.docType === 'quote'
        ? '2. Prepared for (your client)'
        : draft.docType === 'payslip'
          ? '2. Employee details'
          : '2. Bill to (your client)';

  const itemsSectionTitle =
    draft.docType === 'payslip' ? '3. Earnings & allowances' : '3. What are you charging for?';

  const dueLabel =
    draft.docType === 'quote'
      ? 'Valid until'
      : draft.docType === 'payslip'
        ? 'Pay period end'
        : 'Due date';

  const numberLabel =
    draft.docType === 'receipt'
      ? 'Receipt number'
      : draft.docType === 'quote'
        ? 'Quote number'
        : draft.docType === 'payslip'
          ? 'Pay slip number'
          : 'Invoice number';

  const subTypeTabs: { id: SubType; label: string }[] = [
    { id: 'standard', label: 'Standard' },
    { id: 'recurring', label: 'Recurring invoice' },
    { id: 'quote', label: 'New quote' },
  ];

  return (
    <div className="min-w-0 space-y-3.5">
      {/* Document sub-type segmented buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="inline-flex items-center gap-1.5 flex-wrap" role="tablist" aria-label="Document mode">
          {subTypeTabs.map((tab) => {
            const active = draft.subType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectSubType(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#087b5a] text-white border-[#087b5a]'
                    : 'bg-white text-[#525d56] border-[#e4e7e1] hover:border-[#b9c6be] hover:text-[#202522]'
                }`}
              >
                {tab.id === 'standard' ? '+ Standard' : tab.label}
              </button>
            );
          })}
        </div>

        {draft.subType === 'recurring' && (
          <div className="flex items-center gap-2">
            <label htmlFor="recurringFrequency" className="text-[11px] text-[#646c66] whitespace-nowrap">
              Frequency
            </label>
            <select
              id="recurringFrequency"
              value={draft.recurringFrequency === 'none' ? 'monthly' : draft.recurringFrequency}
              onChange={(e) => setField('recurringFrequency', e.target.value as RecurringFrequency)}
              disabled={isLocked}
              className="rounded-md border border-[#e3e7e1] bg-white px-2.5 py-1 text-xs text-[#262d28] outline-none focus:border-[#087b5a]"
            >
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="annually">Annually</option>
            </select>
          </div>
        )}
      </div>

      {isLocked && (
        <div className="rounded-xl border border-[#e3d9c6] bg-[#faf7f0] px-4 py-3 text-xs text-[#5f4f2d]">
          This saved document is archived and read-only. Duplicate it from Saved documents to create an editable copy.
        </div>
      )}

      {/* Section 1: From */}
      <fieldset disabled={isLocked} className="bg-white border border-[#e7e9e4] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#202522]">
            {draft.docType === 'payslip' ? '1. Employer (your business)' : '1. From (your business)'}
          </h2>
          <button
            type="button"
            onClick={onSaveBusinessDefaults}
            disabled={savingDefaults}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#087b5a] hover:text-[#066549] whitespace-nowrap disabled:opacity-60"
          >
            <BookmarkCheck className="w-3.5 h-3.5" />
            <span>
              {savingDefaults
                ? 'Saving…'
                : defaultsSavedNotice
                  ? defaultsSavedNotice
                  : isSignedIn
                    ? 'Save defaults'
                    : 'Remember details'}
            </span>
          </button>
        </div>

        {/* Brand logo / layered SVG bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 px-3 rounded-lg bg-[#f8f8f4] border border-[#eceee9]">
          <div className="flex items-center gap-3 min-w-0">
            {draft.logoData ? (
              draft.logoData.startsWith('data:image/') ? (
                <img
                  src={draft.logoData}
                  alt="Business logo"
                  referrerPolicy="no-referrer"
                  className="h-9 max-w-[130px] object-contain"
                />
              ) : (
                <div
                  className="invoice-svg-slot max-w-[150px] max-h-9 overflow-hidden"
                  dangerouslySetInnerHTML={{ __html: sanitizeLogoData(draft.logoData) }}
                />
              )
            ) : (
              <span className="text-xs text-[#646c66]">Optional business logo or layered SVG mark</span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".svg,image/svg+xml,image/png,image/jpeg,image/webp"
              onChange={handleLogoUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#dfe3dc] bg-white hover:bg-[#f2f3ee] text-[11px] font-medium text-[#343d37] whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload</span>
            </button>
            <button
              type="button"
              onClick={onOpenSvgStudio}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#e5f1eb] hover:bg-[#d7eae0] text-[11px] font-semibold text-[#087b5a] whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>SVG studio</span>
            </button>
            {draft.logoData && (
              <button
                type="button"
                onClick={() => setField('logoData', '')}
                aria-label="Remove logo"
                className="p-1.5 rounded-md text-[#858e88] hover:text-[#a64438] hover:bg-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
        {logoError && <p className="text-xs text-[#a64438]">{logoError}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="businessName" className={labelClass}>
              Business name
            </label>
            <input
              id="businessName"
              maxLength={FIELD_LIMITS.businessName}
              value={draft.businessName}
              onChange={(e) => setField('businessName', e.target.value)}
              placeholder="Your Business Name"
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="businessEmail" className={labelClass}>
              Email address
            </label>
            <input
              id="businessEmail"
              type="email"
              maxLength={FIELD_LIMITS.email}
              value={draft.businessEmail}
              onChange={(e) => setField('businessEmail', e.target.value)}
              placeholder="hello@example.com"
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label htmlFor="businessAddress" className={labelClass}>
              Business address
            </label>
            <textarea
              id="businessAddress"
              rows={2}
              maxLength={FIELD_LIMITS.address}
              value={draft.businessAddress}
              onChange={(e) => setField('businessAddress', e.target.value)}
              placeholder="123 Business Street, City, Country"
              className={`${inputClass} resize-y`}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="businessPhone" className={labelClass}>
              Phone (optional)
            </label>
            <input
              id="businessPhone"
              maxLength={FIELD_LIMITS.phone}
              value={draft.businessPhone}
              onChange={(e) => setField('businessPhone', e.target.value)}
              placeholder="+1 234 567 890"
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="businessWebsite" className={labelClass}>
              Website (optional)
            </label>
            <input
              id="businessWebsite"
              maxLength={FIELD_LIMITS.website}
              value={draft.businessWebsite}
              onChange={(e) => setField('businessWebsite', e.target.value)}
              placeholder="www.example.com"
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label htmlFor="businessTaxId" className={labelClass}>
              Tax ID / VAT / EIN (optional)
            </label>
            <input
              id="businessTaxId"
              maxLength={FIELD_LIMITS.taxId}
              value={draft.businessTaxId}
              onChange={(e) => setField('businessTaxId', e.target.value)}
              placeholder="EIN 12-3456789"
              className={inputClass}
            />
          </div>
        </div>
      </fieldset>

      {/* Section 2: Bill To */}
      <fieldset disabled={isLocked} className="bg-white border border-[#e7e9e4] rounded-xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#202522]">{clientSectionTitle}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="clientName" className={labelClass}>
              {draft.docType === 'payslip' ? 'Employee name' : 'Client name'}
            </label>
            <input
              id="clientName"
              maxLength={FIELD_LIMITS.clientName}
              value={draft.clientName}
              onChange={(e) => setField('clientName', e.target.value)}
              placeholder={draft.docType === 'payslip' ? 'Alex Rivera' : 'Client Name'}
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="clientEmail" className={labelClass}>
              {draft.docType === 'payslip' ? 'Employee email' : 'Client email'}
            </label>
            <input
              id="clientEmail"
              type="email"
              maxLength={FIELD_LIMITS.email}
              value={draft.clientEmail}
              onChange={(e) => setField('clientEmail', e.target.value)}
              placeholder="client@example.com"
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label htmlFor="clientAddress" className={labelClass}>
              {draft.docType === 'payslip' ? 'Employee details / pay period' : 'Client address'}
            </label>
            <textarea
              id="clientAddress"
              rows={2}
              maxLength={FIELD_LIMITS.address}
              value={draft.clientAddress}
              onChange={(e) => setField('clientAddress', e.target.value)}
              placeholder="Street, City, Country"
              className={`${inputClass} resize-y`}
            />
          </div>
        </div>
      </fieldset>

      {/* Section 3: Line Items */}
      <fieldset disabled={isLocked} className="bg-white border border-[#e7e9e4] rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#202522]">{itemsSectionTitle}</h2>
          <button
            type="button"
            onClick={() => {
              setShowPasteBox((v) => !v);
              setPasteMessage(null);
            }}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#087b5a] hover:text-[#066549] whitespace-nowrap"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>Paste from Sheets</span>
          </button>
        </div>

        {showPasteBox && (
          <div className="rounded-lg bg-[#f8f8f4] border border-[#e3e7e1] p-3 space-y-2">
            <p className="text-[11px] text-[#5e6761]">
              Copy columns (<span className="font-medium text-[#202522]">Description, Qty, Rate</span>) from Excel or Google Sheets and paste below — or paste directly into any description field.
            </p>
            <textarea
              rows={3}
              value={pasteBuffer}
              onChange={(e) => setPasteBuffer(e.target.value)}
              placeholder={'Brand strategy\t1\t1200\nFrontend build\t10\t125'}
              className={`${inputClass} font-mono text-xs`}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleBulkPasteImport}
                className="px-3 py-1.5 rounded-md bg-[#087b5a] hover:bg-[#066549] text-white text-xs font-medium"
              >
                Import rows
              </button>
              <button
                type="button"
                onClick={() => setShowPasteBox(false)}
                className="px-3 py-1.5 rounded-md border border-[#dfe3dc] bg-white text-xs text-[#4f5852]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {pasteMessage && <p className="text-xs text-[#087b5a]">{pasteMessage}</p>}

        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full border-collapse text-xs min-w-[420px]">
            <thead>
              <tr className="border-b border-[#e7e9e4] text-[#6d7670]">
                <th className="text-left font-medium py-2 pr-2 w-[48%]">Description</th>
                <th className="text-right font-medium py-2 px-1 w-16">Qty</th>
                <th className="text-right font-medium py-2 px-1 w-24">Rate</th>
                <th className="text-right font-medium py-2 pl-2 w-24">Total</th>
                <th className="py-2 w-14" aria-label="Row actions" />
              </tr>
            </thead>
            <tbody>
              {draft.items.map((item) => (
                <tr key={item.id} className="border-b border-[#f0f1ed] last:border-b-0">
                  <td className="py-2 pr-2">
                    <input
                      aria-label="Item description"
                      maxLength={FIELD_LIMITS.itemDescription}
                      value={item.description}
                      onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                      onPaste={(e) => handleInlinePaste(e, item.id)}
                      placeholder="Product or service"
                      className="w-full rounded-md border border-[#e6e9e3] px-2.5 py-1.5 text-xs text-[#262d28] outline-none focus:border-[#087b5a] focus:ring-2 focus:ring-[#e4f4ec]"
                    />
                  </td>
                  <td className="py-2 px-1">
                    <input
                      aria-label="Quantity"
                      type="number"
                      min="0"
                      step="any"
                      value={item.quantity}
                      onChange={(e) => updateItem(item.id, 'quantity', e.target.value)}
                      className="w-full rounded-md border border-[#e6e9e3] px-2 py-1.5 text-xs text-right tabular-nums text-[#262d28] outline-none focus:border-[#087b5a] focus:ring-2 focus:ring-[#e4f4ec]"
                    />
                  </td>
                  <td className="py-2 px-1">
                    <input
                      aria-label="Unit rate"
                      type="number"
                      min="0"
                      step="any"
                      value={item.rate}
                      onChange={(e) => updateItem(item.id, 'rate', e.target.value)}
                      className="w-full rounded-md border border-[#e6e9e3] px-2 py-1.5 text-xs text-right tabular-nums text-[#262d28] outline-none focus:border-[#087b5a] focus:ring-2 focus:ring-[#e4f4ec]"
                    />
                  </td>
                  <td className="py-2 pl-2 text-right font-medium tabular-nums text-[#2c342f] whitespace-nowrap">
                    {formatMoney(item.quantity * item.rate, draft.currency)}
                  </td>
                  <td className="py-2 pl-1 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => duplicateItem(item.id)}
                      aria-label="Duplicate line item"
                      title="Duplicate row"
                      className="p-1 rounded text-[#8a938d] hover:text-[#202522] hover:bg-[#f2f3ee]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label="Remove line item"
                      title="Remove row"
                      className="p-1 rounded text-[#b06257] hover:text-[#8f3428] hover:bg-[#fbf1ef]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <button
          type="button"
          onClick={addItem}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087b5a] hover:text-[#066549] pt-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add line item</span>
        </button>
      </fieldset>

      {/* Section 4: Details */}
      <fieldset disabled={isLocked} className="bg-white border border-[#e7e9e4] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#202522]">4. Details</h2>
          <select
            aria-label="Document status"
            value={draft.status}
            onChange={(e) => {
              const nextStatus = e.target.value as DocumentStatus;
              onChange((prev) => ({
                ...prev,
                status: nextStatus,
                showStamp: nextStatus === 'paid' ? true : prev.showStamp,
              }));
            }}
            className="rounded-md border border-[#e3e7e1] bg-[#f8f8f4] px-2.5 py-1 text-xs font-medium text-[#37403a] outline-none focus:border-[#087b5a]"
          >
            <option value="draft">Status: Draft</option>
            <option value="sent">Status: Sent</option>
            <option value="paid">Status: Paid</option>
            <option value="overdue">Status: Overdue</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="invoiceNo" className={labelClass}>
              {numberLabel}
            </label>
            <input
              id="invoiceNo"
              maxLength={FIELD_LIMITS.invoiceNo}
              value={draft.invoiceNo}
              onChange={(e) => setField('invoiceNo', e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="currency" className={labelClass}>
              Currency
            </label>
            <select
              id="currency"
              value={draft.currency}
              onChange={(e) => setField('currency', e.target.value as CurrencyCode)}
              className={inputClass}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="issueDate" className={labelClass}>
              {draft.docType === 'receipt' ? 'Payment date' : 'Issue date'}
            </label>
            <input
              id="issueDate"
              type="date"
              value={draft.issueDate}
              onChange={(e) => setField('issueDate', e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          {draft.showDueDate && (
            <div className="flex flex-col gap-1">
              <label htmlFor="dueDate" className={labelClass}>
                {dueLabel}
              </label>
              <input
                id="dueDate"
                type="date"
                value={draft.dueDate}
                onChange={(e) => setField('dueDate', e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
          )}
          {draft.showTax && (
            <div className="flex flex-col gap-1">
              <label htmlFor="taxRate" className={labelClass}>
                Tax (%)
              </label>
              <input
                id="taxRate"
                type="number"
                min="0"
                max="100"
                step="any"
                value={draft.taxRate}
                onChange={(e) => setField('taxRate', Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                className={`${inputClass} tabular-nums`}
              />
            </div>
          )}
          <div className="flex flex-col gap-1">
            <label htmlFor="discountValue" className={labelClass}>
              {draft.docType === 'payslip' ? 'Withholdings / deductions' : 'Discount'}
            </label>
            <div className="flex gap-1.5">
              <input
                id="discountValue"
                type="number"
                min="0"
                step="any"
                value={draft.discountValue}
                onChange={(e) => setField('discountValue', Math.max(0, Number(e.target.value) || 0))}
                className={`${inputClass} tabular-nums`}
              />
              <button
                type="button"
                onClick={() =>
                  setField('discountType', draft.discountType === 'flat' ? 'percent' : 'flat')
                }
                aria-label="Toggle flat or percentage discount"
                className="px-3 rounded-md border border-[#e3e7e1] bg-[#f8f8f4] hover:bg-[#efefe9] text-xs font-medium text-[#343d37] whitespace-nowrap shrink-0"
              >
                {draft.discountType === 'percent' ? '%' : draft.currency}
              </button>
            </div>
          </div>
          {draft.showShipping && (
            <div className="flex flex-col gap-1">
              <label htmlFor="shippingAmount" className={labelClass}>
                Shipping ({draft.currency})
              </label>
              <input
                id="shippingAmount"
                type="number"
                min="0"
                step="any"
                value={draft.shippingAmount}
                onChange={(e) => setField('shippingAmount', Math.max(0, Number(e.target.value) || 0))}
                className={`${inputClass} tabular-nums`}
              />
            </div>
          )}
          <div className="flex flex-col gap-1">
            <label htmlFor="paymentMethod" className={labelClass}>
              Payment method (optional)
            </label>
            <input
              id="paymentMethod"
              maxLength={FIELD_LIMITS.paymentMethod}
              value={draft.paymentMethod}
              onChange={(e) => setField('paymentMethod', e.target.value)}
              placeholder="Bank transfer, Card, Cash…"
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label htmlFor="notes" className={labelClass}>
              Notes / payment instructions
            </label>
            <textarea
              id="notes"
              rows={2}
              maxLength={FIELD_LIMITS.notes}
              value={draft.notes}
              onChange={(e) => setField('notes', e.target.value)}
              placeholder="Thank you for your business!"
              className={`${inputClass} resize-y`}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-xs text-[#545e57]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.showTax}
              onChange={(e) => setField('showTax', e.target.checked)}
              className="accent-[#087b5a] rounded"
            />
            <span>Show tax</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.showDueDate}
              onChange={(e) => setField('showDueDate', e.target.checked)}
              className="accent-[#087b5a] rounded"
            />
            <span>Show due date</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.showShipping}
              onChange={(e) => setField('showShipping', e.target.checked)}
              className="accent-[#087b5a] rounded"
            />
            <span>Add shipping</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.showStamp}
              onChange={(e) => setField('showStamp', e.target.checked)}
              className="accent-[#087b5a] rounded"
            />
            <span>Status stamp</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showLabelEditor}
              onChange={(e) => setShowLabelEditor(e.target.checked)}
              className="accent-[#087b5a] rounded"
            />
            <span>Edit wording</span>
          </label>
        </div>

        {showLabelEditor && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#f0f1ed]">
            <div className="flex flex-col gap-1">
              <label htmlFor="labelTitle" className={labelClass}>
                Document heading
              </label>
              <input
                id="labelTitle"
                maxLength={FIELD_LIMITS.label}
                value={draft.labelTitle}
                onChange={(e) => setField('labelTitle', e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="labelBillTo" className={labelClass}>
                Recipient label
              </label>
              <input
                id="labelBillTo"
                maxLength={FIELD_LIMITS.label}
                value={draft.labelBillTo}
                onChange={(e) => setField('labelBillTo', e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="labelTotal" className={labelClass}>
                Grand total label
              </label>
              <input
                id="labelTotal"
                maxLength={FIELD_LIMITS.label}
                value={draft.labelTotal}
                onChange={(e) => setField('labelTotal', e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="labelNotes" className={labelClass}>
                Notes heading
              </label>
              <input
                id="labelNotes"
                maxLength={FIELD_LIMITS.label}
                value={draft.labelNotes}
                onChange={(e) => setField('labelNotes', e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        )}
      </fieldset>
    </div>
  );
}
