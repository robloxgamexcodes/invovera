import { useMemo, useState } from 'react';
import {
  Archive,
  Copy,
  FilePlus2,
  FolderOpen,
  LogIn,
  Search,
  Trash2,
} from 'lucide-react';
import type { DocumentStatus, DocumentType, SavedDocumentSummary } from '../types';
import { formatMoney } from '../lib/validation';

interface DocumentLibraryProps {
  documents: SavedDocumentSummary[];
  loading: boolean;
  isSignedIn: boolean;
  userEmail: string | null;
  onSignIn: () => void;
  onCreateNew: (docType: DocumentType) => void;
  onOpenDocument: (doc: SavedDocumentSummary) => void;
  onDuplicateDocument: (doc: SavedDocumentSummary) => void;
  onChangeStatus: (doc: SavedDocumentSummary, status: DocumentStatus) => void;
  onDeleteDocument: (doc: SavedDocumentSummary) => void;
}

const STATUS_LABEL: Record<DocumentStatus, string> = {
  draft: 'Draft',
  sent: 'Sent',
  paid: 'Paid',
  overdue: 'Overdue',
  archived: 'Archived',
};

const TYPE_LABEL: Record<DocumentType, string> = {
  invoice: 'Invoice',
  receipt: 'Receipt',
  quote: 'Quote',
  payslip: 'Pay slip',
};

