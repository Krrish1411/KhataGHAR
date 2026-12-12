import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useVault } from '../context/VaultContext';
import { useTheme } from '../context/ThemeContext';
import { useLens, type InterfaceLens } from '../context/LensContext';
import { useConfirm } from '../context/DialogContext';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Select } from '../components/common/Select';
import { Card } from '../components/common/Card';
import { Modal } from '../components/common/Modal';
import { PasswordStrengthMeter } from '../components/security/PasswordStrengthMeter';
import { OnboardingModal } from '../components/security/OnboardingModal';
import { SyncMergedVaultModal } from '../components/vault/SyncMergedVaultModal';
import { changeVaultPassword, deleteVaultCompletely } from '../services/storage';
import { isAcceptablePassword, deriveKey, encryptData, generateVerifier, DEFAULT_PBKDF2_ITERATIONS } from '../services/crypto';
import { db } from '../db';
import { NotificationSettingsCard } from '../components/settings/NotificationSettingsCard';
import { HouseholdReminderCard } from '../components/settings/HouseholdReminderCard';
import type { CurrencyCode, NumberFormatType, Account, Transaction, Category } from '../types';
import {
  Settings,
  KeyRound,
  Download,
  Upload,
  Sun,
  Moon,
  Trash2,
  RefreshCw,
  AlertTriangle,
  Database,
  Sparkles,
  Plus,
  Shield,
  ShieldCheck,
  ShieldAlert,
  EyeOff,
  Eye,
  Lock,
  Tags,
  X,
  Check,
  Edit2,
  Keyboard,
  RotateCcw,
  Copy,
  Layers,
  AlertCircle,
  CheckCircle2,
  ArrowLeftRight,
  Palette,
} from 'lucide-react';
import { IconRenderer, suggestCategoryIcon } from '../components/common/IconRenderer';
import { CategoryModal } from '../components/categories/CategoryModal';
import { APP_SHORTCUTS, formatKeyDisplay } from '../services/shortcuts';
import { UniversalBackupCard } from '../components/settings/UniversalBackupCard';
import { StorageDiagnosticsCard } from '../components/settings/StorageDiagnosticsCard';
import { SupportSettingsCard } from '../components/settings/SupportSettingsCard';
import { UpdateSettingsCard } from '../components/settings/UpdateSettingsCard';
import { SupportCoffeeModal } from '../components/common/SupportCoffeeModal';
import { ReconciliationDiffModal } from '../components/accounts/ReconciliationDiffModal';

