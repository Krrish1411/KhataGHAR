import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { PWAInstallModal } from '../common/PWAInstallModal';
import { useLens } from '../../context/LensContext';
import {
  Home,
  Wallet,
  ArrowLeftRight,
  Users2,
  PieChart,
  Landmark,
  BarChart3,
  Activity,
  FileSpreadsheet,
  FolderLock,
  Layers,
  Settings,
  ShieldCheck,
  Shield,
  IndianRupee,
  CalendarClock,
  Download,
  StickyNote,
  Calculator,
  Sparkles,
} from 'lucide-react';
import { cn } from '../../utils/cn';

interface SidebarProps {
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  onOpenSync?: () => void;
}

const ESSENTIALS_GROUPS = [
  {
    label: 'Daily Money',
    items: [
      { path: '/', label: 'Home', icon: Home },
      { path: '/accounts', label: 'Accounts', icon: Wallet },
      { path: '/transactions', label: 'Entries', icon: ArrowLeftRight },
      { path: '/people', label: 'People (Udhar)', icon: Users2 },
      { path: '/plans', label: 'Bills & Dues', icon: CalendarClock },
      { path: '/budgets', label: 'Budgets & Goals', icon: PieChart },
    ],
  },
  {
    label: 'Your Book',
    items: [
      { path: '/reports', label: 'Monthly Report', icon: BarChart3 },
      { path: '/settings', label: 'Settings & Backup', icon: Settings },
    ],
  },
];

const PRO_GROUPS = [
  {
    label: 'Overview',
    items: [
      { path: '/', label: 'Home', icon: Home },
      { path: '/accounts', label: 'Accounts', icon: Wallet },
      { path: '/transactions', label: 'Entries', icon: ArrowLeftRight },
      { path: '/people', label: 'People Ledger', icon: Users2 },
    ],
  },
  {
    label: 'Plan & Grow',
    items: [
      { path: '/plans', label: 'Bills & Dues', icon: CalendarClock },
      { path: '/budgets', label: 'Budgets & Goals', icon: PieChart },
      { path: '/assets', label: 'Assets & Loans', icon: Landmark },
      { path: '/reports', label: 'Reports', icon: BarChart3 },
      { path: '/calculators', label: 'Calculators', icon: Calculator },
      { path: '/health-score', label: 'Health Score', icon: Activity },
    ],
  },
  {
    label: 'Vault & Tools',
    items: [
      { path: '/notes', label: 'Notes', icon: StickyNote },
      { path: '/import', label: 'Import Statement', icon: FileSpreadsheet },
      { path: '/documents', label: 'Documents', icon: FolderLock },
      { path: '/family', label: 'Family Vaults', icon: Layers },
    ],
  },
  {
    label: 'System',
    items: [
      { path: '/settings', label: 'Settings', icon: Settings },
      { path: '/security-privacy', label: 'Security & Lock', icon: ShieldCheck },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({ isMobileOpen, onCloseMobile }) => {
  const [isInstallOpen, setIsInstallOpen] = useState(false);
  const { lens, isPro, setLens } = useLens();

  useEffect(() => {
    if (!isMobileOpen || !onCloseMobile) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  const groups = isPro ? PRO_GROUPS : ESSENTIALS_GROUPS;

  return (
    <>
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-black/55 backdrop-blur-xs z-40 md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'fixed md:sticky top-0 left-0 z-40 h-screen h-[100dvh] max-h-screen w-64 flex flex-col shrink-0',
          'bg-card border-r border-line',
          'transition-transform duration-200 ease-out md:translate-x-0',
          isMobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        )}
      >
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-4 h-[60px] border-b border-line shrink-0">
          <div className="flex items-center justify-center w-9 h-9 rounded-btn bg-pine-strong text-[#F3C76F] shadow-btn shrink-0">
            <IndianRupee className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div className="min-w-0">
            <span className="text-[15px] font-extrabold font-display text-ink tracking-tight block truncate" translate="no">
              GrowLedger
            </span>
            <span className="text-xs text-muted block truncate font-medium">
              {isPro ? 'Pro Mode' : 'Essentials'}
            </span>
          </div>
        </div>

        {/* Mobile Mode Switcher (Simple / Essentials / Pro) */}
        <div className="sm:hidden px-3 pt-3 shrink-0">
          <div
            className="grid grid-cols-3 bg-card2 border border-line rounded-xl p-1 gap-1"
            role="tablist"
            aria-label="Interface mode"
          >
            {(['simple', 'essentials', 'pro'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setLens(mode);
                  onCloseMobile?.();
                }}
                className={cn(
                  'min-h-[40px] rounded-lg text-xs font-bold capitalize transition-colors cursor-pointer',
                  lens === mode ? 'bg-pine text-white shadow-btn' : 'text-muted hover:text-ink'
                )}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-3.5 space-y-4" aria-label="Main navigation">
          {groups.map((group) => (
            <div key={group.label} className="space-y-1">
              <div className="px-3 py-1 text-xs font-bold text-muted uppercase tracking-wider select-none">
                {group.label}
              </div>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.path}>
                      <NavLink
                        to={item.path}
                        end={item.path === '/'}
                        onClick={onCloseMobile}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-3 px-3 py-2.5 rounded-btn text-[13.5px] transition-all duration-1 group',
                            isActive
                              ? 'bg-pine-soft text-pine-text font-bold'
                              : 'text-muted font-medium hover:text-ink hover:bg-card2'
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <Icon
                              className={cn(
                                'w-[18px] h-[18px] shrink-0 transition-colors',
                                isActive ? 'text-pine-text' : 'text-muted group-hover:text-ink'
                              )}
                              strokeWidth={isActive ? 2.3 : 1.9}
                              aria-hidden="true"
                            />
                            <span className="truncate">{item.label}</span>
                          </>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          {!isPro && (
            <div className="px-1 pt-2">
              <button
                type="button"
                onClick={() => setLens('pro')}
                className="w-full text-left p-3 rounded-inner bg-card2 border border-line hover:border-pine transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-pine-text">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Unlock Pro Tools</span>
                </div>
                <p className="text-sm text-muted leading-snug">
                  Assets, loans, calculators, notes, documents & statement import.
                </p>
              </button>
            </div>
          )}
        </nav>

        {/* Install Offline App CTA */}
        <div className="px-3 pb-2 shrink-0">
          <button
            onClick={() => setIsInstallOpen(true)}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-btn bg-pine-soft hover:opacity-90 border border-line text-xs font-bold text-pine-text transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Install Offline App</span>
          </button>
        </div>

        {/* Bottom Status Badge & Author Attribution */}
        <div className="p-3 border-t border-line shrink-0 space-y-1.5">
          <div className="flex items-center gap-2 px-3 py-2 rounded-btn bg-card2 border border-line text-xs text-ink/80">
            <Shield className="w-3.5 h-3.5 text-pine-text shrink-0" />
            <span className="truncate font-semibold text-xs">Encrypted on this device</span>
          </div>
          <div className="px-1 text-center">
            <span className="text-xs font-medium text-muted tracking-tight block">
              Crafted by <span className="text-pine-text font-bold">Krish Patel</span>
            </span>
          </div>
        </div>
      </aside>

      {isInstallOpen && <PWAInstallModal isOpen={isInstallOpen} onClose={() => setIsInstallOpen(false)} />}
    </>
  );
};
