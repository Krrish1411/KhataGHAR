import React, { useState, useMemo, useEffect } from 'react';
import { useVault } from '../context/VaultContext';
import { usePrivacy } from '../context/PrivacyContext';
import { useConfirm } from '../context/DialogContext';
import { Button } from '../components/common/Button';
import { Card, Surface } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { AnimatedNumber } from '../components/common/AnimatedNumber';
import { Sparkline } from '../components/charts/Sparkline';
import { AccountModal } from '../components/accounts/AccountModal';
import { QuickAddModal } from '../components/transactions/QuickAddModal';
import { CountCashSheet } from '../components/household/CountCashSheet';
import {
  buildHouseholdCashAccountInput,
  findHouseholdCashAccount,
} from '../domain/householdCash';
import { useToast } from '../ui/Toast';
import { formatCurrency } from '../utils/formatters';
import { formatReadableDate } from '../utils/dates';
import type { Account, AccountType } from '../types';
import {
  Wallet,
  Landmark,
  CreditCard,
  Plus,
  ArrowLeftRight,
  Eye,
  EyeOff,
  Edit2,
  Trash2,
  Coins,
  Smartphone,
  ShieldAlert,
  ArrowRightLeft,
  Banknote,
  Calculator,
} from 'lucide-react';
import { RelocateHoldingModal } from '../components/accounts/RelocateHoldingModal';

