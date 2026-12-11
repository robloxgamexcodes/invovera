import {
  ArrowRight,
  BookmarkCheck,
  Calculator,
  ClipboardPaste,
  Cloud,
  Download,
  Eye,
  FileDown,
  Layers,
  PenLine,
  Percent,
  Plus,
} from 'lucide-react';
import type { ActiveView, DocumentType } from '../types';
import { BrandMark } from './Sidebar';

interface EditorialSectionsProps {
  onSelectDocTool: (docType: DocumentType) => void;
  onSelectView: (view: ActiveView) => void;
  onScrollToTop: () => void;
}

const FEATURES = [
  {
    icon: Eye,
    title: 'Live preview as you type',
    body: 'See Classic, Modern, or Minimal templates update instantly while entering your business and client details.',
  },
  {
    icon: Calculator,
    title: 'Totals that add up',
    body: 'Line totals, subtotals, flat or percentage discounts, shipping, and tax recalculate automatically.',
  },
  {
    icon: Percent,
    title: 'Tax, discount and shipping',
    body: 'Toggle the fields that apply to each engagement so every final figure is transparent.',
  },
  {
    icon: Plus,
    title: 'Flexible line items',
    body: 'Add, duplicate, or remove products, milestones, hourly entries, or payroll allowances with ease.',
  },
  {
    icon: BookmarkCheck,
    title: 'Save your sender details',
    body: 'Remember your business name, address, tax ID, currency, and logo across future invoices.',
  },
  {
    icon: Cloud,
    title: 'Optional Google cloud sync',
    body: 'Start immediately without an account, or sign in with Google to save documents and profiles securely.',
  },
  {
    icon: FileDown,
    title: 'Watermark-free PDF & HTML',
    body: 'Print directly to PDF in clean Letter or A4 proportions, or download a standalone HTML copy.',
  },
  {
    icon: ClipboardPaste,
    title: 'Paste from a spreadsheet',
    body: 'Copy Description, Qty, and Rate columns straight from Excel or Google Sheets into the item table.',
  },
  {
    icon: Layers,
    title: 'Editable layered SVG logos',
    body: 'Upload or customize vector brandmarks with individual layer toggles, reordering, text editing, and recoloring.',
  },
];

const AUDIENCES = [
  {
    title: 'Freelancers',
    body: 'Designers, writers, developers, and independent professionals billing clients for fixed projects or hourly sprints.',
  },
  {
    title: 'Small businesses',
    body: 'Make clear invoices and paid receipts for products, services, and everyday customer transactions.',
  },
  {
    title: 'Consultants',
    body: 'Present advisory retainers, milestone quotations, and workshop fees in an understated editorial layout.',
  },
  {
    title: 'Contractors',
    body: 'Break down labor, materials, tax, and delivery charges so customers understand every line of completed work.',
  },
];

const FAQS = [
  {
    q: 'Is this invoice generator really free?',
    a: 'Yes. You can build invoices, receipts, quotations, and pay slips, customize layouts and accent colors, and print or save watermark-free PDFs without paying or signing up.',
  },
  {
    q: 'Do I need an account to make an invoice?',
    a: 'No account is required. Drafts save locally in your browser by default. If you want cross-device access to your history, sender profile, and custom SVG brandmarks, sign in optionally with Google.',
  },
  {
    q: 'Where are my invoices stored, and is it private?',
    a: 'When using Invoiceize as a guest, documents stay inside your browser storage. When signed in with Google, your records are stored privately in your own authenticated Firebase workspace accessible only to your account.',
  },
  {
    q: 'Can I paste line items from Excel or Google Sheets?',
    a: 'Yes. Copy tab-separated rows with Description, Qty, and Rate columns and paste straight into any description cell, or use the Paste from Sheets panel above the table.',
  },
  {
    q: 'What should an invoice include?',
    a: 'Include your business name and contact details, client information, a unique invoice number, issue and due dates, itemized descriptions with quantities and rates, tax or discounts, total amount due, and payment instructions.',
  },
  {
    q: 'Can I edit my logo and brand color?',
    a: 'Yes. Pick one of the curated accent colors or choose any custom hex hue, upload a PNG/JPG/SVG logo, or open the SVG Logo Studio to toggle layers, reorder groups, edit vector text, recolor shapes, and export .svg files.',
  },
  {
    q: 'Can I change headings or wording on the document?',
    a: 'Check Edit wording inside section 4 (Details) to customize the document title, recipient label, grand total label, and notes heading to match your language or region.',
  },
  {
    q: 'Should I download a PDF or HTML file?',
    a: 'Choose Download PDF / Print and pick Save as PDF in your browser dialog for sending finalized documents to clients. Choose Download HTML if you want a clean standalone markup snapshot.',
  },
];

