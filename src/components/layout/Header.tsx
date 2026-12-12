import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { usePrivacy } from '../../context/PrivacyContext';
import { useTheme, type CuratedPalette } from '../../context/ThemeContext';
import { useLens } from '../../context/LensContext';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { Input } from '../common/Input';
import { OnboardingModal } from '../security/OnboardingModal';
import { PWAInstallModal } from '../common/PWAInstallModal';
import type { VaultMeta } from '../../types';
import {
  Eye,
  EyeOff,
  Lock,
  Shield,
  ChevronDown,
  Plus,
  Menu,
  Check,
  IndianRupee,
  HelpCircle,
  KeyRound,
  Search,
  Sun,
  Moon,
} from 'lucide-react';

interface HeaderProps {
  onOpenQuickAdd: () => void;
  onToggleMobileMenu: () => void;
  onOpenWelcome?: () => void;
  onOpenSync?: () => void;
  onOpenSearch?: () => void;
}

const CURATED_PALETTES: Array<{ id: CuratedPalette; name: string; color: string }> = [
  { id: 'pine', name: 'Pine', color: '#12855A' },
  { id: 'neel', name: 'Neel Indigo', color: '#4F46E5' },
  { id: 'gulal', name: 'Gulal Plum', color: '#A21D6B' },
];