export const SettingsView: React.FC = () => {
  const { activeVault, sessionKey, lockVault, refreshVaultList, setActiveVaultMeta, setSessionCredentials } =
    useAuth();
  const {
    accounts,
    transactions,
    categories,
    peopleLedger,
    budgets,
    goals,
    assets,
    liabilities,
    documents,
    notes,
    folders,
    updateVaultSettings,
    addCategory,
    updateCategory,
    deleteCategory,
    resetCategoriesToDefault,
    loadDemoData,
    reconcileAccounts,
  } = useVault();
  const { palette, setPalette, mode, setMode } = useTheme();
  const { lens, setLens } = useLens();
  const confirm = useConfirm();

  const [vaultNameInput, setVaultNameInput] = useState(activeVault?.name || '');
  const [vaultNameSuccess, setVaultNameSuccess] = useState('');
  const [activeTab, setActiveTab] = useState<'general' | 'security' | 'storage' | 'backups' | 'sync'>('general');

  useEffect(() => {
    if (activeVault?.name) {
      setVaultNameInput(activeVault.name);
    }
  }, [activeVault?.name]);

  const handleRenameVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVault || !vaultNameInput.trim()) return;
    await updateVaultSettings({ name: vaultNameInput.trim() });
    setVaultNameSuccess('Vault renamed successfully!');
    setTimeout(() => setVaultNameSuccess(''), 3000);
  };

  const [isNewVaultOpen, setIsNewVaultOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isSupportPreviewOpen, setIsSupportPreviewOpen] = useState(false);
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const [demoSuccess, setDemoSuccess] = useState('');
  const [isReconciling, setIsReconciling] = useState(false);
  const [reconcileSuccess, setReconcileSuccess] = useState('');
  const [isReconcileModalOpen, setIsReconcileModalOpen] = useState(false);

  // Category Management state
  const [catNewName, setCatNewName] = useState('');
  const [catNewType, setCatNewType] = useState<'expense' | 'income'>('expense');
  const [catNewEssential, setCatNewEssential] = useState<boolean>(false);
  const [catEditId, setCatEditId] = useState<string | null>(null);
  const [catEditName, setCatEditName] = useState('');
  const [catEditIsEssential, setCatEditIsEssential] = useState<boolean>(false);
  const [catFilter, setCatFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryModalEditTarget, setCategoryModalEditTarget] = useState<Category | null>(null);

  // Keyboard Shortcuts Customization state
  const [recordingActionId, setRecordingActionId] = useState<string | null>(null);

  useEffect(() => {
    if (!recordingActionId) return;

    const handleRecordKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape') {
        setRecordingActionId(null);
        return;
      }

      // Ignore modifier-only key presses
      if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) {
        return;
      }

      const rawKey = e.key.toLowerCase();
      const currentCustom = activeVault?.customShortcuts || {};
      const updated = { ...currentCustom, [recordingActionId]: rawKey };

      updateVaultSettings({ customShortcuts: updated });
      setRecordingActionId(null);
    };

    window.addEventListener('keydown', handleRecordKey, { capture: true });
    return () => window.removeEventListener('keydown', handleRecordKey, { capture: true });
  }, [recordingActionId, activeVault?.customShortcuts, updateVaultSettings]);

  const handleResetShortcut = (actionId: string) => {
    const currentCustom = { ...(activeVault?.customShortcuts || {}) };
    delete currentCustom[actionId];
    updateVaultSettings({ customShortcuts: currentCustom });
  };

  const handleResetAllShortcuts = async () => {
    const ok = await confirm({
      title: 'Reset Keyboard Shortcuts',
      description: 'Reset all keyboard shortcuts to their factory defaults?',
      confirmText: 'Reset Defaults',
      variant: 'warning',
    });
    if (ok) {
      updateVaultSettings({ customShortcuts: {} });
    }
  };

  const handleLoadDemo = async () => {
    const ok = await confirm({
      title: 'Load Institutional Demo Data?',
      description:
        'This will populate sample accounts, 4 months of categorized transactions, custodial funds, budgets, and savings goals into your active vault. Your existing custom records will be preserved.',
      confirmText: 'Load Demo Dataset',
      variant: 'warning',
    });
    if (!ok) return;

    setIsLoadingDemo(true);
    setDemoSuccess('');
    try {
      await loadDemoData();
      setDemoSuccess('Realistic Indian demo dataset loaded! (4 accounts, 4 months of transactions, custodial funds, budgets & goals)');
    } catch (err) {
      console.error('Failed to load demo data:', err);
    } finally {
      setIsLoadingDemo(false);
    }
  };

  const handleReconcile = () => {
    setIsReconcileModalOpen(true);
  };

  // Change Password State
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordChangeError, setPasswordChangeError] = useState('');
  const [passwordChangeSuccess, setPasswordChangeSuccess] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);


  const handleUpdateBaseCurrency = async (val: CurrencyCode) => {
    await updateVaultSettings({ currency: val });
  };

  const handleUpdateNumberFormat = async (val: NumberFormatType) => {
    await updateVaultSettings({ numberFormat: val });
  };

  const handleUpdateFyStart = async (val: number) => {
    await updateVaultSettings({ fyStartMonth: val });
  };

  // Change Master Password Handler
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVault || !sessionKey) return;

    const acceptability = isAcceptablePassword(newPassword);
    if (!acceptability.valid) {
      setPasswordChangeError(acceptability.reason || 'High-end password required (min 10 characters, uppercase, lowercase, numbers, symbols).');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordChangeError('Passwords do not match.');
      return;
    }

    setIsChangingPassword(true);
    setPasswordChangeError('');
    setPasswordChangeSuccess('');

    try {
      const { updatedVault, newKey } = await changeVaultPassword(activeVault, sessionKey, newPassword);
      setSessionCredentials(updatedVault, newKey);
      await refreshVaultList();
      setPasswordChangeSuccess('Password changed successfully! Re-encryption complete. Locking vault to enforce re-authentication…');
      setNewPassword('');
      setConfirmNewPassword('');
      setTimeout(() => {
        lockVault();
      }, 2000);
    } catch (err: any) {
      setPasswordChangeError(err.message || 'Failed to update vault password');
    } finally {
      setIsChangingPassword(false);
    }
  };

  // Duress PIN & Decoy Vault State
  const [decoyEnabled, setDecoyEnabled] = useState(activeVault?.decoyConfig?.enabled || false);
  const [decoyMode, setDecoyMode] = useState<'full_dummy' | 'mirror_scaled'>(activeVault?.decoyConfig?.mode || 'mirror_scaled');
  const [decoyScaleFactor, setDecoyScaleFactor] = useState<number>(activeVault?.decoyConfig?.scaleFactor || 25);
  const [decoyPin, setDecoyPin] = useState('');
  const [confirmDecoyPin, setConfirmDecoyPin] = useState('');
  const [decoyMsg, setDecoyMsg] = useState('');
  const [decoyErr, setDecoyErr] = useState('');

  // Auto-lock tab switch
  const [autoLockTab, setAutoLockTab] = useState(localStorage.getItem('khata_auto_lock_tab_switch') === 'true');

  const handleToggleAutoLockTab = (val: boolean) => {
    setAutoLockTab(val);
    localStorage.setItem('khata_auto_lock_tab_switch', String(val));
  };

  const handleSaveDecoy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVault) return;
    setDecoyErr('');
    setDecoyMsg('');

    if (decoyEnabled) {
      const existingBlob = await db.appConfig.get(`decoy_blob_${activeVault.id}`);
      if (!decoyPin && !existingBlob && !activeVault.decoyConfig?.pinHash) {
        setDecoyErr('Please choose a 4-8 digit Decoy PIN.');
        return;
      }

      if (decoyPin) {
        if (decoyPin.length < 4) {
          setDecoyErr('Decoy PIN must be at least 4 digits/characters.');
          return;
        }
        if (decoyPin !== confirmDecoyPin) {
          setDecoyErr('Decoy PINs do not match.');
          return;
        }

        try {
          const decoyKey = await deriveKey(decoyPin, activeVault.salt, DEFAULT_PBKDF2_ITERATIONS);
          const decoyVerifier = await generateVerifier(decoyKey);
          const cur = activeVault.currency || 'INR';
          const todayStr = new Date().toISOString().split('T')[0];

          const dummyAccs: Account[] = [
            {
              id: 'decoy-acc-1',
              vaultId: activeVault.id,
              name: 'Daily Wallet / Pocket Cash',
              type: 'wallet',
              currency: cur,
              balance: 1850,
              isVisibleOnDashboard: true,
              tag: 'personal',
              updatedAt: todayStr,
            },
            {
              id: 'decoy-acc-2',
              vaultId: activeVault.id,
              name: 'Primary Savings Bank',
              type: 'bank',
              currency: cur,
              balance: 4200,
              isVisibleOnDashboard: true,
              tag: 'personal',
              updatedAt: todayStr,
            },
          ];

          const dummyTxs: Transaction[] = [
            {
              id: 'decoy-tx-1',
              vaultId: activeVault.id,
              date: todayStr,
              amount: 45,
              type: 'expense',
              currency: cur,
              accountId: dummyAccs[0].id,
              categoryId: 'decoy-cat-1',
              note: 'Chai & snacks',
              updatedAt: todayStr,
            },
            {
              id: 'decoy-tx-2',
              vaultId: activeVault.id,
              date: todayStr,
              amount: 180,
              type: 'expense',
              currency: cur,
              accountId: dummyAccs[0].id,
              categoryId: 'decoy-cat-1',
              note: 'Groceries & milk',
              updatedAt: todayStr,
            },
          ];

          const useFullDummy = decoyMode === 'full_dummy' || accounts.length === 0;
          const decoyAccs: Account[] = useFullDummy
            ? dummyAccs
            : accounts.map((a) => ({
                ...a,
                balance: Math.min(4800, Math.max(240, Math.round(a.balance / decoyScaleFactor))),
              }));

          const decoyTxs: Transaction[] = useFullDummy
            ? dummyTxs
            : (transactions.length > 0 ? transactions.slice(0, 40) : dummyTxs).map((t) => ({
                ...t,
                amount: Math.max(20, Math.round(t.amount / decoyScaleFactor)),
              }));

          const snapshot = await encryptData(
            {
              accounts: decoyAccs,
              transactions: decoyTxs,
              categories: useFullDummy ? [] : categories,
            },
            decoyKey
          );

          await db.appConfig.put({
            key: `decoy_blob_${activeVault.id}`,
            value: JSON.stringify({ verifier: decoyVerifier, snapshot }),
          });
        } catch (encErr) {
          console.warn('Failed to pre-encrypt decoy snapshot:', encErr);
          setDecoyErr('Failed to save encrypted decoy vault.');
          return;
        }
      }

      // Strip plaintext pinHash & enabled flag from VaultMeta
      await updateVaultSettings({
        decoyConfig: undefined,
      });
      setDecoyMsg('Decoy Vault saved securely! No plaintext PIN hash is stored in vault metadata.');
      setDecoyPin('');
      setConfirmDecoyPin('');
    } else {
      await db.appConfig.delete(`decoy_blob_${activeVault.id}`);
      await updateVaultSettings({
        decoyConfig: undefined,
      });
      setDecoyMsg('Decoy Vault disabled.');
    }
  };


  // Delete Vault Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');
  const [isDeletingVault, setIsDeletingVault] = useState(false);
  const [deleteVaultError, setDeleteVaultError] = useState('');

  const handleOpenDeleteModal = () => {
    setDeleteConfirmName('');
    setDeleteVaultError('');
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDeleteVault = async () => {
    if (!activeVault || deleteConfirmName.trim() !== activeVault.name.trim()) return;
    try {
      setIsDeletingVault(true);
      setDeleteVaultError('');
      await deleteVaultCompletely(activeVault.id);
      setIsDeleteModalOpen(false);
      setDeleteConfirmName('');
      window.location.reload();
    } catch (err: any) {
      console.error('Failed to delete vault completely:', err);
      setDeleteVaultError(err?.message || 'Failed to delete vault completely.');
      setIsDeletingVault(false);
    }
  };

  return (
    <div className="space-y-8 w-full max-w-[1600px] mx-auto px-1 sm:px-2 pb-20 anim-fade">
      {/* Header */}
      <div className="flex items-center gap-3">
        <span className="w-9 h-9 rounded-btn bg-pine-soft border border-line grid place-items-center text-pine-text">
          <Settings className="w-4 h-4" />
        </span>
        <div>
          <h1 className="font-display font-extrabold text-[22px] sm:text-[24px] tracking-tight text-ink">
            Vault Settings &amp; Backups
          </h1>
          <p className="text-sm text-muted mt-0.5">
            Currency formatting, auto-lock, decoy vault protection, and encrypted backups
          </p>
        </div>
      </div>

      {/* 4-Tab Navigation Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 border-b border-line">
        {[
          { id: 'general', label: 'General & Preferences', icon: Settings },
          { id: 'security', label: 'Security & Decoy', icon: ShieldCheck },
          { id: 'storage', label: 'Local Storage', icon: Database },
          { id: 'backups', label: 'Backups & Restore', icon: Download },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2.5 rounded-btn text-xs font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                isActive
                  ? 'bg-pine text-white shadow-btn'
                  : 'text-muted hover:text-ink hover:bg-card2'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-pine-text'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: General & Preferences */}
      {activeTab === 'general' && (
        <div className="space-y-8">
          {/* General & Formatting Preferences */}
          <div className="space-y-3">
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-muted px-1">
              General & Formatting Preferences
            </h3>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Vault Name / Renaming */}
          <div className="rounded-card border border-line bg-card p-5 sm:p-6 space-y-3 shadow-card lift lg:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="block text-sm font-bold text-ink">
                  Vault Name & Identification
                </span>
                <span className="block text-sm text-muted mt-0.5">
                  Customize the display name for this encrypted financial enclave.
                </span>
              </div>
              {vaultNameSuccess && (
                <span className="text-xs text-pine-600 font-semibold bg-pine-50 dark:bg-pine-950/50 px-2.5 py-1 rounded-lg border border-pine-200">
                  {vaultNameSuccess}
                </span>
              )}
            </div>
            <form onSubmit={handleRenameVault} className="flex gap-2 pt-1 max-w-md">
              <Input
                value={vaultNameInput}
                onChange={(e) => setVaultNameInput(e.target.value)}
                placeholder="Vault name (e.g. Personal Finances, Vault Hub)"
                className="flex-1"
                required
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-pine-700 hover:bg-pine-600 active:scale-[0.97] text-white text-xs font-bold shadow-xs cursor-pointer transition-all shrink-0"
              >
                Rename Vault
              </button>
            </form>
          </div>

          {/* Merged Vault Re-Sync (if this active vault is a merged enclave) */}
          {activeVault?.isMerged && (
            <div className="rounded-card border border-mari/40 bg-mari-soft/40 p-5 sm:p-6 space-y-3 shadow-card lift lg:col-span-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-mari-500/10 text-mari-600 border border-mari-500/20 grid place-items-center">
                      <Layers className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-sm font-bold text-ink">
                      Merged Enclave Synchronization
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-mari-100 dark:bg-mari-900/50 text-mari-700 dark:text-mari-300 text-xs font-bold">
                      Multi-Source
                    </span>
                  </div>
                  <p className="text-sm text-muted max-w-2xl leading-relaxed">
                    This vault is a consolidated enclave that aggregates financial records from multiple independent vaults. Whenever new transactions, account balance changes, or asset additions occur in source vaults, you can pull the latest encrypted records into this vault.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsSyncModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-mari-700 hover:bg-mari-600 active:scale-[0.97] text-white text-xs font-bold shadow-sm flex items-center gap-1.5 cursor-pointer transition-all shrink-0 self-start sm:self-auto"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Sync Latest Data from Source Vaults</span>
                </button>
              </div>
            </div>
          )}

          {/* Notifications & Sound Reminders */}
          <div className="lg:col-span-2 space-y-4">
            <NotificationSettingsCard />
            <HouseholdReminderCard />
          </div>

          {/* Default Startup / Interface Mode */}
          <div className="rounded-card border border-line bg-card p-5 sm:p-6 space-y-4 shadow-card lift lg:col-span-2">
            <div>
              <span className="block text-sm font-display font-bold text-ink">
                Default Interface Mode
              </span>
              <span className="block text-sm text-muted mt-0.5">
                Choose which mode opens by default when you unlock GrowLedger (Essentials is default; your choice is saved).
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  {
                    id: 'essentials' as InterfaceLens,
                    title: 'Essentials (Default)',
                    desc: 'Daily balances, accounts, spending, people & bills',
                  },
                  {
                    id: 'pro' as InterfaceLens,
                    title: 'Pro Mode',
                    desc: 'Full tools — assets, loans, calculators, documents & reports',
                  },
                  {
                    id: 'simple' as InterfaceLens,
                    title: 'Simple Mode',
                    desc: '3 big buttons for Household Cash in English, हिन्दी, or ગુજરાતી',
                  },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLens(opt.id)}
                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer min-h-[48px] ${
                    lens === opt.id
                      ? 'border-pine bg-pine-soft text-pine-text ring-2 ring-pine/30'
                      : 'border-line bg-card2 text-ink hover:border-pine/50'
                  }`}
                >
                  <div className="text-sm font-bold">{opt.title}</div>
                  <div className="text-xs text-muted mt-1 leading-snug">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Theme Mode & Palettes */}
          <div className="rounded-card border border-line bg-card p-5 sm:p-6 space-y-4 shadow-card lift lg:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="block text-sm font-display font-bold text-ink">
                  Appearance &amp; Calm Money Theme
                </span>
                <span className="block text-sm text-muted mt-0.5">
                  Choose Light/Dark mode and your signature accent palette
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-muted mb-2">
                  Color Mode
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'light', label: 'Light', icon: Sun },
                    { id: 'dark', label: 'Dark', icon: Moon },
                    { id: 'system', label: 'System', icon: RefreshCw },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setMode(t.id as any)}
                      className={`flex flex-col items-center justify-center p-2.5 rounded-btn border text-xs font-bold transition-all cursor-pointer ${
                        mode === t.id
                          ? 'border-pine bg-pine-soft text-pine-text ring-2 ring-pine/30'
                          : 'border-line bg-card2 text-muted hover:text-ink'
                      }`}
                    >
                      <t.icon className="w-4 h-4 mb-1" />
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-muted mb-2">
                  Curated Palette
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'pine', label: 'Pine', preview: '#12855A', badge: 'Warm Paper' },
                    { id: 'neel', label: 'Neel', preview: '#4F46E5', badge: 'Indigo' },
                    { id: 'gulal', label: 'Gulal', preview: '#A21D6B', badge: 'Plum' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPalette(p.id as any)}
                      className={`p-2.5 rounded-btn border text-left flex items-center gap-2 transition-all cursor-pointer ${
                        palette === p.id
                          ? 'border-pine bg-pine-soft text-pine-text ring-2 ring-pine/30 font-bold'
                          : 'border-line bg-card2 text-ink hover:border-pine/50'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full shrink-0 border border-white/30"
                        style={{ backgroundColor: p.preview }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate leading-tight">{p.label}</div>
                        <div className="text-xs text-muted truncate leading-tight">{p.badge}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Number System */}
          <div className="rounded-card border border-line bg-card p-5 sm:p-6 space-y-2 shadow-card lift">
            <Select
              label="Numbering Format"
              value={activeVault?.numberFormat || 'indian'}
              onChange={(e: any) =>
                handleUpdateNumberFormat(e.target.value as NumberFormatType)
              }
              options={[
                { value: 'indian', label: 'Indian System (1,00,000 / Lakhs / Crores)' },
                { value: 'international', label: 'International System (100,000 / Millions)' },
              ]}
              helperText="Determines comma grouping across all screens"
            />
          </div>

          {/* Base Currency */}
          <div className="rounded-2xl border border-line bg-card p-4 sm:p-5 space-y-2 shadow-sm lift">
            <Select
              label="Base Currency"
              value={activeVault?.currency || 'INR'}
              onChange={(e: any) =>
                handleUpdateBaseCurrency(e.target.value as CurrencyCode)
              }
              options={[
                { value: 'INR', label: 'INR (₹) — Indian Rupee' },
                { value: 'USD', label: 'USD ($) — US Dollar' },
                { value: 'EUR', label: 'EUR (€) — Euro' },
                { value: 'GBP', label: 'GBP (£) — British Pound' },
                { value: 'AED', label: 'AED (د.إ) — UAE Dirham' },
                { value: 'SGD', label: 'SGD (S$) — Singapore Dollar' },
                { value: 'CAD', label: 'CAD (CA$) — Canadian Dollar' },
                { value: 'AUD', label: 'AUD (A$) — Australian Dollar' },
              ]}
            />
          </div>

          {/* Financial Year Start */}
          <div className="rounded-2xl border border-line bg-card p-4 sm:p-5 space-y-2 shadow-sm lift">
            <Select
              label="Financial Year Start"
              value={String(activeVault?.fyStartMonth || 4)}
              onChange={(e: any) => handleUpdateFyStart(Number(e.target.value))}
              options={[
                { value: '1', label: 'January (Calendar Year)' },
                { value: '4', label: 'April (Indian Fiscal Year)' },
                { value: '7', label: 'July (Australian Fiscal Year)' },
                { value: '10', label: 'October (US Federal Year)' },
              ]}
              helperText="Defines the 'This FY' date range boundary"
            />
          </div>

          {/* Tab Switch Auto-Lock */}
          <div className="rounded-card border border-line bg-card p-5 sm:p-6 space-y-2.5 shadow-card lift">
            <div className="flex items-center justify-between">
              <div>
                <span className="block text-sm font-bold text-ink">
                  Lock on Tab Switch or Minimizing Browser
                </span>
                <span className="block text-sm text-muted mt-0.5">
                  Instantly wipes session key from browser memory whenever you switch tabs or minimize the window.
                </span>
              </div>
              <input
                type="checkbox"
                checked={autoLockTab}
                onChange={(e) => handleToggleAutoLockTab(e.target.checked)}
                className="w-4 h-4 rounded text-pine-600 accent-pine-600"
              />
            </div>
          </div>
        </div>

        {/* Manual Multi-Currency Exchange Rates */}
        <div className="rounded-card border border-line bg-card p-5 sm:p-6 space-y-3 shadow-card lift">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="block text-sm font-bold text-ink">
                Multi-Currency Exchange Rates (to {activeVault?.currency || 'INR'})
              </span>
              <span className="block text-sm text-muted mt-0.5">
                Rates are manual. Used to convert USD, EUR, GBP, AED &amp; SGD accounts or assets into your Net Worth.
              </span>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 pt-1">
            {(['USD', 'EUR', 'GBP', 'AED', 'SGD'] as const).map((code) => {
              const currentVal = activeVault?.exchangeRates?.[code] ?? ({ USD: 85, EUR: 92, GBP: 107, AED: 23.1, SGD: 63 }[code]);
              return (
                <div key={code} className="space-y-1">
                  <label className="block text-xs font-bold text-muted uppercase">1 {code} = ₹</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.01"
                    defaultValue={currentVal}
                    onBlur={(e) => {
                      const num = parseFloat(e.target.value);
                      if (!isNaN(num) && num > 0) {
                        updateVaultSettings({
                          exchangeRates: {
                            ...(activeVault?.exchangeRates || { USD: 85, EUR: 92, GBP: 107, AED: 23.1, SGD: 63 }),
                            [code]: num,
                          },
                        });
                      }
                    }}
                    className="w-full rounded-xl border border-line bg-card2 px-3 py-2 text-xs font-mono font-bold text-ink outline-none focus:border-pine-500"
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── APP UPDATES & RELEASE CHANNEL ─────────────────────── */}
      <UpdateSettingsCard />

      {/* ── INDEPENDENT DEVELOPMENT & SUPPORT ────────────────────── */}
      <SupportSettingsCard onOpenPreview={() => setIsSupportPreviewOpen(true)} />

      {/* ── CATEGORY MANAGEMENT ─────────────────────────────────── */}
      <div className="rounded-2xl border border-line bg-card p-5 sm:p-6 space-y-4 shadow-sm lift">
        <div className="flex items-center justify-between pb-2 border-b border-line gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Tags className="w-4 h-4 text-pine-600" />
            <h3 className="font-display font-bold text-sm text-ink">Category Management</h3>
            <span className="text-sm text-muted bg-moss px-2 py-0.5 rounded-full font-medium">
              {categories.filter((c) => !c.parentId && !c.hidden).length} active ({categories.filter((c) => !c.parentId).length} total)
            </span>
          </div>
          <button
            type="button"
            onClick={async () => {
              const ok = await confirm({
                title: 'Reset Categories',
                description: 'Reset categories to the clean standard set? Custom categories will be removed, but your past transaction history and balances will remain completely safe.',
                confirmText: 'Reset to Defaults',
                variant: 'warning',
              });
              if (ok) {
                await resetCategoriesToDefault();
              }
            }}
            className="px-2.5 py-1 rounded-lg bg-moss hover:bg-pine-100 dark:hover:bg-pine-950/40 text-pine-700 dark:text-pine-300 border border-line text-xs font-semibold flex items-center gap-1 cursor-pointer transition-all"
            title="Reset to clean standard categories"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Reset to Standard</span>
          </button>
        </div>

        {/* Add New Category */}
        <div className="p-3.5 rounded-2xl bg-moss/50 border border-line space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold uppercase tracking-wider text-muted">Add Custom Category</p>
            <button
              type="button"
              onClick={() => {
                setCategoryModalEditTarget(null);
                setIsCategoryModalOpen(true);
              }}
              className="text-pine-600 hover:text-pine-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all"
              title="Open rich icon pack and color category designer"
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Open Icon Designer</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={catNewType}
              onChange={(e) => {
                const t = e.target.value as 'expense' | 'income';
                setCatNewType(t);
                if (t === 'income') setCatNewEssential(true);
              }}
              className="px-2 py-2 rounded-xl border border-line bg-card text-xs font-semibold text-ink outline-none focus:border-pine-500 cursor-pointer shrink-0"
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
            {catNewType === 'expense' && (
              <button
                type="button"
                onClick={() => setCatNewEssential(!catNewEssential)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                  catNewEssential
                    ? 'bg-pine-100 border-pine-300 text-pine-800 dark:bg-pine-950/60 dark:border-pine-700 dark:text-pine-300'
                    : 'bg-moss border-line text-muted hover:text-ink'
                }`}
                title="Toggle Essential (Need) vs Discretionary (Want)"
              >
                {catNewEssential ? '⭐ Essential (Need)' : '🎯 Discretionary (Want)'}
              </button>
            )}
            <input
              type="text"
              placeholder="Category name…"
              value={catNewName}
              onChange={(e) => setCatNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && catNewName.trim()) {
                  addCategory({
                    name: catNewName.trim(),
                    type: catNewType,
                    icon: suggestCategoryIcon(catNewName.trim(), catNewType),
                    isEssential: catNewType === 'expense' ? catNewEssential : true,
                  });
                  setCatNewName('');
                }
              }}
              className="flex-1 min-w-[140px] px-3 py-2 rounded-xl border border-line bg-card text-xs text-ink outline-none focus:border-pine-500"
            />
            <button
              type="button"
              disabled={!catNewName.trim()}
              onClick={() => {
                if (!catNewName.trim()) return;
                addCategory({
                  name: catNewName.trim(),
                  type: catNewType,
                  icon: suggestCategoryIcon(catNewName.trim(), catNewType),
                  isEssential: catNewType === 'expense' ? catNewEssential : true,
                });
                setCatNewName('');
              }}
              className="px-3 py-2 rounded-xl bg-pine-700 hover:bg-pine-600 text-white text-xs font-bold flex items-center gap-1 disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5">
          {(['all', 'expense', 'income'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setCatFilter(f)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer capitalize ${catFilter === f ? 'bg-pine-700 text-white' : 'bg-moss text-muted hover:text-ink'}`}
            >
              {f === 'all' ? 'All' : f === 'expense' ? 'Expense' : 'Income'}
            </button>
          ))}
        </div>

        {/* Category List */}
        <div className="space-y-1.5 max-h-72 overflow-y-auto custom-scrollbar pr-0.5">
          {categories
            .filter((c) => !c.parentId && (catFilter === 'all' || c.type === catFilter))
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((cat) => (
              catEditId === cat.id ? (
                <div
                  key={cat.id}
                  className="p-3.5 rounded-2xl border-2 border-pine-500/80 bg-card shadow-sm space-y-3 anim-fade"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-pine-700 dark:text-pine-300">
                      Editing Category
                    </span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-bold uppercase ${
                        cat.type === 'expense'
                          ? 'bg-flare-100 text-flare-700 dark:bg-flare-900/30 dark:text-flare-300'
                          : 'bg-pine-100 text-pine-700 dark:bg-pine-900/30 dark:text-pine-300'
                      }`}
                    >
                      {cat.type}
                    </span>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase text-muted block mb-1">
                      Category Name
                    </label>
                    <input
                      type="text"
                      value={catEditName}
                      onChange={(e) => setCatEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && catEditName.trim()) {
                          updateCategory({
                            ...cat,
                            name: catEditName.trim(),
                            isEssential: cat.type === 'expense' ? catEditIsEssential : cat.isEssential,
                          });
                          setCatEditId(null);
                        }
                        if (e.key === 'Escape') setCatEditId(null);
                      }}
                      autoFocus
                      className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-line bg-card outline-none focus:border-pine-500 text-ink"
                    />
                  </div>

                  {cat.type === 'expense' && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase text-muted block">
                        Classification (50/30/20 Rule)
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setCatEditIsEssential(true)}
                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                            catEditIsEssential
                              ? 'bg-pine-100/70 border-pine-500 text-pine-800 dark:bg-pine-950/60 dark:text-pine-200 shadow-xs'
                              : 'bg-moss/40 border-line text-muted hover:text-ink'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 font-bold text-xs">
                            <span>⭐</span>
                            <span>Essential Need</span>
                          </div>
                          <p className="text-sm text-muted mt-0.5">Rent, Groceries, Healthcare, Utility</p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setCatEditIsEssential(false)}
                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                            !catEditIsEssential
                              ? 'bg-amber-100/70 border-amber-500 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200 shadow-xs'
                              : 'bg-moss/40 border-line text-muted hover:text-ink'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 font-bold text-xs">
                            <span>🎯</span>
                            <span>Discretionary Want</span>
                          </div>
                          <p className="text-sm text-muted mt-0.5">Dining, Shopping, Travel, Entertainment</p>
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1 border-t border-line">
                    <button
                      type="button"
                      onClick={() => setCatEditId(null)}
                      className="px-3 py-1.5 rounded-xl border border-line bg-card hover:bg-moss text-xs font-semibold text-ink cursor-pointer transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!catEditName.trim()}
                      onClick={() => {
                        if (catEditName.trim()) {
                          updateCategory({
                            ...cat,
                            name: catEditName.trim(),
                            isEssential: cat.type === 'expense' ? catEditIsEssential : cat.isEssential,
                          });
                          setCatEditId(null);
                        }
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-pine-700 hover:bg-pine-600 text-white text-xs font-bold shadow-xs cursor-pointer transition-all disabled:opacity-40"
                    >
                      Save Changes
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  key={cat.id}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border transition-all ${
                    cat.hidden
                      ? 'opacity-40 border-dashed border-line'
                      : 'border-line bg-card/60 hover:bg-moss/50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryModalEditTarget(cat);
                      setIsCategoryModalOpen(true);
                    }}
                    className="w-7 h-7 rounded-xl bg-moss/80 hover:bg-pine-100 dark:hover:bg-pine-950/60 border border-line hover:border-pine-400 flex items-center justify-center shrink-0 text-pine-700 dark:text-pine-300 transition-all cursor-pointer group"
                    title="Click to customize icon and color"
                  >
                    <IconRenderer name={cat.icon} className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
                  </button>

                  <span className="flex-1 text-xs font-semibold text-ink truncate">{cat.name}</span>

                  {cat.type === 'expense' && (
                    <button
                      type="button"
                      onClick={() => updateCategory({ ...cat, isEssential: !cat.isEssential })}
                      className={`text-xs px-2 py-0.5 rounded-full font-bold shrink-0 transition-all cursor-pointer border ${
                        cat.isEssential
                          ? 'bg-pine-100 border-pine-300 text-pine-700 dark:bg-pine-900/40 dark:border-pine-800 dark:text-pine-300 hover:bg-pine-200'
                          : 'bg-moss border-line text-muted hover:text-ink'
                      }`}
                      title="Click to toggle Essential (Need) vs Discretionary (Want)"
                    >
                      {cat.isEssential ? '⭐ Essential' : 'Discretionary'}
                    </button>
                  )}

                  <span
                    className={`text-xs px-1.5 py-0.5 rounded-full font-bold shrink-0 ${
                      cat.type === 'expense'
                        ? 'bg-flare-100 text-flare-700 dark:bg-flare-900/30 dark:text-flare-300'
                        : 'bg-pine-100 text-pine-700 dark:bg-pine-900/30 dark:text-pine-300'
                    }`}
                  >
                    {cat.type}
                  </span>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryModalEditTarget(cat);
                        setIsCategoryModalOpen(true);
                      }}
                      className="p-1 rounded-lg text-muted hover:text-pine-600 hover:bg-moss transition-all cursor-pointer"
                      title="Customize Icon & Color"
                    >
                      <Palette className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCatEditId(cat.id);
                        setCatEditName(cat.name);
                        setCatEditIsEssential(Boolean(cat.isEssential));
                      }}
                      className="p-1 rounded-lg text-muted hover:text-ink hover:bg-moss transition-all cursor-pointer"
                      title="Rename Category"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateCategory({ ...cat, hidden: !cat.hidden })}
                      className="p-1 rounded-lg text-muted hover:text-ink hover:bg-moss transition-all cursor-pointer"
                      title={cat.hidden ? 'Show in dropdowns' : 'Hide from dropdowns'}
                    >
                      {cat.hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: 'Delete Category',
                          description: `Delete category "${cat.name}"? This cannot be undone.`,
                          confirmText: 'Delete Category',
                          variant: 'danger',
                        });
                        if (ok) {
                          deleteCategory(cat.id);
                        }
                      }}
                      className="p-1 rounded-lg text-muted hover:text-flare-600 hover:bg-flare-50 dark:hover:bg-flare-900/20 transition-all cursor-pointer"
                      title="Delete category"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )
            ))}
          {categories.filter((c) => !c.parentId && (catFilter === 'all' || c.type === catFilter)).length === 0 && (
            <p className="text-sm text-muted text-center py-4">No categories found for this filter.</p>
          )}
        </div>

        <p className="text-sm text-muted">
          👁 Hidden categories are invisible in dropdowns but existing transactions keep their category. Deleted categories cascade to subcategories.
        </p>

        {/* Rich Category Designer / Editor Modal */}
        <CategoryModal
          isOpen={isCategoryModalOpen}
          onClose={() => {
            setIsCategoryModalOpen(false);
            setCategoryModalEditTarget(null);
          }}
          categoryToEdit={categoryModalEditTarget}
          defaultType={catFilter === 'income' ? 'income' : 'expense'}
          onCategoryCreated={(newCat) => {
            setIsCategoryModalOpen(false);
            setCategoryModalEditTarget(null);
          }}
          onCategoryUpdated={(updCat) => {
            setIsCategoryModalOpen(false);
            setCategoryModalEditTarget(null);
          }}
        />
      </div>

      {/* ── KEYBOARD SHORTCUTS CUSTOMIZATION ─────────────────────── */}
      <div className="rounded-2xl border border-line bg-card p-5 sm:p-6 space-y-4 shadow-sm lift">
        <div className="flex items-center justify-between pb-2 border-b border-line gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-pine-600" />
            <h3 className="font-display font-bold text-sm text-ink">Keyboard Shortcuts</h3>
            <span className="text-sm text-muted bg-moss px-2 py-0.5 rounded-full font-medium">
              Customizable Hotkeys
            </span>
          </div>
          <button
            type="button"
            onClick={handleResetAllShortcuts}
            className="px-2.5 py-1 rounded-lg bg-moss hover:bg-pine-100 dark:hover:bg-pine-950/40 text-pine-700 dark:text-pine-300 border border-line text-xs font-semibold flex items-center gap-1 cursor-pointer transition-all"
            title="Reset all shortcuts to defaults"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset All to Defaults</span>
          </button>
        </div>

        <p className="text-sm text-muted leading-relaxed">
          Navigate and record entries at lightning speed across GrowLedger. Click any shortcut badge to rebind it to your preferred key.
        </p>

        {recordingActionId && (
          <div className="p-3.5 rounded-xl bg-pine-50 dark:bg-pine-950/60 border-2 border-pine-500 animate-pulse flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-pine-800 dark:text-pine-200 font-semibold">
              <Keyboard className="w-4 h-4 text-pine-600 animate-bounce" />
              <span>
                Press any key on your keyboard to assign to <b>{APP_SHORTCUTS.find((s) => s.id === recordingActionId)?.name}</b>... (or press <b>Esc</b> to cancel)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setRecordingActionId(null)}
              className="px-2.5 py-1 rounded-lg bg-card border border-line text-xs font-bold text-ink hover:bg-moss cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        <div className="space-y-4">
          {(['Actions', 'Navigation', 'General'] as const).map((cat) => {
            const items = APP_SHORTCUTS.filter((s) => s.category === cat);
            if (items.length === 0) return null;

            return (
              <div key={cat} className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted px-1">
                  {cat === 'Actions' ? '⚡ Quick Actions' : cat === 'Navigation' ? '🧭 View Navigation' : '🛠️ General'}
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {items.map((s) => {
                    const customKey = activeVault?.customShortcuts?.[s.id];
                    const activeKey = customKey || s.defaultKey;
                    const isRecording = recordingActionId === s.id;
                    const isCustomized = Boolean(customKey && customKey.toLowerCase() !== s.defaultKey.toLowerCase());

                    return (
                      <div
                        key={s.id}
                        className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                          isRecording
                            ? 'border-pine-500 ring-2 ring-pine-500 bg-pine-50/70 dark:bg-pine-950/50 shadow-sm'
                            : 'border-line bg-card/60 hover:bg-moss/40'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <span className="block text-sm font-bold text-ink truncate">
                            {s.name}
                          </span>
                          <span className="block text-sm text-muted truncate">
                            {s.description}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setRecordingActionId(isRecording ? null : s.id)}
                            className={`px-2.5 py-1 rounded-lg border font-mono text-xs font-bold transition-all cursor-pointer ${
                              isRecording
                                ? 'bg-pine-600 text-white border-pine-600 ring-2 ring-pine-400 ring-offset-1 animate-pulse'
                                : isCustomized
                                ? 'bg-pine-100 dark:bg-pine-900/40 text-pine-800 dark:text-pine-200 border-pine-300 dark:border-pine-700 shadow-xs'
                                : 'bg-moss border-line text-ink hover:border-pine-400 hover:bg-card'
                            }`}
                            title="Click to rebind this key"
                          >
                            {isRecording ? 'Press Key…' : formatKeyDisplay(activeKey)}
                          </button>

                          {isCustomized && (
                            <button
                              type="button"
                              onClick={() => handleResetShortcut(s.id)}
                              className="p-1 rounded-lg text-muted hover:text-pine-600 hover:bg-moss transition-colors cursor-pointer"
                              title="Reset to default key"
                            >
                              <RotateCcw className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

          {/* End of General Formatting Cards */}
        </div>
      )}

      {/* TAB 2: Security & Camouflage */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          {/* Master Password Re-Encryption */}
          <div className="space-y-3">
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-muted px-1 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-pine-600" />
              <span>Change Master Password (Re-encrypt Vault)</span>
            </h3>

            <div className="rounded-2xl border border-line bg-card w-full p-5 sm:p-6 space-y-4 shadow-sm lift">
              <p className="text-sm text-muted leading-relaxed">
                Changing your password derives a new PBKDF2-SHA256 key and re-encrypts every single record in this vault atomically.
              </p>

              {passwordChangeSuccess && (
                <div className="p-3 rounded-xl bg-pine-50 dark:bg-pine-950/40 border border-pine-200/60 dark:border-pine-800/40 text-pine-800 dark:text-pine-200 text-xs font-semibold">
                  {passwordChangeSuccess}
                </div>
              )}

              {passwordChangeError && (
                <div className="p-3 rounded-xl bg-flare-100/70 border border-flare-500/30 text-flare-600 text-xs font-semibold">
                  {passwordChangeError}
                </div>
              )}

              <form onSubmit={handleChangePassword} className="space-y-3">
                <Input
                  type="password"
                  label="New Master Password"
                  placeholder="Enter new password…"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />

                {newPassword && <PasswordStrengthMeter password={newPassword} />}

                <Input
                  type="password"
                  label="Confirm New Password"
                  placeholder="Re-enter new password…"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  required
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isChangingPassword}
                >
                  <span>Update Password & Re-encrypt</span>
                </Button>
              </form>
            </div>
          </div>

          {/* Duress PIN & Decoy Vault */}
          <div className="space-y-3">
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-muted px-1 flex items-center gap-2">
              <EyeOff className="w-4 h-4 text-mari-600" />
              <span>Duress PIN & Decoy Vault (Physical Coercion Shield)</span>
            </h3>

            <div className="rounded-2xl border border-line bg-card w-full p-5 sm:p-6 space-y-4 shadow-sm lift">
              <div className="p-3.5 rounded-xl bg-mari-100/60 dark:bg-mari-950/40 border border-mari-400/40 space-y-1 text-xs">
                <span className="font-bold text-mari-800 dark:text-mari-300 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  What is a Duress PIN & Decoy Vault?
                </span>
                <p className="text-muted leading-relaxed">
                  If an attacker, thief, or hostile party forces you to unlock your phone, enter your <b>Decoy PIN</b> instead of your master password.
                  The app opens seamlessly into a harmless, believable decoy ledger without any warning banner.
                </p>
              </div>

              {decoyMsg && (
                <div className="p-3 rounded-xl bg-pine-50 dark:bg-pine-950/40 border border-pine-200/60 dark:border-pine-800/40 text-pine-800 dark:text-pine-200 text-xs font-semibold">
                  {decoyMsg}
                </div>
              )}

              {decoyErr && (
                <div className="p-3 rounded-xl bg-flare-100/70 border border-flare-500/30 text-flare-600 text-xs font-semibold">
                  {decoyErr}
                </div>
              )}

              <form onSubmit={handleSaveDecoy} className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-line">
                  <div>
                    <span className="block text-sm font-bold text-ink">
                      Enable Decoy Vault Protection
                    </span>
                    <span className="block text-sm text-muted">
                      {activeVault?.decoyConfig?.enabled ? 'Active — protected by Decoy PIN' : 'Currently disabled'}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={decoyEnabled}
                    onChange={(e) => setDecoyEnabled(e.target.checked)}
                    className="w-4 h-4 rounded text-pine-600 accent-pine-600"
                  />
                </div>

                {decoyEnabled && (
                  <div className="space-y-3 pt-1">
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1.5">
                        Decoy Mode Type
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setDecoyMode('mirror_scaled')}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            decoyMode === 'mirror_scaled'
                              ? 'border-pine-500 bg-pine-50/80 dark:bg-pine-950/60 text-ink ring-2 ring-pine-500 ring-offset-1 ring-offset-card shadow-sm scale-[1.01]'
                              : 'border-line bg-moss/50 text-muted hover:text-ink'
                          }`}
                        >
                          <span className="block text-xs font-bold">1. Mirror Camouflage (Recommended)</span>
                          <span className="block text-sm text-muted mt-0.5">
                            Shows your real merchants and dates, but scaled down to small pocket balances (₹1k–₹4k). Completely strips properties, gold, and documents!
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDecoyMode('full_dummy')}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            decoyMode === 'full_dummy'
                              ? 'border-pine-500 bg-pine-50/80 dark:bg-pine-950/60 text-ink ring-2 ring-pine-500 ring-offset-1 ring-offset-card shadow-sm scale-[1.01]'
                              : 'border-line bg-moss/50 text-muted hover:text-ink'
                          }`}
                        >
                          <span className="block text-xs font-bold">2. Full Innocent Dummy</span>
                          <span className="block text-sm text-muted mt-0.5">
                            Loads an independent preset ledger with harmless mundane expenses (milk, vegetables, chai) and tiny pocket cash.
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-line">
                      <Input
                        type="password"
                        label="Decoy PIN (Numeric Only)"
                        placeholder="e.g. 1234 or 9999"
                        value={decoyPin}
                        onChange={(e) => setDecoyPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                        helperText="Use a 4–8 digit PIN distinct from your master password."
                        required
                      />

                      <Input
                        type="password"
                        label="Confirm Decoy PIN"
                        placeholder="Re-enter decoy PIN…"
                        value={confirmDecoyPin}
                        onChange={(e) => setConfirmDecoyPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                        required
                      />
                    </div>

                    <Button type="submit" variant="primary" size="sm">
                      <span>Save Decoy Protection</span>
                    </Button>
                  </div>
                )}
              </form>
            </div>
          </div>

          {/* Danger Zone */}
          <div className="space-y-3">
            <h3 className="font-display font-bold text-xs text-flare-600 uppercase tracking-wider px-1 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              <span>Danger Zone</span>
            </h3>

            <div className="rounded-2xl border border-flare-500/40 bg-flare-100/10 w-full p-5 sm:p-6 space-y-3 shadow-sm">
              <div>
                <h4 className="font-display font-bold text-sm text-ink">
                  Delete This Vault Irreversibly
                </h4>
                <p className="text-sm text-muted mt-0.5">
                  Permanently wipes every encrypted record in "{activeVault?.name}" from this device's storage.
                </p>
              </div>

              <Button
                onClick={handleOpenDeleteModal}
                variant="danger"
                size="sm"
              >
                <Trash2 className="w-4 h-4 mr-1.5" />
                <span>Delete "{activeVault?.name}"</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Storage & SQLite */}
      {activeTab === 'storage' && (
        <div className="space-y-6">
          <StorageDiagnosticsCard />

          {/* Ledger Maintenance & Demo Data */}
          <div className="space-y-3">
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-pine-700 dark:text-pine-400 px-1 flex items-center gap-2">
              <Database className="w-4 h-4 text-pine-600" />
              <span>Ledger Maintenance & Demo Data</span>
            </h3>

            <div className="rounded-2xl border border-line bg-card w-full p-5 sm:p-6 space-y-4 shadow-sm lift">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">Current Ledger Size</span>
                <span className="font-mono font-bold text-ink num">
                  {transactions.length} entries · {accounts.length} accounts · {peopleLedger.length} people records
                </span>
              </div>

              {/* Reconcile Section */}
              <div className="pt-3 border-t border-line/60 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="font-bold text-xs text-ink flex items-center gap-1.5">
                      <RefreshCw className="w-3.5 h-3.5 text-pine-600" />
                      <span>Reconcile Account Balances</span>
                    </div>
                    <p className="text-sm text-muted leading-relaxed">
                      Recalculates all balances from the complete double-entry transaction ledger and people records, preserving opening balances.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    isLoading={isReconciling}
                    onClick={handleReconcile}
                    className="shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5 text-pine-600" />
                    <span>Reconcile Balances</span>
                  </Button>
                </div>
                {reconcileSuccess && (
                  <div className="p-2.5 rounded-xl bg-pine-50 dark:bg-pine-950/40 border border-pine-200/60 dark:border-pine-800/40 text-pine-800 dark:text-pine-200 text-xs font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-pine-600 shrink-0" />
                    <span>{reconcileSuccess}</span>
                  </div>
                )}
              </div>

              {/* Demo Data Section */}
              <div className="pt-3 border-t border-line/60 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="font-bold text-xs text-ink flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-pine-600" />
                      <span>Load Realistic Indian Demo Data</span>
                    </div>
                    <p className="text-sm text-muted leading-relaxed">
                      Populates 4 accounts (HDFC, Cash, Paytm, SBI Credit Card), 4 months of transactions, custodial funds, budgets & goals.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    isLoading={isLoadingDemo}
                    onClick={handleLoadDemo}
                    className="shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5 mr-1.5 text-pine-600" />
                    <span>Load Demo Data</span>
                  </Button>
                </div>
                {demoSuccess && (
                  <div className="p-2.5 rounded-xl bg-pine-50 dark:bg-pine-950/40 border border-pine-200/60 dark:border-pine-800/40 text-pine-800 dark:text-pine-200 text-xs font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-pine-600 shrink-0" />
                    <span>{demoSuccess}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Backups & Restore */}
      {activeTab === 'backups' && (
        <div className="space-y-6">
          <UniversalBackupCard />
        </div>
      )}

      {/* Onboarding Modal */}
      {isNewVaultOpen && (
        <OnboardingModal
          isOpen={isNewVaultOpen}
          onClose={() => setIsNewVaultOpen(false)}
          isInitialSetup={false}
        />
      )}

      {/* Sync Merged Vault Modal */}
      {isSyncModalOpen && activeVault && (
        <SyncMergedVaultModal
          isOpen={isSyncModalOpen}
          onClose={() => setIsSyncModalOpen(false)}
          mergedVault={activeVault}
        />
      )}

      {/* Support Milestone Modal Preview */}
      {isSupportPreviewOpen && (
        <SupportCoffeeModal
          open={isSupportPreviewOpen}
          onClose={() => setIsSupportPreviewOpen(false)}
          completedEntriesCount={transactions.length}
          totalAccountsCount={accounts.length}
          onSnoozeWeek={() => setIsSupportPreviewOpen(false)}
          onPermanentOptOut={() => setIsSupportPreviewOpen(false)}
        />
      )}

      {/* Reconciliation Diff Modal */}
      {isReconcileModalOpen && (
        <ReconciliationDiffModal
          isOpen={isReconcileModalOpen}
          onClose={() => setIsReconcileModalOpen(false)}
          onReconciled={() => {
            setReconcileSuccess('Account balances reconciled successfully against ledger records!');
            setTimeout(() => setReconcileSuccess(''), 5000);
          }}
        />
      )}

      {/* Irreversible Delete Vault Confirmation Modal */}
      {isDeleteModalOpen && activeVault && (
        <Modal
          isOpen={isDeleteModalOpen}
          onClose={() => {
            if (!isDeletingVault) {
              setIsDeleteModalOpen(false);
              setDeleteConfirmName('');
              setDeleteVaultError('');
            }
          }}
          title="Delete Vault Irreversibly"
          maxWidth="md"
        >
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-flare-500/10 border border-flare-500/30 flex items-start gap-3">
              <div className="p-2 rounded-lg bg-flare-500/20 text-flare-600 shrink-0">
                <AlertTriangle className="w-5 h-5 text-flare-600" />
              </div>
              <div className="space-y-1 text-xs">
                <div className="font-bold text-flare-600">
                  Warning: Irreversible Data Deletion
                </div>
                <p className="text-ink/80 leading-relaxed">
                  This will permanently wipe the vault <span className="font-bold text-ink underline">"{activeVault.name}"</span> and all accounts, transactions, documents, and records associated with it. This action cannot be undone.
                </p>
              </div>
            </div>

            {deleteVaultError && (
              <div className="p-2.5 rounded-xl bg-flare-500/10 border border-flare-500/30 text-flare-600 text-xs font-medium">
                {deleteVaultError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink">
                Type <span className="font-mono font-bold text-flare-600 selection:bg-flare-500/20">"{activeVault.name}"</span> to confirm:
              </label>
              <input
                type="text"
                value={deleteConfirmName}
                onChange={(e) => setDeleteConfirmName(e.target.value)}
                placeholder={activeVault.name}
                className="w-full px-3 py-2 rounded-xl bg-moss/50 border border-line text-xs text-ink placeholder:text-ink/30 focus:outline-none focus:ring-2 focus:ring-flare-500/50"
                autoFocus
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setDeleteConfirmName('');
                  setDeleteVaultError('');
                }}
                disabled={isDeletingVault}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleConfirmDeleteVault}
                disabled={isDeletingVault || deleteConfirmName.trim() !== activeVault.name.trim()}
                className="text-xs font-bold gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isDeletingVault ? 'Deleting...' : 'Permanently Delete Vault'}</span>
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
