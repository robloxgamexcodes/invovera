import type { User } from 'firebase/auth';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import type {
  ActiveView,
  BusinessProfileData,
  DocumentStatus,
  DocumentType,
  InvoiceDraft,
  SavedDocumentSummary,
  SavedSvgAsset,
  SubType,
} from './types';
import { DocumentLibrary } from './components/DocumentLibrary';
import { EditorialSections } from './components/EditorialSections';
import { InvoiceForm } from './components/InvoiceForm';
import { InvoicePreview } from './components/InvoicePreview';
import { Sidebar } from './components/Sidebar';
import { SvgLayerStudio } from './components/SvgLayerStudio';
import { TemplateGallery } from './components/TemplateGallery';
import { auth, FIREBASE_CONSOLE_UPGRADE_URL, googleProvider, isQuotaExceededError } from './lib/firebase';
import {
  deleteCloudDocument,
  deleteCloudSvgAsset,
  deleteLocalDocument,
  deleteLocalSvgAsset,
  ensureUserAccountDoc,
  listCloudDocuments,
  listCloudSvgAssets,
  listLocalDocuments,
  listLocalSvgAssets,
  loadActiveDraftFromSession,
  loadCloudDocumentItems,
  loadCloudProfile,
  loadLocalProfile,
  saveActiveDraftToSession,
  saveCloudDocument,
  saveCloudProfile,
  saveCloudSvgAsset,
  saveLocalDocument,
  saveLocalProfile,
  saveLocalSvgAsset,
  updateCloudDocumentStatus,
  updateLocalDocumentStatus,
} from './lib/storage';
import {
  createDefaultDraft,
  generateSafeId,
  getDefaultLabels,
  sanitizeHexColor,
} from './lib/validation';