export const Header: React.FC<HeaderProps> = ({ onOpenQuickAdd, onToggleMobileMenu, onOpenWelcome, onOpenSearch }) => {
  const { activeVault, allVaults, lockVault, unlockVaultWithPassword } = useAuth();
  const { isPrivacyMode, togglePrivacy } = usePrivacy();
  const { palette, setPalette, effectiveTheme, setMode } = useTheme();
  const { lens, setLens } = useLens();

  const [vaultDropdownOpen, setVaultDropdownOpen] = useState(false);
  const [isNewVaultModalOpen, setIsNewVaultModalOpen] = useState(false);

  // Switching vault unlock state
  const [vaultToUnlock, setVaultToUnlock] = useState<VaultMeta | null>(null);
  const [switchPassword, setSwitchPassword] = useState('');
  const [switchError, setSwitchError] = useState('');
  const [isSwitching, setIsSwitching] = useState(false);

  const handleSwitchVaultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultToUnlock || !switchPassword) return;

    setIsSwitching(true);
    setSwitchError('');

    try {
      const ok = await unlockVaultWithPassword(vaultToUnlock.id, switchPassword);
      if (ok) {
        setVaultToUnlock(null);
        setSwitchPassword('');
        setSwitchError('');
      } else {
        setSwitchError('Incorrect master password for this vault enclave. Please try again.');
      }
    } catch (err: any) {
      setSwitchError(err?.message || 'Failed to unlock vault enclave.');
    } finally {
      setIsSwitching(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-moss/80 backdrop-blur-md border-b border-line px-4 sm:px-6 pt-[env(safe-area-inset-top,0px)] h-[calc(60px+env(safe-area-inset-top,0px))] flex items-center transition-colors">
      <div className="flex items-center justify-between gap-3 w-full max-w-[1600px] mx-auto w-full">
        {/* Left: Mobile Menu Trigger + Vault Selector */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={onToggleMobileMenu}
            className="md:hidden p-1.5 rounded-xl text-muted hover:bg-moss transition-colors cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Unified Vault & Enclave Selector (Single element, no duplicate side-by-side) */}
          <div className="relative">
            <button
              onClick={() => setVaultDropdownOpen(!vaultDropdownOpen)}
              className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-card hover:border-pine-400 border border-line text-xs font-bold text-ink transition-all cursor-pointer shadow-xs"
              aria-haspopup="true"
              aria-expanded={vaultDropdownOpen}
              aria-label="Select active vault enclave"
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-pine-700 text-white shrink-0 shadow-sm shadow-pine-900/30">
                <IndianRupee className="w-3.5 h-3.5 stroke-[2.5]" />
              </div>
              <span className="truncate max-w-[105px] xs:max-w-[135px] sm:max-w-[200px] font-display font-extrabold text-[13px] tracking-tight text-ink">
                {activeVault?.name || 'GrowLedger'}
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-pine-500 shrink-0" />
              <ChevronDown className="w-3 h-3 text-muted shrink-0" />
            </button>

            {vaultDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setVaultDropdownOpen(false)}
                  aria-hidden="true"
                />
                <div className="absolute left-0 mt-1.5 w-64 rounded-2xl bg-card border border-line shadow-card py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-3 py-1 text-xs font-bold text-muted uppercase tracking-wider">
                    Enclaves & Vaults
                  </div>
                  <div className="max-h-52 overflow-y-auto custom-scrollbar px-1 space-y-0.5">
                    {allVaults.map((vault) => {
                      const isActive = activeVault?.id === vault.id;
                      return (
                        <button
                          key={vault.id}
                          onClick={() => {
                            setVaultDropdownOpen(false);
                            if (!isActive) {
                              setVaultToUnlock(vault);
                              setSwitchPassword('');
                              setSwitchError('');
                            }
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-pine-50 dark:bg-pine-950/50 font-bold text-pine-700 dark:text-pine-300'
                              : 'text-ink/80 hover:bg-moss'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <Shield className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-pine-600 dark:text-pine-400' : 'text-muted'}`} />
                            <span className="truncate">{vault.name}</span>
                            {vault.isPrimary && (
                              <span className="text-xs bg-card text-muted px-1.5 py-0.2 rounded font-normal border border-line">
                                Primary
                              </span>
                            )}
                          </div>
                          {isActive && <Check className="w-3.5 h-3.5 text-pine-600 dark:text-pine-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-1.5 pt-1.5 border-t border-line px-1">
                    <button
                      onClick={() => {
                        setVaultDropdownOpen(false);
                        setIsNewVaultModalOpen(true);
                      }}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-moss hover:bg-pine-50 dark:hover:bg-pine-950/40 text-ink text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create New Enclave Vault</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Search Ctrl+K Pill */}
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              className="hidden lg:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-card border border-line text-xs text-muted hover:text-ink hover:border-pine transition-colors cursor-pointer"
              aria-label="Search anything (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search…</span>
              <kbd className="font-mono text-xs bg-card2 border border-line rounded px-1.5 py-0.5">⌘K</kbd>
            </button>
          )}

          {/* Simple vs Essentials vs Pro Lens Switch */}
          <div
            className="hidden sm:flex items-center bg-card2 border border-line rounded-full p-0.5"
            role="tablist"
            aria-label="Interface mode"
          >
            <button
              type="button"
              onClick={() => setLens('simple')}
              className={`px-2.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                lens === 'simple' ? 'bg-pine text-white shadow-btn' : 'text-muted hover:text-ink'
              }`}
            >
              Simple
            </button>
            <button
              type="button"
              onClick={() => setLens('essentials')}
              className={`px-2.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                lens === 'essentials' ? 'bg-pine text-white shadow-btn' : 'text-muted hover:text-ink'
              }`}
            >
              Essentials
            </button>
            <button
              type="button"
              onClick={() => setLens('pro')}
              className={`px-2.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                lens === 'pro' ? 'bg-pine text-white shadow-btn' : 'text-muted hover:text-ink'
              }`}
            >
              Pro
            </button>
          </div>

          {/* Quick Add Button */}
          <Button
            onClick={onOpenQuickAdd}
            variant="primary"
            size="sm"
            className="hidden sm:inline-flex"
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            <span>Add Entry</span>
          </Button>

          {/* Instant Privacy Mode Toggle */}
          <button
            onClick={togglePrivacy}
            title={isPrivacyMode ? 'Show numbers' : 'Hide numbers (Privacy mode)'}
            className={`p-2 rounded-btn border transition-all cursor-pointer ${
              isPrivacyMode
                ? 'bg-mari-soft border-mari text-mari-text'
                : 'bg-card border-line text-muted hover:text-ink hover:border-pine'
            }`}
            aria-label="Toggle Privacy Mask"
          >
            {isPrivacyMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>

          {/* Calm Money v3: 3-Dot Palette Picker (Pine / Neel / Gulal) */}
          <div className="hidden md:flex items-center gap-1.5 px-1.5" aria-label="Colour theme">
            {CURATED_PALETTES.map((p) => {
              const active = palette === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPalette(p.id)}
                  title={`${p.name} theme`}
                  aria-label={`${p.name} theme`}
                  aria-pressed={active}
                  className={`w-5 h-5 rounded-full border-2 border-card transition-transform cursor-pointer ${
                    active ? 'ring-2 ring-ink scale-110' : 'ring-1 ring-line hover:scale-105'
                  }`}
                  style={{ backgroundColor: p.color }}
                />
              );
            })}
          </div>

          {/* Light / Dark Toggle */}
          <button
            type="button"
            onClick={() => setMode(effectiveTheme === 'dark' ? 'light' : 'dark')}
            title={effectiveTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label="Toggle dark mode"
            className="p-2 rounded-btn bg-card border border-line text-muted hover:text-ink hover:border-pine transition-colors cursor-pointer"
          >
            {effectiveTheme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          {/* Welcome Guide / Info Tour */}
          {onOpenWelcome && (
            <button
              onClick={onOpenWelcome}
              title="Guide & Tour"
              className="hidden sm:inline-flex p-2 rounded-btn bg-card border border-line text-muted hover:text-pine-text hover:border-pine transition-colors cursor-pointer"
              aria-label="Guide & Tour"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Lock Session Button */}
          <button
            onClick={lockVault}
            title="Lock Vault immediately"
            className="p-2 rounded-xl bg-card border border-line text-muted hover:text-flare-600 hover:border-flare-300 transition-colors cursor-pointer"
            aria-label="Lock Vault"
          >
            <Lock className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* New Vault Modal */}
      {isNewVaultModalOpen && (
        <OnboardingModal
          isOpen={isNewVaultModalOpen}
          onClose={() => setIsNewVaultModalOpen(false)}
          isInitialSetup={false}
        />
      )}

      {/* Switch Vault Unlock Modal */}
      {vaultToUnlock && (
        <Modal
          isOpen={Boolean(vaultToUnlock)}
          onClose={() => {
            if (!isSwitching) {
              setVaultToUnlock(null);
              setSwitchPassword('');
              setSwitchError('');
            }
          }}
          title={
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-pine-50 dark:bg-pine-950/40 text-pine-600 border border-pine-200/60 dark:border-pine-800/40">
                <Shield className="w-5 h-5" />
              </div>
              <span className="text-base sm:text-lg font-bold">
                Unlock {vaultToUnlock.name}
              </span>
            </div>
          }
          description={`Enter the Master Password for "${vaultToUnlock.name}" to switch active enclave.`}
          maxWidth="sm"
        >
          <form onSubmit={handleSwitchVaultSubmit} className="space-y-4">
            {switchError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs rounded-xl font-medium">
                {switchError}
              </div>
            )}

            <Input
              type="password"
              label="Master Password"
              placeholder="Enter master password for this vault"
              value={switchPassword}
              onChange={(e) => setSwitchPassword(e.target.value)}
              required
              autoFocus
              leftIcon={<KeyRound className="w-4 h-4" />}
            />

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setVaultToUnlock(null);
                  setSwitchPassword('');
                  setSwitchError('');
                }}
                disabled={isSwitching}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={isSwitching}
              >
                Unlock & Switch
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </header>
  );
};
