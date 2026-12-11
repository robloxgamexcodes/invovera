import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { DocumentType, InvoiceDraft } from '../types';
import { TEMPLATE_PRESETS } from '../data/presets';
import { computeTotals, formatMoney } from '../lib/validation';

interface TemplateGalleryProps {
  onUseTemplate: (draft: InvoiceDraft) => void;
}

const ACCENT_BAR_CLASS: Record<string, string> = {
  '#087b5a': 'bg-[#087b5a]',
  '#273b35': 'bg-[#273b35]',
  '#3656c8': 'bg-[#3656c8]',
  '#7544a5': 'bg-[#7544a5]',
  '#b66b37': 'bg-[#b66b37]',
};

const CATEGORY_TEXT: Record<DocumentType, string> = {
  invoice: 'Invoice',
  receipt: 'Receipt',
  quote: 'Quotation',
  payslip: 'Pay slip',
};

export function TemplateGallery({ onUseTemplate }: TemplateGalleryProps) {
  const [filter, setFilter] = useState<'all' | DocumentType>('all');

  const items = useMemo(
    () =>
      TEMPLATE_PRESETS.filter((p) => filter === 'all' || p.category === filter).map((preset) => {
        const sample = preset.build();
        return { preset, sample, totals: computeTotals(sample) };
      }),
    [filter]
  );

  const tabs: { id: 'all' | DocumentType; label: string }[] = [
    { id: 'all', label: 'All templates' },
    { id: 'invoice', label: 'Invoices' },
    { id: 'receipt', label: 'Receipts' },
    { id: 'quote', label: 'Quotations' },
    { id: 'payslip', label: 'Pay slips' },
  ];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-[32px] font-semibold tracking-tight text-[#202522] leading-tight">
          Template library
        </h1>
        <p className="text-[13px] text-[#646c66] mt-1.5 max-w-2xl">
          Start with a complete pre-filled layout featuring realistic line items, regional tax settings, and balanced typography. Every field remains editable.
        </p>
      </header>

      <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#eaeae3] flex-wrap">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              filter === tab.id ? 'bg-white text-[#202522]' : 'text-[#5d6660] hover:text-[#202522]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {items.map(({ preset, sample, totals }) => {
          const barClass = ACCENT_BAR_CLASS[preset.accentColor] ?? 'bg-[#087b5a]';
          return (
            <div
              key={preset.id}
              className="bg-white border border-[#e7e9e4] rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                {/* Crisp typographic miniature sheet preview */}
                <div className="bg-[#eaeae3] p-4">
                  <div className="bg-white shadow-sm p-4 space-y-3 text-[10px]">
                    <div className={`h-1.5 w-full ${barClass}`} />
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <p className="font-serif-editorial font-semibold text-[11px] text-[#202522] truncate">
                          {sample.businessName}
                        </p>
                        <p className="text-[9px] text-[#6d7670] truncate">{sample.clientName}</p>
                      </div>
                      <span className="font-display font-semibold text-[11px] text-[#202522] shrink-0">
                        {sample.labelTitle}
                      </span>
                    </div>
                    <div className="border-t border-[#eceee9] pt-2 space-y-1 text-[9px] text-[#5e6761] tabular-nums">
                      {sample.items.slice(0, 2).map((row) => (
                        <div key={row.id} className="flex justify-between gap-2">
                          <span className="truncate">{row.description}</span>
                          <span className="shrink-0 font-medium text-[#2c342f]">
                            {formatMoney(row.quantity * row.rate, sample.currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="border-t border-[#dfe3dc] pt-1.5 flex justify-between font-semibold text-[10px] text-[#202522] tabular-nums">
                      <span>{sample.labelTotal}</span>
                      <span>{formatMoney(totals.total, sample.currency)}</span>
                    </div>
                  </div>
                </div>

                <div className="p-5 pb-3 space-y-1.5">
                  <p className="text-[11px] text-[#6d7670] capitalize">
                    {CATEGORY_TEXT[preset.category]} · {preset.template} · {sample.currency}
                  </p>
                  <h2 className="text-sm font-semibold text-[#202522]">{preset.name}</h2>
                  <p className="text-xs text-[#646c66] leading-relaxed">{preset.summary}</p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-2">
                <button
                  type="button"
                  onClick={() => onUseTemplate(preset.build())}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087b5a] hover:text-[#066549]"
                >
                  <span>Use this template</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