const HERO_COPY: Record<DocumentType, { title: string; subtitle: string }> = {
  invoice: {
    title: 'Free Invoice Generator',
    subtitle:
      'Create professional invoices in minutes. Fill in your details, customize the look, and download a polished PDF — free and easy.',
  },
  receipt: {
    title: 'Free Receipt Generator',
    subtitle:
      'Issue clear proof-of-payment receipts with payment method tracking, a clean PAID stamp, and instant PDF export.',
  },
  quote: {
    title: 'Free Quotation Generator',
    subtitle:
      'Prepare itemized project estimates with validity dates, optional percentage discounts, and custom terms.',
  },
  payslip: {
    title: 'Free Pay Slip Generator',
    subtitle:
      'Format clean earnings and deduction statements for employees or contractors, ready to print or save as PDF.',
  },
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [activeView, setActiveView] = useState<ActiveView>('generator');
  const [profile, setProfile] = useState<BusinessProfileData | null>(() => loadLocalProfile());
  const [draft, setDraft] = useState<InvoiceDraft>(() => {
    const restored = loadActiveDraftFromSession();
    return restored ?? createDefaultDraft('invoice', loadLocalProfile() ?? undefined);
  });

  const [documents, setDocuments] = useState<SavedDocumentSummary[]>(() => listLocalDocuments());
  const [svgAssets, setSvgAssets] = useState<SavedSvgAsset[]>(() => listLocalSvgAssets());
  const [loadingDocs, setLoadingDocs] = useState(false);

  const [savingDoc, setSavingDoc] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [savingDefaults, setSavingDefaults] = useState(false);
  const [defaultsSavedNotice, setDefaultsSavedNotice] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<{ text: string; isQuota?: boolean } | null>(null);

  // Sync dynamic brand accent custom property on :root
  useEffect(() => {
    document.documentElement.style.setProperty('--accent', sanitizeHexColor(draft.accentColor));
  }, [draft.accentColor]);

  // Keep local session draft backed up without hitting Firestore on keystrokes
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveActiveDraftToSession(draft);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draft]);

  const surfaceError = useCallback((error: unknown, fallback: string) => {
    if (isQuotaExceededError(error)) {
      setBannerError({
        text: 'Daily Firestore free-tier quota exceeded. Quota resets midnight Pacific, or you can upgrade your database plan.',
        isQuota: true,
      });
      return;
    }
    const raw = error instanceof Error ? error.message : fallback;
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      setBannerError({ text: parsed.error || fallback });
    } catch {
      setBannerError({ text: raw || fallback });
    }
  }, []);

  // Auth listener & one-time bounded cloud hydration
  useEffect(() => {
    let cancelled = false;
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setProfile(loadLocalProfile());
        setDocuments(listLocalDocuments());
        setSvgAssets(listLocalSvgAssets());
        return;
      }

      setLoadingDocs(true);
      setBannerError(null);
      try {
        await ensureUserAccountDoc(nextUser);
        const [cloudProfile, cloudDocs, cloudSvgs] = await Promise.all([
          loadCloudProfile(nextUser.uid),
          listCloudDocuments(nextUser.uid),
          listCloudSvgAssets(nextUser.uid),
        ]);
        if (cancelled) return;
        setProfile(cloudProfile);
        setDocuments(cloudDocs);
        setSvgAssets(cloudSvgs);
        if (cloudProfile) {
          setDraft((prev) =>
            prev.businessName === 'Your Business Name' && !prev.isPersisted
              ? {
                  ...prev,
                  businessName: cloudProfile.businessName || prev.businessName,
                  businessEmail: cloudProfile.email || prev.businessEmail,
                  businessAddress: cloudProfile.address || prev.businessAddress,
                  businessPhone: cloudProfile.phone || prev.businessPhone,
                  businessWebsite: cloudProfile.website || prev.businessWebsite,
                  businessTaxId: cloudProfile.taxId || prev.businessTaxId,
                  currency: cloudProfile.defaultCurrency || prev.currency,
                  accentColor: sanitizeHexColor(cloudProfile.defaultAccent || prev.accentColor),
                  template: cloudProfile.defaultTemplate || prev.template,
                  notes: cloudProfile.defaultNotes || prev.notes,
                  logoData: cloudProfile.logoSvg || prev.logoData,
                }
              : prev
          );
        }
      } catch (error) {
        if (!cancelled) surfaceError(error, 'Could not load your saved cloud workspace.');
      } finally {
        if (!cancelled) setLoadingDocs(false);
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [surfaceError]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setBannerError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code !== 'auth/popup-closed-by-user') {
        surfaceError(error, 'Google sign-in could not be completed.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      setDraft((prev) => ({ ...prev, isPersisted: false }));
      setSaveFeedback(null);
    } catch (error) {
      surfaceError(error, 'Could not sign out.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSelectDocTool = (docType: DocumentType) => {
    setActiveView('generator');
    setSaveFeedback(null);
    setDraft((prev) => {
      if (prev.docType === docType) return prev;
      const nextLabels = getDefaultLabels(docType);
      const seqMatch = prev.invoiceNo.match(/(\d+)$/);
      const seq = seqMatch ? seqMatch[1] : '001';
      return {
        ...prev,
        docType,
        subType: docType === 'quote' ? 'quote' : prev.subType === 'quote' ? 'standard' : prev.subType,
        invoiceNo: `${nextLabels.prefix}${seq}`,
        labelTitle: nextLabels.labelTitle,
        labelBillTo: nextLabels.labelBillTo,
        labelNotes: nextLabels.labelNotes,
        labelTotal: nextLabels.labelTotal,
        showDueDate: docType !== 'receipt',
        showStamp: docType === 'receipt' ? true : prev.status === 'paid',
        status: docType === 'receipt' ? 'paid' : prev.status === 'paid' ? 'draft' : prev.status,
      };
    });
  };

  const handleSelectSubType = (subType: SubType) => {
    if (subType === 'quote') {
      handleSelectDocTool('quote');
      return;
    }
    setDraft((prev) => {
      const switchingFromQuote = prev.docType === 'quote';
      const labels = switchingFromQuote ? getDefaultLabels('invoice') : null;
      return {
        ...prev,
        docType: switchingFromQuote ? 'invoice' : prev.docType,
        subType,
        recurringFrequency: subType === 'recurring' ? (prev.recurringFrequency === 'none' ? 'monthly' : prev.recurringFrequency) : 'none',
        ...(labels
          ? {
              invoiceNo: prev.invoiceNo.replace(/^QUO-/i, 'INV-'),
              labelTitle: labels.labelTitle,
              labelBillTo: labels.labelBillTo,
              labelNotes: labels.labelNotes,
              labelTotal: labels.labelTotal,
            }
          : {}),
      };
    });
  };

  const handleSaveBusinessDefaults = async () => {
    setSavingDefaults(true);
    setBannerError(null);
    const nextProfile: BusinessProfileData = {
      businessName: draft.businessName,
      email: draft.businessEmail,
      address: draft.businessAddress,
      phone: draft.businessPhone,
      website: draft.businessWebsite,
      taxId: draft.businessTaxId,
      defaultCurrency: draft.currency,
      defaultAccent: sanitizeHexColor(draft.accentColor),
      defaultTemplate: draft.template,
      defaultNotes: draft.notes,
      logoSvg: draft.logoData,
    };

    try {
      if (user) {
        await saveCloudProfile(user, nextProfile);
      } else {
        saveLocalProfile(nextProfile);
      }
      setProfile(nextProfile);
      setDefaultsSavedNotice(user ? 'Saved to profile' : 'Remembered');
      window.setTimeout(() => setDefaultsSavedNotice(null), 2200);
    } catch (error) {
      surfaceError(error, 'Could not save sender defaults.');
    } finally {
      setSavingDefaults(false);
    }
  };

  const handleSaveDocument = async () => {
    setSavingDoc(true);
    setBannerError(null);
    try {
      const saved = user ? await saveCloudDocument(user, draft) : saveLocalDocument(draft);
      setDraft((prev) => ({ ...prev, id: saved.id, isPersisted: true }));
      setDocuments((prev) => [saved, ...prev.filter((d) => d.id !== saved.id)]);
      setSaveFeedback(user ? 'Saved to your cloud account.' : 'Saved to browser drafts.');
    } catch (error) {
      surfaceError(error, 'Could not save document.');
    } finally {
      setSavingDoc(false);
    }
  };

  const handleResetDraft = () => {
    setDraft(createDefaultDraft(draft.docType, profile ?? undefined));
    setSaveFeedback(null);
  };

  const handleOpenDocument = async (summary: SavedDocumentSummary) => {
    setBannerError(null);
    try {
      const items =
        summary.source === 'cloud' && user
          ? await loadCloudDocumentItems(user.uid, summary.id)
          : summary.items ?? [];
      const { source: _source, subtotal: _sub, taxAmount: _tax, total: _tot, itemCount: _cnt, updatedAtMs: _ms, ...rest } =
        summary;
      setDraft({
        ...rest,
        items:
          items.length > 0
            ? items
            : [{ id: generateSafeId('item'), description: '', quantity: 1, rate: 0 }],
        isPersisted: true,
      });
      setSaveFeedback(summary.source === 'cloud' ? 'Loaded from cloud library.' : 'Loaded from browser drafts.');
      setActiveView('generator');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      surfaceError(error, 'Could not load line items for this document.');
    }
  };

  const handleDuplicateDocument = async (summary: SavedDocumentSummary) => {
    setBannerError(null);
    try {
      const items =
        summary.source === 'cloud' && user
          ? await loadCloudDocumentItems(user.uid, summary.id)
          : summary.items ?? [];
      const { source: _source, subtotal: _sub, taxAmount: _tax, total: _tot, itemCount: _cnt, updatedAtMs: _ms, ...rest } =
        summary;
      setDraft({
        ...rest,
        id: generateSafeId('doc'),
        invoiceNo: `${summary.invoiceNo}-COPY`.slice(0, 60),
        status: summary.docType === 'receipt' ? 'paid' : 'draft',
        items: items.map((i) => ({ ...i, id: generateSafeId('item') })),
        isPersisted: false,
      });
      setSaveFeedback('Duplicated into editor. Save when ready.');
      setActiveView('generator');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      surfaceError(error, 'Could not duplicate document.');
    }
  };

  const handleChangeStatus = async (summary: SavedDocumentSummary, status: DocumentStatus) => {
    setBannerError(null);
    try {
      if (user && summary.source === 'cloud') {
        await updateCloudDocumentStatus(user.uid, summary.id, status, summary.showStamp);
      } else {
        updateLocalDocumentStatus(summary.id, status);
      }
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === summary.id
            ? { ...d, status, showStamp: status === 'paid' ? true : d.showStamp, updatedAtMs: Date.now() }
            : d
        )
      );
      if (draft.id === summary.id) {
        setDraft((prev) => ({ ...prev, status, showStamp: status === 'paid' ? true : prev.showStamp }));
      }
    } catch (error) {
      surfaceError(error, 'Could not update document status.');
    }
  };

  const handleDeleteDocument = async (summary: SavedDocumentSummary) => {
    setBannerError(null);
    try {
      if (user && summary.source === 'cloud') {
        await deleteCloudDocument(user.uid, summary.id);
      } else {
        deleteLocalDocument(summary.id);
      }
      setDocuments((prev) => prev.filter((d) => d.id !== summary.id));
      if (draft.id === summary.id) {
        setDraft((prev) => ({ ...prev, isPersisted: false }));
      }
    } catch (error) {
      surfaceError(error, 'Could not delete document.');
    }
  };

  const handleSaveSvgAsset = async (asset: {
    id?: string;
    name: string;
    prompt: string;
    svgMarkup: string;
  }) => {
    const saved = user
      ? await saveCloudSvgAsset(user, asset)
      : saveLocalSvgAsset({
          id: asset.id ?? generateSafeId('svg'),
          name: asset.name,
          prompt: asset.prompt,
          svgMarkup: asset.svgMarkup,
        });
    setSvgAssets((prev) => [saved, ...prev.filter((a) => a.id !== saved.id)]);
  };

  const handleDeleteSvgAsset = async (assetId: string) => {
    setBannerError(null);
    try {
      if (user) {
        await deleteCloudSvgAsset(user.uid, assetId);
      } else {
        deleteLocalSvgAsset(assetId);
      }
      setSvgAssets((prev) => prev.filter((a) => a.id !== assetId));
    } catch (error) {
      surfaceError(error, 'Could not delete SVG asset.');
    }
  };

  const handleJumpToSection = (sectionId: string) => {
    if (activeView !== 'generator') {
      setActiveView('generator');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const hero = HERO_COPY[draft.docType];

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[224px_minmax(0,1fr)] bg-[#f5f4ef] text-[#202522]">
      <Sidebar
        activeView={activeView}
        activeDocType={draft.docType}
        savedCount={documents.length}
        mobileOpen={mobileNavOpen}
        onToggleMobile={setMobileNavOpen}
        onSelectDocTool={handleSelectDocTool}
        onSelectView={setActiveView}
        onJumpToSection={handleJumpToSection}
        user={user}
        authReady={authReady}
        authBusy={authBusy}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      <main className="print-only-container w-full max-w-[1280px] mx-auto px-4 sm:px-8 lg:px-10 py-7 lg:py-9 min-w-0">
        {bannerError && (
          <div
            role="alert"
            className="no-print mb-5 flex items-start justify-between gap-3 rounded-xl border border-[#e7cbc5] bg-[#fdf5f3] px-4 py-3 text-xs text-[#8f3428]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {bannerError.text}{' '}
                {bannerError.isQuota && (
                  <a
                    href={FIREBASE_CONSOLE_UPGRADE_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="underline font-semibold"
                  >
                    Open Firestore plan settings
                  </a>
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setBannerError(null)}
              aria-label="Dismiss error"
              className="p-0.5 rounded hover:bg-[#f6e4e0]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeView === 'generator' && (
          <>
            <header className="no-print max-w-2xl">
              <h1 className="font-display text-[clamp(28px,3.2vw,40px)] font-semibold leading-[1.1] tracking-[-0.03em] text-[#202522] text-balance">
                {hero.title}
              </h1>
              <p className="text-[13.5px] text-[#646c66] mt-2 leading-relaxed">{hero.subtitle}</p>
            </header>

            <section
              id="generator"
              className="mt-7 grid grid-cols-1 lg:grid-cols-[minmax(0,1.06fr)_minmax(0,0.94fr)] gap-7 items-start"
            >
              <div className="no-print min-w-0">
                <InvoiceForm
                  draft={draft}
                  onChange={setDraft}
                  onSelectSubType={handleSelectSubType}
                  onOpenSvgStudio={() => setActiveView('svg-studio')}
                  onSaveBusinessDefaults={handleSaveBusinessDefaults}
                  savingDefaults={savingDefaults}
                  defaultsSavedNotice={defaultsSavedNotice}
                  isSignedIn={Boolean(user)}
                />
              </div>
              <InvoicePreview
                draft={draft}
                onChange={setDraft}
                onSaveDocument={handleSaveDocument}
                onResetDraft={handleResetDraft}
                savingDoc={savingDoc}
                saveFeedback={saveFeedback}
                isSignedIn={Boolean(user)}
              />
            </section>

            <EditorialSections
              onSelectDocTool={handleSelectDocTool}
              onSelectView={(v) => {
                setActiveView(v);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onScrollToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            />
          </>
        )}

        {activeView === 'library' && (
          <DocumentLibrary
            documents={documents}
            loading={loadingDocs}
            isSignedIn={Boolean(user)}
            userEmail={user?.email ?? null}
            onSignIn={handleSignIn}
            onCreateNew={(docType) => {
              setDraft(createDefaultDraft(docType, profile ?? undefined));
              setSaveFeedback(null);
              setActiveView('generator');
            }}
            onOpenDocument={handleOpenDocument}
            onDuplicateDocument={handleDuplicateDocument}
            onChangeStatus={handleChangeStatus}
            onDeleteDocument={handleDeleteDocument}
          />
        )}

        {activeView === 'templates' && (
          <TemplateGallery
            onUseTemplate={(nextDraft) => {
              setDraft(nextDraft);
              setSaveFeedback('Template loaded. Customize any field below.');
              setActiveView('generator');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeView === 'svg-studio' && (
          <SvgLayerStudio
            currentLogo={draft.logoData}
            businessName={draft.businessName}
            accentColor={draft.accentColor}
            savedAssets={svgAssets}
            isSignedIn={Boolean(user)}
            onApplyToInvoice={(svgMarkup) => {
              setDraft((prev) => ({ ...prev, logoData: svgMarkup }));
              setSaveFeedback('Custom layered SVG applied to invoice header.');
              setActiveView('generator');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSaveAsset={handleSaveSvgAsset}
            onDeleteAsset={handleDeleteSvgAsset}
          />
        )}
      </main>
    </div>
  );
}
