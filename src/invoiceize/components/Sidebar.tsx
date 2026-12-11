import type { User } from 'firebase/auth';
import {
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Layers,
  LayoutTemplate,
  LogIn,
  LogOut,
  Menu,
  Receipt,
  X,
} from 'lucide-react';
import type { ActiveView, DocumentType } from '../types';

interface SidebarProps {
  activeView: ActiveView;
  activeDocType: DocumentType;
  savedCount: number;
  mobileOpen: boolean;
  onToggleMobile: (open: boolean) => void;
  onSelectDocTool: (docType: DocumentType) => void;
  onSelectView: (view: ActiveView) => void;
  onJumpToSection: (sectionId: string) => void;
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function BrandMark() {
  return (
    <span className="inline-flex items-center gap-2 font-bold text-[17px] tracking-tight text-[#202522] whitespace-nowrap shrink-0">
      <svg
        width="18"
        height="18"
        viewBox="0 0 18 18"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="1" y="1" width="16" height="16" rx="4" stroke="#202522" strokeWidth="1.75" />
        <rect x="4.5" y="4.5" width="9" height="9" rx="1.75" fill="#087b5a" />
      </svg>
      <span>
        <span className="text-[#087b5a]">invoice</span>ize
      </span>
    </span>
  );
}

function getUserInitials(user: User): string {
  const source = user.displayName || user.email || 'U';
  const parts = source.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function Sidebar({
  activeView,
  activeDocType,
  savedCount,
  mobileOpen,
  onToggleMobile,
  onSelectDocTool,
  onSelectView,
  onJumpToSection,
  user,
  authReady,
  authBusy,
  onSignIn,
  onSignOut,
}: SidebarProps) {
  const toolItems: { type: DocumentType; label: string; icon: typeof FileText }[] = [
    { type: 'invoice', label: 'Invoice generator', icon: FileText },
    { type: 'receipt', label: 'Receipt generator', icon: Receipt },
    { type: 'quote', label: 'Quotation generator', icon: FileCheck2 },
    { type: 'payslip', label: 'Pay slips & bills', icon: FileSpreadsheet },
  ];

  const workspaceViews: { view: ActiveView; label: string; icon: typeof FolderOpen; count?: number }[] = [
    { view: 'library', label: 'Saved documents', icon: FolderOpen, count: savedCount },
    { view: 'templates', label: 'Template library', icon: LayoutTemplate },
    { view: 'svg-studio', label: 'SVG logo studio', icon: Layers },
  ];

  const resourceLinks = [
    { id: 'how', label: 'How it works' },
    { id: 'features', label: 'Features' },
    { id: 'compare', label: 'Invoice vs receipt' },
    { id: 'faq', label: 'FAQs' },
  ];

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-2 mb-7">
        <button
          type="button"
          onClick={() => {
            onSelectDocTool('invoice');
            onToggleMobile(false);
          }}
          className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087b5a] rounded"
        >
          <BrandMark />
        </button>
        <button
          type="button"
          onClick={() => onToggleMobile(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-lg text-[#5d6660] hover:bg-[#eceee9] hover:text-[#202522]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-6">
        <div>
          <p className="text-[11px] font-medium text-[#757d77] px-2.5 mb-2">Generators</p>
          <nav aria-label="Document generators" className="space-y-0.5">
            {toolItems.map(({ type, label, icon: Icon }) => {
              const active = activeView === 'generator' && activeDocType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    onSelectDocTool(type);
                    onToggleMobile(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] transition-colors whitespace-nowrap text-left ${
                    active
                      ? 'bg-[#e5f1eb] text-[#087b5a] font-semibold'
                      : 'text-[#555f58] hover:bg-[#efefe9] hover:text-[#202522] font-normal'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={active ? 2 : 1.75} />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[#757d77] px-2.5 mb-2">Workspace</p>
          <nav aria-label="Workspace views" className="space-y-0.5">
            {workspaceViews.map(({ view, label, icon: Icon, count }) => {
              const active = activeView === view;
              return (
                <button
                  key={view}
                  type="button"
                  onClick={() => {
                    onSelectView(view);
                    onToggleMobile(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13px] transition-colors whitespace-nowrap text-left ${
                    active
                      ? 'bg-[#e5f1eb] text-[#087b5a] font-semibold'
                      : 'text-[#555f58] hover:bg-[#efefe9] hover:text-[#202522] font-normal'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={active ? 2 : 1.75} />
                    <span className="truncate">{label}</span>
                  </span>
                  {typeof count === 'number' && count > 0 && (
                    <span className="text-[11px] tabular-nums text-[#6d7670]">{count}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[#757d77] px-2.5 mb-2">Resources</p>
          <nav aria-label="Resources" className="space-y-0.5">
            {resourceLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => {
                  onJumpToSection(link.id);
                  onToggleMobile(false);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg text-[13px] text-[#5e6861] hover:bg-[#efefe9] hover:text-[#202522] transition-colors whitespace-nowrap"
              >
                {link.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      <div className="pt-4 mt-4 border-t border-[#e7e9e4]">
        {!authReady ? (
          <div className="h-10 rounded-lg bg-[#eceee9] animate-pulse" />
        ) : user ? (
          <div className="space-y-2.5 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account avatar'}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-[#dfe3dc] shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#e5f1eb] text-[#087b5a] text-xs font-semibold flex items-center justify-center shrink-0">
                  {getUserInitials(user)}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#202522] truncate">
                  {user.displayName || 'Signed in'}
                </p>
                <p className="text-[11px] text-[#646c66] truncate">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              disabled={authBusy}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#dfe3dc] bg-white hover:bg-[#f2f3ee] text-xs font-medium text-[#424b45] transition-colors disabled:opacity-60"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2 px-1">
            <button
              type="button"
              onClick={onSignIn}
              disabled={authBusy}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#dce0d9] hover:border-[#087b5a] hover:text-[#087b5a] text-xs font-medium text-[#2c342f] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span>{authBusy ? 'Signing in…' : 'Sign in with Google'}</span>
            </button>
            <p className="text-[11px] leading-snug text-[#6d7670] px-0.5">
              Optional cloud sync for saved documents and SVG marks.
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Compact mobile top bar */}
      <header className="no-print lg:hidden sticky top-0 z-30 h-14 px-4 bg-[#f8f8f4] border-b border-[#e7e9e4] flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onSelectDocTool('invoice')}
          className="text-left"
        >
          <BrandMark />
        </button>
        <button
          type="button"
          onClick={() => onToggleMobile(true)}
          aria-label="Open menu"
          className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#e3e6e0] bg-white text-[#202522]"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-[#202522]/30"
            onClick={() => onToggleMobile(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full bg-[#f8f8f4] border-r border-[#e7e9e4] p-5">
            {navContent}
          </aside>
        </div>
      )}

      {/* Desktop sticky sidebar */}
      <aside className="no-print hidden lg:block sticky top-0 h-screen bg-[#f8f8f4] border-r border-[#e7e9e4] px-3.5 py-6">
        {navContent}
      </aside>
    </>
  );
}