export const AccountsView: React.FC = () => {
  const { accounts, transactions, peopleLedger, activeVault, addAccount, deleteAccount, updateAccount } = useVault();
  const { isPrivacyMode } = usePrivacy();
  const confirm = useConfirm();
  const { toast } = useToast();

  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [accountToEdit, setAccountToEdit] = useState<Account | undefined>(undefined);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [countCashAccount, setCountCashAccount] = useState<Account | null>(null);
  const [isCreatingHousehold, setIsCreatingHousehold] = useState(false);
  const [relocateSourceAccount, setRelocateSourceAccount] = useState<Account | null>(null);
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
  const [selectedTagFilter, setSelectedTagFilter] = useState<string>('all');

  const baseCurrency = activeVault?.currency || 'INR';
  const numberFormat = activeVault?.numberFormat || 'indian';
  const householdCashAccount = useMemo(() => findHouseholdCashAccount(accounts), [accounts]);

  const handleSetupHouseholdCash = async () => {
    setIsCreatingHousehold(true);
    try {
      await addAccount(buildHouseholdCashAccountInput(baseCurrency));
      toast({ message: 'Household Cash account ready' });
    } finally {
      setIsCreatingHousehold(false);
    }
  };

  // Total balance sum
  const totalBalance = useMemo(() => {
    return accounts.reduce((sum, a) => sum + a.balance, 0);
  }, [accounts]);

  // Calculate held-for-others breakdown per account
  const accountHeldMap = useMemo(() => {
    const map = new Map<string, number>();
    peopleLedger.forEach((p) => {
      if (p.type === 'holding' && p.accountId && p.heldInType !== 'asset') {
        const settled = (p.settlements || []).reduce((sum, s) => sum + s.amount, 0);
        const remaining = Math.max(0, p.amount - settled);
        if (remaining > 0) {
          const current = map.get(p.accountId) || 0;
          map.set(p.accountId, current + remaining);
        }
      }
    });
    return map;
  }, [peopleLedger]);

  const totalHeldAcrossAccounts = useMemo(() => {
    let sum = 0;
    accountHeldMap.forEach((val) => {
      sum += val;
    });
    return sum;
  }, [accountHeldMap]);

  // 7-day sparkline calculator per account
  const accountSparklines = useMemo(() => {
    const map = new Map<string, number[]>();
    const now = new Date();

    accounts.forEach((acc) => {
      const accTxs = transactions.filter(
        (t) => t.accountId === acc.id || t.toAccountId === acc.id
      );

      const days: number[] = [];
      let running = acc.balance;

      for (let i = 0; i < 7; i++) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const iso = d.toISOString().split('T')[0];

        const dayChange = accTxs
          .filter((t) => t.date === iso)
          .reduce((sum, t) => {
            if (t.accountId === acc.id && t.type === 'income') return sum + t.amount;
            if (t.accountId === acc.id && t.type === 'expense') return sum - t.amount;
            if (t.toAccountId === acc.id && t.type === 'transfer') return sum + t.amount;
            if (t.accountId === acc.id && t.type === 'transfer') return sum - t.amount;
            return sum;
          }, 0);

        days.unshift(running);
        running -= dayChange;
      }

      map.set(acc.id, days);
    });

    return map;
  }, [accounts, transactions]);

  // Filtered accounts
  const filteredAccounts = useMemo(() => {
    return accounts.filter((a) => {
      if (selectedTypeFilter !== 'all' && a.type !== selectedTypeFilter) return false;
      if (selectedTagFilter !== 'all' && a.tag !== selectedTagFilter) return false;
      return true;
    });
  }, [accounts, selectedTypeFilter, selectedTagFilter]);

  // Keyboard shortcuts for selected account card
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      if (
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        activeTag === 'select' ||
        (document.activeElement as HTMLElement)?.isContentEditable
      ) {
        return;
      }

      if (!selectedAccountId) return;

      const currentIndex = filteredAccounts.findIndex((a) => a.id === selectedAccountId);
      if (currentIndex === -1) return;

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        const nextIndex = Math.min(filteredAccounts.length - 1, currentIndex + 1);
        setSelectedAccountId(filteredAccounts[nextIndex].id);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        const prevIndex = Math.max(0, currentIndex - 1);
        setSelectedAccountId(filteredAccounts[prevIndex].id);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleEdit(filteredAccounts[currentIndex]);
      } else if (e.key === 'Escape') {
        setSelectedAccountId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedAccountId, filteredAccounts]);

  const handleEdit = (account: Account) => {
    setAccountToEdit(account);
    setIsAccountModalOpen(true);
  };

  const handleOpenAddAccount = () => {
    setSelectedTypeFilter('all');
    setSelectedTagFilter('all');
    setAccountToEdit(undefined);
    setIsAccountModalOpen(true);
  };

  const handleToggleVisibility = async (account: Account) => {
    await updateAccount({
      ...account,
      isVisibleOnDashboard: !account.isVisibleOnDashboard,
    });
  };

  const handleDelete = async (id: string, name: string) => {
    const ok = await confirm({
      title: 'Delete Account',
      description: `Are you sure you want to delete account "${name}"? Existing transactions referencing it will be preserved.`,
      confirmText: 'Delete Account',
      variant: 'danger',
    });
    if (ok) {
      await deleteAccount(id);
    }
  };

  const getAccountTypeIcon = (type: AccountType) => {
    switch (type) {
      case 'bank':
        return <Landmark className="w-4 h-4 text-amber-500" />;
      case 'cash':
        return <Coins className="w-4 h-4 text-emerald-500" />;
      case 'credit_card':
        return <CreditCard className="w-4 h-4 text-rose-500" />;
      case 'upi':
      case 'wallet':
        return <Smartphone className="w-4 h-4 text-sky-500" />;
      default:
        return <Wallet className="w-4 h-4 text-amber-500" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Wallet className="w-6 h-6 text-amber-500" />
            <span>Liquid Accounts & Wallets</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Manage your bank accounts, cash reserves, credit cards, and custodial holdings
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!householdCashAccount && (
            <Button
              onClick={handleSetupHouseholdCash}
              disabled={isCreatingHousehold}
              variant="outline"
              size="sm"
            >
              <Banknote className="w-3.5 h-3.5 mr-1 text-pine-text" />
              <span>{isCreatingHousehold ? 'Setting up…' : 'Set up Household Cash'}</span>
            </Button>
          )}

          <Button
            onClick={() => setIsQuickAddOpen(true)}
            variant="secondary"
            size="sm"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 mr-1" />
            <span>Transfer Funds</span>
          </Button>

          <Button
            onClick={handleOpenAddAccount}
            variant="primary"
            size="sm"
          >
            <Plus className="w-3.5 h-3.5 mr-1 stroke-[2.5]" />
            <span>Add Account</span>
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Surface className="p-4 sm:p-5">
          <span className="text-xs font-semibold text-muted uppercase tracking-wider block">
            Gross Liquid Balance
          </span>
          <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink mt-1 tabular-nums font-mono">
            <AnimatedNumber
              value={totalBalance}
              currency={baseCurrency}
              numberFormat={numberFormat}
              isPrivacyMode={isPrivacyMode}
            />
          </div>
          <span className="text-xs text-muted mt-1 block">
            {accounts.length} active enclaves registered
          </span>
        </Surface>

        <Surface className="p-4 sm:p-5">
          <span className="text-xs font-semibold text-skyx-600 dark:text-skyx-400 uppercase tracking-wider block">
            Holding for Others
          </span>
          <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-skyx-600 dark:text-skyx-400 mt-1 tabular-nums font-mono">
            <AnimatedNumber
              value={totalHeldAcrossAccounts}
              currency={baseCurrency}
              numberFormat={numberFormat}
              isPrivacyMode={isPrivacyMode}
            />
          </div>
          <span className="text-xs text-skyx-600/70 dark:text-skyx-400/70 mt-1 block">
            Custodial funds in your accounts
          </span>
        </Surface>

        <Surface className="p-4 sm:p-5">
          <span className="text-xs font-semibold text-pine-700 dark:text-pine-400 uppercase tracking-wider block">
            Net Unencumbered Cash
          </span>
          <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-pine-700 dark:text-pine-400 mt-1 tabular-nums font-mono">
            <AnimatedNumber
              value={Math.max(0, totalBalance - totalHeldAcrossAccounts)}
              currency={baseCurrency}
              numberFormat={numberFormat}
              isPrivacyMode={isPrivacyMode}
            />
          </div>
          <span className="text-xs text-pine-700/60 dark:text-pine-400/60 mt-1 block">
            Your true spendable liquidity
          </span>
        </Surface>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-moss/80 rounded-xl border border-line">
          {[
            { id: 'all', label: 'All Accounts' },
            { id: 'bank', label: 'Bank' },
            { id: 'cash', label: 'Cash' },
            { id: 'credit_card', label: 'Credit Cards' },
            { id: 'wallet', label: 'Wallets / UPI' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSelectedTypeFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                selectedTypeFilter === tab.id
                  ? 'bg-card text-ink font-bold shadow-xs border border-line'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 bg-moss/80 rounded-xl border border-line">
          {[
            { id: 'all', label: 'All Tags' },
            { id: 'personal', label: 'Personal' },
            { id: 'household', label: 'Household' },
          ].map((tagTab) => (
            <button
              key={tagTab.id}
              onClick={() => setSelectedTagFilter(tagTab.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                selectedTagFilter === tagTab.id
                  ? 'bg-card text-ink font-bold shadow-xs border border-line'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {tagTab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Accounts Grid */}
      {filteredAccounts.length === 0 ? (
        <Card className="text-center py-12 text-muted text-xs space-y-3">
          <Wallet className="w-10 h-10 mx-auto text-pine-600/40" />
          <div>
            <p className="font-bold text-ink text-sm">No accounts found</p>
            <p className="text-sm text-muted mt-0.5">Create your first bank account, cash reserve, or credit card to get started.</p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-2">
            <Button
              onClick={handleOpenAddAccount}
              variant="primary"
              size="sm"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              <span>Add Account</span>
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAccounts.map((account) => {
            const heldAmount = accountHeldMap.get(account.id) || 0;
            const ownFunds = account.balance - heldAmount;
            const sparklineData = accountSparklines.get(account.id) || [account.balance, account.balance];
            const isCredit = account.type === 'credit_card';

            return (
              <div
                key={account.id}
                onClick={() => setSelectedAccountId(selectedAccountId === account.id ? null : account.id)}
                className={`rounded-2xl border p-4 sm:p-5 space-y-3.5 flex flex-col justify-between shadow-sm lift transition-all cursor-pointer ${
                  selectedAccountId === account.id || accountToEdit?.id === account.id
                    ? 'border-pine-500 ring-2 ring-pine-500 bg-pine-50/20 dark:bg-pine-950/20 shadow-md scale-[1.01]'
                    : 'border-line bg-card hover:border-pine-300'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-pine-50 dark:bg-pine-950/40 border border-pine-200/60 dark:border-pine-800/40 grid place-items-center text-pine-600 shrink-0">
                        {getAccountTypeIcon(account.type)}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-sm font-bold font-display text-ink truncate">
                          {account.name}
                        </h2>
                        <div className="flex items-center gap-1.5 text-xs text-muted">
                          {account.institutionName && <span className="truncate">{account.institutionName}</span>}
                          {account.accountNumberLast4 && (
                            <span>• **{account.accountNumberLast4}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleVisibility(account);
                        }}
                        title={account.isVisibleOnDashboard ? 'Visible on dashboard' : 'Hidden on dashboard'}
                        className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                          account.isVisibleOnDashboard
                            ? 'text-muted hover:text-ink'
                            : 'text-mari-600 bg-mari-100/50'
                        }`}
                        aria-label="Toggle Dashboard Visibility"
                      >
                        {account.isVisibleOnDashboard ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEdit(account);
                        }}
                        className="p-1.5 rounded-lg text-muted hover:text-ink transition-colors cursor-pointer"
                        title="Edit Account"
                        aria-label="Edit Account"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(account.id, account.name);
                        }}
                        className="p-1.5 rounded-lg text-muted hover:text-flare-600 transition-colors cursor-pointer"
                        title="Delete Account"
                        aria-label="Delete Account"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Balance Display + Micro-Sparkline */}
                  <div className="pt-2 flex items-end justify-between gap-3">
                    <div>
                      <span className="text-xs text-muted font-bold uppercase tracking-wider block">
                        Total Balance
                      </span>
                      <div
                        className={`text-2xl font-extrabold font-display tabular-nums num mt-0.5 ${
                          isCredit && account.balance < 0 ? 'text-flare-600' : 'text-ink'
                        }`}
                      >
                        <AnimatedNumber
                          value={account.balance}
                          currency={account.currency}
                          numberFormat={numberFormat}
                          isPrivacyMode={isPrivacyMode}
                        />
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted mt-1">
                        <span>Opening:</span>
                        <span className="font-mono font-semibold text-muted">
                          {formatCurrency(account.initialBalance ?? 0, account.currency, numberFormat, isPrivacyMode)}
                        </span>
                        {account.balanceAsOfDate && (
                          <span className="text-xs text-muted">
                            • as of {formatReadableDate(account.balanceAsOfDate)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 7-day sparkline */}
                    <div className="pb-1">
                      <Sparkline
                        data={sparklineData}
                        width={76}
                        height={26}
                        color={account.balance >= 0 ? 'emerald' : 'rose'}
                      />
                    </div>
                  </div>

                  {/* Custodial Holding Pill if holding money for someone */}
                  {heldAmount > 0 && (
                    <div className="mt-2.5 p-2.5 rounded-xl bg-mari-100/70 dark:bg-mari-950/40 border border-mari-400/35 text-xs space-y-2">
                      <div className="flex items-center justify-between font-semibold text-mari-700 dark:text-mari-300 text-xs">
                        <span className="flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3" />
                          Holding for Others:
                        </span>
                        <span className="font-mono tabular-nums num font-bold">
                          <AnimatedNumber
                            value={heldAmount}
                            currency={account.currency}
                            numberFormat={numberFormat}
                            isPrivacyMode={isPrivacyMode}
                          />
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted pt-1 border-t border-mari-400/20">
                        <span>Your Unencumbered Portion:</span>
                        <span className={`font-mono font-bold tabular-nums num ${ownFunds < 0 ? 'text-flare-600' : 'text-ink'}`}>
                          <AnimatedNumber
                            value={ownFunds}
                            currency={account.currency}
                            numberFormat={numberFormat}
                            isPrivacyMode={isPrivacyMode}
                          />
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRelocateSourceAccount(account);
                        }}
                        className="w-full py-1 px-2 rounded-lg bg-white/70 dark:bg-navy-900/70 hover:bg-white dark:hover:bg-navy-900 text-xs font-bold text-mari-700 dark:text-mari-300 border border-mari-300/40 dark:border-mari-700/40 flex items-center justify-center gap-1 cursor-pointer transition-all shadow-2xs"
                      >
                        <ArrowRightLeft className="w-3 h-3" />
                        <span>Move Holding to Another Account / Asset</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Badges footer */}
                <div className="pt-2.5 border-t border-line flex items-center justify-between gap-2 text-xs">
                  <Badge tone={account.tag === 'household' ? 'sky' : 'gray'} size="xs">
                    {account.tag === 'household' ? 'Household' : 'Personal'}
                  </Badge>
                  <div className="flex items-center gap-2">
                    {account.type === 'cash' && account.tag === 'household' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCountCashAccount(account);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-pine-soft text-pine-text font-bold hover:opacity-90 flex items-center gap-1 cursor-pointer"
                      >
                        <Calculator className="w-3 h-3" />
                        <span>Count Cash</span>
                      </button>
                    )}
                    <span className="text-xs text-muted font-medium capitalize">
                      {account.type.replace('_', ' ')}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Account Modal */}
      {isAccountModalOpen && (
        <AccountModal
          isOpen={isAccountModalOpen}
          onClose={() => setIsAccountModalOpen(false)}
          accountToEdit={accountToEdit}
        />
      )}

      {/* Quick Add / Transfer Modal */}
      {isQuickAddOpen && (
        <QuickAddModal
          isOpen={isQuickAddOpen}
          onClose={() => setIsQuickAddOpen(false)}
          initialType="transfer"
        />
      )}

      {/* Relocate Custodial Holding Modal */}
      <RelocateHoldingModal
        isOpen={!!relocateSourceAccount}
        onClose={() => setRelocateSourceAccount(null)}
        sourceAccount={relocateSourceAccount}
      />

      {countCashAccount && (
        <CountCashSheet
          isOpen={Boolean(countCashAccount)}
          onClose={() => setCountCashAccount(null)}
          account={countCashAccount}
        />
      )}
    </div>
  );
};