export function DocumentLibrary({
  documents,
  loading,
  isSignedIn,
  userEmail,
  onSignIn,
  onCreateNew,
  onOpenDocument,
  onDuplicateDocument,
  onChangeStatus,
  onDeleteDocument,
}: DocumentLibraryProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | DocumentType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | DocumentStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((doc) => {
      if (typeFilter !== 'all' && doc.docType !== typeFilter) return false;
      if (statusFilter !== 'all' && doc.status !== statusFilter) return false;
      if (!q) return true;
      return (
        doc.invoiceNo.toLowerCase().includes(q) ||
        doc.clientName.toLowerCase().includes(q) ||
        doc.businessName.toLowerCase().includes(q)
      );
    });
  }, [documents, search, statusFilter, typeFilter]);

  const paidCount = useMemo(() => documents.filter((d) => d.status === 'paid').length, [documents]);

  const filterButtons: { id: 'all' | DocumentType; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'invoice', label: 'Invoices' },
    { id: 'receipt', label: 'Receipts' },
    { id: 'quote', label: 'Quotes' },
    { id: 'payslip', label: 'Pay slips' },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] font-semibold tracking-tight text-[#202522] leading-tight">
            Saved documents
          </h1>
          <p className="text-[13px] text-[#646c66] mt-1.5">
            {isSignedIn
              ? `Synced privately to ${userEmail ?? 'your Google account'} · ${documents.length} total · ${paidCount} paid`
              : `Stored locally in this browser · ${documents.length} draft${documents.length === 1 ? '' : 's'}`}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isSignedIn && (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#e3e7e1] hover:border-[#087b5a] hover:text-[#087b5a] text-xs font-medium text-[#2b332e] whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in to sync</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onCreateNew('invoice')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#087b5a] hover:bg-[#066549] text-white text-xs font-semibold whitespace-nowrap"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>New invoice</span>
          </button>
        </div>
      </header>

      {/* Search & filter row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#eaeae3] w-fit flex-wrap">
          {filterButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setTypeFilter(btn.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                typeFilter === btn.id ? 'bg-white text-[#202522]' : 'text-[#5d6660] hover:text-[#202522]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#7f8882] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search number or client…"
              className="w-full rounded-lg border border-[#e3e7e1] bg-white pl-8 pr-3 py-1.5 text-xs text-[#202522] outline-none focus:border-[#087b5a] focus:ring-2 focus:ring-[#e4f4ec]"
            />
          </div>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | DocumentStatus)}
            className="rounded-lg border border-[#e3e7e1] bg-white px-3 py-1.5 text-xs text-[#2c342f] outline-none focus:border-[#087b5a]"
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="sent">Sent</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>

      {/* Table / Loading / Empty */}
      <div className="bg-white border border-[#e7e9e4] rounded-xl overflow-hidden">
        {loading ? (
          <div className="divide-y divide-[#f0f1ed] p-4 space-y-1">
            {[0, 1, 2].map((row) => (
              <div key={row} className="h-11 rounded-md bg-[#f3f4ef] animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <FolderOpen className="w-7 h-7 text-[#8e9791] mx-auto" />
            <h2 className="text-sm font-semibold text-[#202522]">
              {documents.length === 0 ? 'No saved documents yet' : 'No matching documents'}
            </h2>
            <p className="text-xs text-[#646c66] max-w-sm mx-auto">
              {documents.length === 0
                ? 'Fill out an invoice, receipt, quotation, or pay slip and click Save to keep a reusable history here.'
                : 'Try adjusting your search query or clearing the selected type and status filters.'}
            </p>
            {documents.length === 0 && (
              <button
                type="button"
                onClick={() => onCreateNew('invoice')}
                className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#087b5a] hover:bg-[#066549] text-white text-xs font-semibold"
              >
                Create your first invoice
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs min-w-[680px]">
              <thead>
                <tr className="border-b border-[#e7e9e4] bg-[#fbfbf9] text-[#646c66]">
                  <th className="text-left font-medium py-3 px-4">Number</th>
                  <th className="text-left font-medium py-3 px-3">Type</th>
                  <th className="text-left font-medium py-3 px-3">Client</th>
                  <th className="text-left font-medium py-3 px-3">Date</th>
                  <th className="text-left font-medium py-3 px-3">Status</th>
                  <th className="text-right font-medium py-3 px-3">Total</th>
                  <th className="text-right font-medium py-3 px-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f1ed] tabular-nums">
                {filtered.map((doc) => {
                  const isArchived = doc.status === 'archived';
                  return (
                    <tr key={doc.id} className="hover:bg-[#fafaf7] transition-colors">
                      <td className="py-3 px-4 font-semibold text-[#202522] whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenDocument(doc)}
                          className="hover:text-[#087b5a] hover:underline text-left"
                        >
                          {doc.invoiceNo || 'Untitled'}
                        </button>
                      </td>
                      <td className="py-3 px-3 text-[#5c665f] whitespace-nowrap">
                        {TYPE_LABEL[doc.docType]}
                      </td>
                      <td className="py-3 px-3 text-[#2c342f] max-w-[200px] truncate">
                        {doc.clientName || '—'}
                      </td>
                      <td className="py-3 px-3 text-[#646c66] whitespace-nowrap">
                        {doc.issueDate || '—'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {isArchived ? (
                          <span className="inline-flex items-center gap-1 text-[#6d7670]">
                            <Archive className="w-3 h-3" />
                            <span>{STATUS_LABEL[doc.status]}</span>
                          </span>
                        ) : (
                          <select
                            aria-label={`Status for ${doc.invoiceNo}`}
                            value={doc.status}
                            onChange={(e) => onChangeStatus(doc, e.target.value as DocumentStatus)}
                            className={`bg-transparent text-xs font-medium outline-none cursor-pointer ${
                              doc.status === 'paid'
                                ? 'text-[#087b5a]'
                                : doc.status === 'overdue'
                                  ? 'text-[#a64438]'
                                  : 'text-[#424b45]'
                            }`}
                          >
                            <option value="draft">Draft</option>
                            <option value="sent">Sent</option>
                            <option value="paid">Paid</option>
                            <option value="overdue">Overdue</option>
                            <option value="archived">Archive (lock)</option>
                          </select>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-[#202522] whitespace-nowrap">
                        {formatMoney(doc.total, doc.currency)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === doc.id ? (
                          <span className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteDocument(doc);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 rounded bg-[#a64438] text-white text-[11px] font-medium"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded border border-[#dfe3dc] text-[11px] text-[#525c55]"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenDocument(doc)}
                              className="px-2.5 py-1 rounded-md text-[11px] font-medium text-[#087b5a] hover:bg-[#e5f1eb]"
                            >
                              {isArchived ? 'View' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicateDocument(doc)}
                              aria-label={`Duplicate ${doc.invoiceNo}`}
                              title="Duplicate"
                              className="p-1.5 rounded-md text-[#646c66] hover:bg-[#efefe9] hover:text-[#202522]"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(doc.id)}
                              aria-label={`Delete ${doc.invoiceNo}`}
                              title="Delete"
                              className="p-1.5 rounded-md text-[#a65a50] hover:bg-[#fbf1ef]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