export function EditorialSections({
  onSelectDocTool,
  onSelectView,
  onScrollToTop,
}: EditorialSectionsProps) {
  return (
    <div className="no-print">
      {/* How it works */}
      <section id="how" className="mt-16 scroll-mt-10">
        <h2 className="font-display text-[26px] font-semibold tracking-tight text-[#202522] text-balance">
          How to make an invoice in 3 steps
        </h2>
        <p className="font-serif-editorial text-[13px] text-[#646c66] mt-1.5 mb-6">
          From a blank page to a professional invoice — it only takes a moment.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {[
            {
              marker: '1',
              title: 'Fill in who and what',
              body: 'Add your business and client details, then enter or paste the products and services you provided.',
            },
            {
              marker: '2',
              title: 'Pick a look',
              body: 'Switch between Classic, Modern, and Minimal layouts, pick an accent color, and attach your SVG mark.',
            },
            {
              marker: '3',
              title: 'Download and send',
              body: 'Save a watermark-free PDF via print, export standalone HTML, or store a copy in Saved documents.',
            },
          ].map((step) => (
            <div
              key={step.marker}
              className="bg-white border border-[#e7e9e4] rounded-xl p-5"
            >
              <div className="w-7 h-7 rounded-lg bg-[#e5f1eb] text-[#087b5a] text-xs font-bold grid place-items-center mb-3.5 tabular-nums">
                {step.marker === '3' ? <Download className="w-3.5 h-3.5" /> : step.marker}
              </div>
              <h3 className="text-[13px] font-semibold text-[#202522] mb-1.5">{step.title}</h3>
              <p className="text-xs text-[#646c66] leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* What goes on an invoice */}
      <section className="mt-16">
        <h2 className="font-display text-[26px] font-semibold tracking-tight text-[#202522] text-balance">
          What goes on an invoice
        </h2>
        <p className="font-serif-editorial text-[13px] text-[#646c66] mt-1.5 mb-5 max-w-2xl">
          Every invoice should clearly explain who is charging, what the customer is paying for, and when payment is due.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-white border border-[#e7e9e4] rounded-xl p-6">
          <ul className="list-disc pl-5 space-y-2 text-[13px] text-[#4b554e]">
            <li>Your business name, logo, and contact details</li>
            <li>Customer or client name and billing address</li>
            <li>A unique, sequential invoice number</li>
            <li>Issue date and payment due date</li>
          </ul>
          <ul className="list-disc pl-5 space-y-2 text-[13px] text-[#4b554e]">
            <li>Clear item descriptions and quantities</li>
            <li>Unit rates, subtotal, tax, shipping, and discounts</li>
            <li>Final total amount due and currency symbol</li>
            <li>Payment instructions, method, or a short thank-you note</li>
          </ul>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mt-16 scroll-mt-10">
        <h2 className="font-display text-[26px] font-semibold tracking-tight text-[#202522] text-balance">
          Everything a small business invoice needs
        </h2>
        <p className="font-serif-editorial text-[13px] text-[#646c66] mt-1.5 mb-6">
          Simple tools to create clear, accurate documents for your day-to-day work.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="bg-white border border-[#e7e9e4] rounded-xl p-5">
              <div className="w-7 h-7 rounded-lg bg-[#e5f1eb] text-[#087b5a] grid place-items-center mb-3.5">
                <Icon className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-[13px] font-semibold text-[#202522] mb-1.5">{title}</h3>
              <p className="text-xs text-[#646c66] leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Audience */}
      <section className="mt-16">
        <h2 className="font-display text-[26px] font-semibold tracking-tight text-[#202522] text-balance">
          Who this invoice generator is for
        </h2>
        <p className="font-serif-editorial text-[13px] text-[#646c66] mt-1.5 mb-6">
          A practical starting point for people who need to bill clients and keep their paperwork organized.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {AUDIENCES.map((item) => (
            <div key={item.title} className="bg-white border border-[#e7e9e4] rounded-xl p-5">
              <h3 className="text-[13px] font-semibold text-[#202522] mb-1.5">{item.title}</h3>
              <p className="text-xs text-[#646c66] leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Invoice vs receipt vs quote */}
      <section id="compare" className="mt-16 scroll-mt-10">
        <h2 className="font-display text-[26px] font-semibold tracking-tight text-[#202522] text-balance">
          Invoice vs receipt vs quote
        </h2>
        <p className="font-serif-editorial text-[13px] text-[#646c66] mt-1.5 mb-6">
          These documents serve different purposes during a sale or service — switch straight to the one you need.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {[
            {
              type: 'quote' as DocumentType,
              title: 'Quote',
              body: 'A quote outlines the expected cost of work and validity window before a customer agrees to proceed.',
              cta: 'Open quotation generator',
            },
            {
              type: 'invoice' as DocumentType,
              title: 'Invoice',
              body: 'An invoice requests payment for products delivered or services completed, with clear due dates.',
              cta: 'Open invoice generator',
            },
            {
              type: 'receipt' as DocumentType,
              title: 'Receipt',
              body: 'A receipt confirms that payment has already been received, complete with payment method and PAID stamp.',
              cta: 'Open receipt generator',
            },
          ].map((card) => (
            <div
              key={card.type}
              className="bg-white border border-[#e7e9e4] rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <h3 className="text-[13px] font-semibold text-[#202522] mb-1.5">{card.title}</h3>
                <p className="text-xs text-[#646c66] leading-relaxed">{card.body}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSelectDocTool(card.type);
                  onScrollToTop();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087b5a] hover:text-[#066549] w-fit"
              >
                <span>{card.cta}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mt-16 scroll-mt-10">
        <h2 className="font-display text-[26px] font-semibold tracking-tight text-[#202522] text-balance">
          Invoice generator FAQ
        </h2>
        <p className="font-serif-editorial text-[13px] text-[#646c66] mt-1.5 mb-5">
          Quick answers to common questions about creating, customizing, and saving invoices.
        </p>
        <div className="border-t border-[#e7e9e4]">
          {FAQS.map((item, idx) => (
            <details
              key={item.q}
              open={idx === 0}
              className="group border-b border-[#e7e9e4] py-4"
            >
              <summary className="cursor-pointer flex items-center justify-between gap-4 text-[13.5px] font-semibold text-[#202522]">
                <span>{item.q}</span>
                <span className="text-[#087b5a] text-base leading-none shrink-0 group-open:hidden">
                  +
                </span>
                <span className="text-[#087b5a] text-base leading-none shrink-0 hidden group-open:inline">
                  −
                </span>
              </summary>
              <p className="text-[12.5px] text-[#5e6761] leading-relaxed mt-2.5 max-w-3xl">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <div className="bg-white border border-[#e7e9e4] rounded-xl px-7 py-6 mt-14 mb-12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-[22px] font-semibold tracking-tight text-[#202522]">
            Your next invoice, done in two minutes
          </h2>
          <p className="text-xs text-[#646c66] mt-1">
            Fill in your details, review the live preview, and download a watermark-free PDF.
          </p>
        </div>
        <button
          type="button"
          onClick={onScrollToTop}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#087b5a] hover:bg-[#066549] text-white px-5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <PenLine className="w-3.5 h-3.5" />
          <span>Start your invoice</span>
        </button>
      </div>

      {/* Footer */}
      <footer className="border-t border-[#e7e9e4] pt-7 pb-4 flex flex-col sm:flex-row justify-between gap-6 text-xs text-[#646c66]">
        <div className="space-y-1.5">
          <BrandMark />
          <p className="text-xs text-[#646c66]">Simple tools for everyday business paperwork.</p>
          <p className="text-[11px] text-[#7b847e]">© 2026 Invoiceize. All rights reserved.</p>
        </div>
        <div className="flex flex-wrap items-start gap-x-6 gap-y-2 text-xs">
          <button
            type="button"
            onClick={() => {
              onSelectDocTool('invoice');
              onScrollToTop();
            }}
            className="hover:text-[#087b5a] transition-colors"
          >
            Invoice generator
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectDocTool('receipt');
              onScrollToTop();
            }}
            className="hover:text-[#087b5a] transition-colors"
          >
            Receipt generator
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectDocTool('quote');
              onScrollToTop();
            }}
            className="hover:text-[#087b5a] transition-colors"
          >
            Quotation generator
          </button>
          <button
            type="button"
            onClick={() => onSelectView('templates')}
            className="hover:text-[#087b5a] transition-colors"
          >
            Templates
          </button>
          <button
            type="button"
            onClick={() => onSelectView('svg-studio')}
            className="hover:text-[#087b5a] transition-colors"
          >
            SVG studio
          </button>
          <a href="#faq" className="hover:text-[#087b5a] transition-colors">
            FAQ
          </a>
        </div>
      </footer>
    </div>
  );
}
