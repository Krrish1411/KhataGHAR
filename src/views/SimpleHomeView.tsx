import React, { useMemo, useState } from 'react';
import { useVault } from '../context/VaultContext';
import { useLens } from '../context/LensContext';
import { usePrivacy } from '../context/PrivacyContext';
import { useToast } from '../ui/Toast';
import { formatCurrency } from '../utils/formatters';
import {
  buildHouseholdCashAccountInput,
  findHouseholdCashAccount,
} from '../domain/householdCash';
import { WeeklyEnvelopeBar } from '../components/household/WeeklyEnvelopeBar';
import { CountCashSheet } from '../components/household/CountCashSheet';
import { PresetChips } from '../components/household/PresetChips';
import { SimpleBackupButton } from '../components/household/SimpleBackupButton';
import { QuickAddModal, type TransactionEntryMode } from '../components/transactions/QuickAddModal';
import { getSimpleLang, setSimpleLang, tSimple, type SimpleLang } from '../i18n/simple';
import { ArrowDownLeft, ArrowUpRight, Calculator, PlusCircle, Banknote } from 'lucide-react';

export const SimpleHomeView: React.FC = () => {
  const { activeVault, accounts, transactions, addAccount } = useVault();
  const { setLens } = useLens();
  const { isPrivacyMode } = usePrivacy();
  const { toast } = useToast();

  const [lang, setLangState] = useState<SimpleLang>(() => getSimpleLang());
  const [isCreating, setIsCreating] = useState(false);

  const handleChangeLang = (next: SimpleLang) => {
    setLangState(next);
    setSimpleLang(next);
  };
  const [isCountOpen, setIsCountOpen] = useState(false);
  const [quickAddMode, setQuickAddMode] = useState<TransactionEntryMode | null>(null);

  const baseCurrency = activeVault?.currency || 'INR';
  const numberFormat = activeVault?.numberFormat || 'indian';
  const cashAccount = useMemo(() => findHouseholdCashAccount(accounts), [accounts]);

  const handleSetup = async () => {
    setIsCreating(true);
    try {
      await addAccount(buildHouseholdCashAccountInput(baseCurrency));
      toast({ message: `${tSimple(lang, 'gharKaCash')} ready` });
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md min-h-[calc(100dvh-2.5rem)] flex flex-col justify-between gap-6 py-4 text-lg">
      <div className="space-y-5">
        {/* Language Chooser (English / हिन्दी / ગુજરાતી) — Simple Mode only */}
        <div
          className="grid grid-cols-3 gap-2"
          role="group"
          aria-label="Simple mode language"
        >
          {(
            [
              { code: 'en', label: 'English' },
              { code: 'hi', label: 'हिन्दी' },
              { code: 'gu', label: 'ગુજરાતી' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.code}
              type="button"
              onClick={() => handleChangeLang(opt.code)}
              aria-pressed={lang === opt.code}
              className={`min-h-[48px] px-2 rounded-2xl border text-base font-bold transition-colors cursor-pointer ${
                lang === opt.code
                  ? 'bg-pine text-white border-pine shadow-btn'
                  : 'bg-card border-line text-muted hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Top Balance Display */}
        <div className="rounded-3xl border border-line bg-card p-5 sm:p-6 shadow-card space-y-4">
          <div className="flex items-center gap-2.5 text-muted">
            <Banknote className="w-6 h-6 text-pine-text shrink-0" />
            <span className="text-lg font-bold text-ink">{tSimple(lang, 'gharKaCash')}</span>
          </div>

          {!cashAccount ? (
            <div className="space-y-4">
              <p className="text-lg text-muted leading-snug">
                {tSimple(lang, 'setupSubtitle')}
              </p>
              <button
                type="button"
                onClick={handleSetup}
                disabled={isCreating}
                className="w-full min-h-[72px] px-5 rounded-2xl bg-pine hover:bg-pine-strong text-white text-[22px] font-bold flex items-center justify-center gap-2.5 shadow-btn cursor-pointer active:scale-[0.99] transition-all"
              >
                <PlusCircle className="w-6 h-6 shrink-0" />
                <span>{tSimple(lang, 'setupButton')}</span>
              </button>
            </div>
          ) : (
            <>
              <div className="text-[38px] sm:text-[42px] leading-tight font-mono font-extrabold text-ink tracking-tight break-words">
                {isPrivacyMode
                  ? '₹ ••••'
                  : formatCurrency(cashAccount.balance, cashAccount.currency, numberFormat)}
              </div>

              {activeVault && (
                <WeeklyEnvelopeBar
                  vaultId={activeVault.id}
                  account={cashAccount}
                  transactions={transactions}
                  numberFormat={numberFormat}
                  largeText
                  labels={{
                    setBudget: tSimple(lang, 'setWeeklyBudget'),
                    editBudget: tSimple(lang, 'editWeeklyBudget'),
                    budgetPrompt: tSimple(lang, 'budgetPrompt'),
                    save: tSimple(lang, 'save'),
                    shareSummary: tSimple(lang, 'shareSummary'),
                    sharedToast: tSimple(lang, 'sharedToast'),
                    formatLeftLine: (left, days) =>
                      tSimple(lang, 'weeklyLeft', { left, days }),
                    formatOverLine: (over, days) =>
                      tSimple(lang, 'weeklyOver', { over, days }),
                  }}
                />
              )}
            </>
          )}
        </div>

        {/* 3 Large Primary Buttons (>= 72px height, >= 22px font) */}
        {cashAccount && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setQuickAddMode('expense')}
              className="w-full min-h-[72px] px-5 rounded-2xl bg-card border-2 border-line hover:border-pine text-ink text-[22px] font-bold flex items-center justify-between shadow-card cursor-pointer active:scale-[0.99] transition-all"
            >
              <span>{tSimple(lang, 'expenseBtn')}</span>
              <ArrowUpRight className="w-7 h-7 text-flare-text shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setQuickAddMode('income')}
              className="w-full min-h-[72px] px-5 rounded-2xl bg-card border-2 border-line hover:border-pine text-ink text-[22px] font-bold flex items-center justify-between shadow-card cursor-pointer active:scale-[0.99] transition-all"
            >
              <span>{tSimple(lang, 'incomeBtn')}</span>
              <ArrowDownLeft className="w-7 h-7 text-pine-text shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setIsCountOpen(true)}
              className="w-full min-h-[72px] px-5 rounded-2xl bg-pine hover:bg-pine-strong text-white text-[22px] font-bold flex items-center justify-between shadow-btn cursor-pointer active:scale-[0.99] transition-all"
            >
              <span>{tSimple(lang, 'countBtn')}</span>
              <Calculator className="w-7 h-7 shrink-0" />
            </button>

            {activeVault && (
              <div className="rounded-3xl border border-line bg-card p-4 sm:p-5 shadow-card">
                <PresetChips
                  vaultId={activeVault.id}
                  account={cashAccount}
                  numberFormat={numberFormat}
                  largeText
                  lang={lang}
                  labels={{
                    title: tSimple(lang, 'presetsTitle'),
                    edit: tSimple(lang, 'editPresets'),
                    addPreset: tSimple(lang, 'addPreset'),
                    presetName: tSimple(lang, 'presetName'),
                    presetAmount: tSimple(lang, 'presetAmount'),
                    save: tSimple(lang, 'save'),
                    cancel: tSimple(lang, 'cancel'),
                  }}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Footer: One-tap Backup & Switch back to full app */}
      <footer className="pt-2 pb-4 flex flex-col items-center gap-4">
        <SimpleBackupButton
          labels={{
            backupNow: tSimple(lang, 'backupNow'),
            backupReady: tSimple(lang, 'backupReady'),
            lastBackupNever: tSimple(lang, 'lastBackupNever'),
            lastBackupToday: tSimple(lang, 'lastBackupToday'),
            formatLastBackupDays: (days) => tSimple(lang, 'lastBackupDays', { days }),
            backupReminderOld: tSimple(lang, 'backupReminderOld'),
          }}
        />
        <button
          type="button"
          onClick={() => setLens('essentials')}
          className="min-h-[48px] px-4 rounded-xl text-lg font-semibold text-muted hover:text-ink underline underline-offset-4 cursor-pointer"
        >
          {tSimple(lang, 'fullAppLink')}
        </button>
      </footer>

      {cashAccount && isCountOpen && (
        <CountCashSheet
          isOpen={isCountOpen}
          onClose={() => setIsCountOpen(false)}
          account={cashAccount}
          labels={{
            title: tSimple(lang, 'countTitle'),
            expectedLabel: tSimple(lang, 'expectedLabel'),
            countedLabel: tSimple(lang, 'countedLabel'),
            spentPrefix: tSimple(lang, 'spentPrefix'),
            correctionPrefix: tSimple(lang, 'correctionPrefix'),
            equalHint: tSimple(lang, 'equalHint'),
            negativeError: tSimple(lang, 'negativeError'),
            saveLabel: tSimple(lang, 'save'),
            cancelLabel: tSimple(lang, 'cancel'),
          }}
        />
      )}

      {cashAccount && quickAddMode && (
        <QuickAddModal
          isOpen={Boolean(quickAddMode)}
          onClose={() => setQuickAddMode(null)}
          initialType={quickAddMode}
          initialAccountId={cashAccount.id}
        />
      )}
    </div>
  );
};
