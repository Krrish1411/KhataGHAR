import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { useVault } from '../../context/VaultContext';
import { useToast } from '../../ui/Toast';
import { formatCurrency } from '../../utils/formatters';
import { formatDateISO } from '../../utils/dates';
import { findGroceriesCategoryId, reconcileSpend } from '../../domain/householdCash';
import { round2 } from '../../domain/fx';
import { generateUUID } from '../../services/storage';
import type { Account, TransactionSplit } from '../../types';
import { Banknote, Split, Plus, Trash2 } from 'lucide-react';

interface CountCashSheetProps {
  isOpen: boolean;
  onClose: () => void;
  account: Account;
  labels?: {
    title?: string;
    expectedLabel?: string;
    countedLabel?: string;
    saveLabel?: string;
    cancelLabel?: string;
    spentPrefix?: string;
    correctionPrefix?: string;
    equalHint?: string;
    negativeError?: string;
  };
}

interface DraftSplitRow {
  id: string;
  categoryId: string;
  amount: string;
}

const KEYPAD_KEYS = ['1', '2', '3', '⌫', '4', '5', '6', 'C', '7', '8', '9', '.', '0', '00'];

export const CountCashSheet: React.FC<CountCashSheetProps> = ({
  isOpen,
  onClose,
  account,
  labels,
}) => {
  const { activeVault, categories, addTransaction, deleteTransaction } = useVault();
  const { toast } = useToast();

  const [countedText, setCountedText] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showSplit, setShowSplit] = useState(false);
  const [splitRows, setSplitRows] = useState<DraftSplitRow[]>([]);

  const numberFormat = activeVault?.numberFormat || 'indian';
  const defaultGroceriesCatId = useMemo(
    () => findGroceriesCategoryId(categories),
    [categories]
  );

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense' && !c.parentId && !c.hidden),
    [categories]
  );

  useEffect(() => {
    if (!isOpen) return;
    setCountedText('');
    setError('');
    setIsSaving(false);
    setShowSplit(false);
    setSplitRows([]);
  }, [isOpen]);

  const parsedCounted = useMemo(() => {
    const trimmed = countedText.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('-')) return -1;
    const num = Number(trimmed);
    return Number.isFinite(num) ? num : NaN;
  }, [countedText]);

  const reconcile = useMemo(() => {
    if (parsedCounted === null) return null;
    return reconcileSpend(account.balance, parsedCounted);
  }, [account.balance, parsedCounted]);

  const handleKeypadPress = (key: string) => {
    setError('');
    if (key === 'C') {
      setCountedText('');
      return;
    }
    if (key === '⌫') {
      setCountedText((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '.' && countedText.includes('.')) return;
    setCountedText((prev) => (prev === '0' && key !== '.' ? key : prev + key));
  };

  const handleToggleSplit = () => {
    if (showSplit) {
      setShowSplit(false);
      return;
    }
    const initialCat = defaultGroceriesCatId || expenseCategories[0]?.id || '';
    const defaultAmt = reconcile && reconcile.kind === 'spent' ? String(reconcile.amount) : '';
    setSplitRows([{ id: generateUUID(), categoryId: initialCat, amount: defaultAmt }]);
    setShowSplit(true);
  };

  const handleAddSplitRow = () => {
    const fallbackCat = expenseCategories[0]?.id || '';
    setSplitRows((prev) => [...prev, { id: generateUUID(), categoryId: fallbackCat, amount: '' }]);
  };

  const handleRemoveSplitRow = (id: string) => {
    setSplitRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (parsedCounted === null || Number.isNaN(parsedCounted) || parsedCounted < 0) {
      setError(labels?.negativeError || 'Please enter a valid cash amount (0 or higher).');
      return;
    }

    const result = reconcileSpend(account.balance, parsedCounted);
    if (result.kind === 'invalid') {
      setError(labels?.negativeError || 'Counted cash cannot be negative.');
      return;
    }
    if (result.kind === 'equal') {
      toast({ message: labels?.equalHint || 'Cash balance already matches.' });
      onClose();
      return;
    }

    let builtSplits: TransactionSplit[] | undefined;
    let primaryCategoryId = defaultGroceriesCatId;

    if (result.kind === 'spent' && showSplit && splitRows.length > 0) {
      const validRows = splitRows
        .map((r) => ({
          id: r.id,
          categoryId: r.categoryId || undefined,
          amount: round2(Number(r.amount) || 0),
        }))
        .filter((r) => r.amount > 0);

      const splitSum = round2(validRows.reduce((s, r) => s + r.amount, 0));
      if (validRows.length === 0) {
        setError('Enter at least one positive split amount or turn off Split.');
        return;
      }
      if (splitSum > result.amount) {
        setError(
          `Split total (${formatCurrency(splitSum, account.currency, numberFormat)}) exceeds spent (${formatCurrency(result.amount, account.currency, numberFormat)}).`
        );
        return;
      }
      const remainder = round2(result.amount - splitSum);
      if (remainder > 0) {
        validRows.push({
          id: generateUUID(),
          categoryId: defaultGroceriesCatId || validRows[0].categoryId,
          amount: remainder,
        });
      }
      builtSplits = validRows;
      primaryCategoryId = validRows[0]?.categoryId;
    }

    setIsSaving(true);
    try {
      const todayISO = formatDateISO(new Date());
      const isSpent = result.kind === 'spent';
      const created = await addTransaction({
        date: todayISO,
        amount: result.amount,
        type: isSpent ? 'expense' : 'income',
        currency: account.currency,
        accountId: account.id,
        categoryId: isSpent ? primaryCategoryId : undefined,
        splits: builtSplits,
        note: isSpent ? 'Ghar ka kharcha (cash count)' : 'Cash correction',
      });

      const formattedAmt = formatCurrency(result.amount, account.currency, numberFormat);
      toast({
        message: isSpent ? `Saved ${formattedAmt} kharcha` : `Saved ${formattedAmt} cash correction`,
        action: {
          label: 'Undo',
          onClick: async () => {
            await deleteTransaction(created.id);
          },
        },
      });
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not save cash count.';
      setError(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="sm"
      title={
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-pine-soft text-pine-text flex items-center justify-center shrink-0">
            <Banknote className="w-5 h-5" />
          </div>
          <span>{labels?.title || 'Kitna bacha?'}</span>
        </div>
      }
      description={`${labels?.expectedLabel || 'App ke hisaab se:'} ${formatCurrency(
        account.balance,
        account.currency,
        numberFormat
      )}`}
    >
      <form onSubmit={handleSave} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-flare-soft border border-flare/30 text-flare-text text-sm font-medium">
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="counted-cash-input"
            className="block text-sm font-bold text-muted mb-1.5"
          >
            {labels?.countedLabel || 'Abhi haath me kitna cash bacha hai?'}
          </label>
          <input
            id="counted-cash-input"
            type="text"
            inputMode="decimal"
            value={countedText}
            onChange={(e) => {
              const cleaned = e.target.value.replace(/[^0-9.]/g, '');
              setError('');
              setCountedText(cleaned);
            }}
            placeholder="0"
            autoFocus
            className="w-full min-h-[56px] px-4 py-3 rounded-2xl bg-moss border border-line text-3xl font-mono font-bold text-ink text-right focus:outline-none focus:border-pine"
          />
        </div>

        {/* Live Difference Preview */}
        {reconcile && reconcile.kind !== 'invalid' && (
          <div
            className={`p-3 rounded-xl border text-sm font-semibold flex items-center justify-between gap-2 ${
              reconcile.kind === 'spent'
                ? 'bg-pine-soft border-pine/30 text-pine-text'
                : reconcile.kind === 'added'
                ? 'bg-mari-soft border-mari/30 text-mari-text'
                : 'bg-card2 border-line text-muted'
            }`}
          >
            <span>
              {reconcile.kind === 'spent'
                ? labels?.spentPrefix || 'Aaj ka kharcha:'
                : reconcile.kind === 'added'
                ? labels?.correctionPrefix || 'Extra cash mila:'
                : labels?.equalHint || 'Hisab bilkul barabar hai'}
            </span>
            {reconcile.kind !== 'equal' && (
              <span className="font-mono font-bold text-base">
                {formatCurrency(reconcile.amount, account.currency, numberFormat)}
              </span>
            )}
          </div>
        )}

        {/* Optional Category Split when expense > 0 */}
        {reconcile?.kind === 'spent' && expenseCategories.length > 0 && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleToggleSplit}
              className="min-h-[48px] w-full px-3 py-2 rounded-xl border border-line bg-card2 hover:border-pine text-sm font-semibold text-ink flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Split className="w-4 h-4 text-pine-text" />
              <span>{showSplit ? 'Save as single Groceries entry' : 'Optional: Split by category'}</span>
            </button>

            {showSplit && (
              <div className="p-3 rounded-xl bg-moss border border-line space-y-2">
                {splitRows.map((row) => (
                  <div key={row.id} className="flex items-center gap-2">
                    <select
                      value={row.categoryId}
                      onChange={(e) =>
                        setSplitRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, categoryId: e.target.value } : r))
                        )
                      }
                      className="flex-1 min-h-[48px] px-2.5 rounded-xl border border-line bg-card text-sm text-ink"
                      aria-label="Split category"
                    >
                      {expenseCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={row.amount}
                      onChange={(e) =>
                        setSplitRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, amount: e.target.value } : r))
                        )
                      }
                      placeholder="₹"
                      className="w-24 min-h-[48px] px-2.5 rounded-xl border border-line bg-card text-sm font-mono text-ink text-right"
                      aria-label="Split amount"
                    />
                    {splitRows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSplitRow(row.id)}
                        className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-xl border border-line bg-card text-muted hover:text-flare-text cursor-pointer"
                        aria-label="Remove split row"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={handleAddSplitRow}
                  className="min-h-[48px] w-full rounded-xl border border-dashed border-line text-sm font-semibold text-pine-text flex items-center justify-center gap-1.5 cursor-pointer hover:bg-card2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add category</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Numeric Keypad (same pattern as QuickAddModal) */}
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Cash count numeric keypad">
          {KEYPAD_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => handleKeypadPress(key)}
              className={`min-h-[48px] rounded-xl border border-line text-lg font-mono font-bold transition-all cursor-pointer active:scale-95 ${
                key === '⌫' || key === 'C'
                  ? 'bg-moss text-muted hover:text-ink hover:bg-card2'
                  : 'bg-card text-ink hover:border-pine/50 hover:bg-moss/60'
              } ${key === '0' ? 'col-span-2' : ''}`}
            >
              {key}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="flex-1 min-h-[48px]"
            disabled={isSaving}
          >
            {labels?.cancelLabel || 'Cancel'}
          </Button>
          <Button
            type="submit"
            variant="primary"
            className="flex-1 min-h-[48px] text-base font-bold"
            disabled={isSaving || parsedCounted === null}
          >
            {isSaving ? 'Saving…' : labels?.saveLabel || 'Save'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
