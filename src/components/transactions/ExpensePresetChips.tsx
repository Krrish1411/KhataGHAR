import React, { useMemo, useRef, useState } from 'react';
import type { Category, CurrencyCode, Transaction } from '../../types';
import {
  deriveFrequentExpensePresets,
  loadCustomExpensePresets,
  MAX_EXPENSE_PRESETS,
  saveCustomExpensePresets,
  type ExpensePreset,
} from '../../domain/expensePresets';
import { formatCurrency } from '../../utils/formatters';
import { round2 } from '../../domain/fx';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { ArrowDown, ArrowUp, Pencil, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';

interface ExpensePresetChipsProps {
  vaultId: string;
  transactions: Transaction[];
  categories: Category[];
  currency: CurrencyCode;
  numberFormat?: 'indian' | 'international';
  onSelectPreset: (preset: ExpensePreset) => void;
}

export const ExpensePresetChips: React.FC<ExpensePresetChipsProps> = ({
  vaultId,
  transactions,
  categories,
  currency,
  numberFormat = 'indian',
  onSelectPreset,
}) => {
  const [customPresets, setCustomPresets] = useState<ExpensePreset[] | null>(() =>
    loadCustomExpensePresets(vaultId)
  );
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [draftPresets, setDraftPresets] = useState<ExpensePreset[]>([]);
  const [editError, setEditError] = useState('');

  const longPressTimerRef = useRef<number | null>(null);
  const didLongPressRef = useRef(false);

  const frequentPresets = useMemo(
    () => deriveFrequentExpensePresets(transactions, categories, 6),
    [transactions, categories]
  );

  const activePresets = customPresets !== null ? customPresets : frequentPresets;

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense' && !c.parentId && !c.hidden),
    [categories]
  );

  const openEditor = () => {
    setDraftPresets(activePresets.map((p) => ({ ...p })));
    setEditError('');
    setIsEditOpen(true);
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handlePointerDown = () => {
    didLongPressRef.current = false;
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      didLongPressRef.current = true;
      openEditor();
    }, 500);
  };

  const handleChipClick = (preset: ExpensePreset) => {
    if (didLongPressRef.current) {
      didLongPressRef.current = false;
      return;
    }
    onSelectPreset(preset);
  };

  const handleMove = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftPresets.length) return;
    setDraftPresets((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleAddRow = () => {
    if (draftPresets.length >= MAX_EXPENSE_PRESETS) return;
    setDraftPresets((prev) => [...prev, { label: '', amount: 100 }]);
  };

  const handlePullFrequent = () => {
    setDraftPresets(frequentPresets.map((p) => ({ ...p })));
    setEditError('');
  };

  const handleResetAuto = () => {
    saveCustomExpensePresets(vaultId, null);
    setCustomPresets(null);
    setIsEditOpen(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftPresets
      .map((p) => ({
        label: p.label.trim(),
        amount: round2(Number(p.amount) || 0),
        categoryId: p.categoryId || undefined,
        accountId: p.accountId || undefined,
      }))
      .filter((p) => p.label.length > 0 || p.amount > 0);

    for (const p of cleaned) {
      if (!p.label) {
        setEditError('Please enter a label for every preset.');
        return;
      }
      if (!Number.isFinite(p.amount) || p.amount <= 0) {
        setEditError(`Enter a valid positive amount for "${p.label}".`);
        return;
      }
    }

    const bounded = cleaned.slice(0, MAX_EXPENSE_PRESETS);
    saveCustomExpensePresets(vaultId, bounded);
    setCustomPresets(bounded);
    setIsEditOpen(false);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-pine-text" />
          <span>{customPresets !== null ? 'Expense Presets' : 'Frequent Expenses'}</span>
        </span>
        <button
          type="button"
          onClick={openEditor}
          className="px-2 py-1 rounded-lg text-xs font-semibold text-pine-text hover:bg-moss flex items-center gap-1 cursor-pointer"
        >
          <Pencil className="w-3 h-3" />
          <span>Edit / Reorder</span>
        </button>
      </div>

      {activePresets.length === 0 ? (
        <button
          type="button"
          onClick={openEditor}
          className="w-full py-2 px-3 rounded-xl border border-dashed border-line text-xs font-semibold text-muted hover:text-ink hover:border-pine cursor-pointer"
        >
          + Add expense presets
        </button>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {activePresets.map((preset, idx) => (
            <button
              key={`${preset.label}-${idx}`}
              type="button"
              onPointerDown={handlePointerDown}
              onPointerUp={clearLongPress}
              onPointerLeave={clearLongPress}
              onPointerCancel={clearLongPress}
              onContextMenu={(e) => {
                e.preventDefault();
                openEditor();
              }}
              onClick={() => handleChipClick(preset)}
              className="px-2.5 py-1.5 rounded-xl border border-line bg-card2 hover:border-pine hover:bg-pine-soft/40 text-xs font-semibold text-ink flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all select-none"
              title="Tap to fill expense, hold to edit or reorder"
            >
              <span className="truncate max-w-[140px]">{preset.label}</span>
              <span className="font-mono font-bold text-pine-text">
                {formatCurrency(preset.amount, currency, numberFormat)}
              </span>
            </button>
          ))}
        </div>
      )}

      {isEditOpen && (
        <Modal
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          maxWidth="md"
          title="Expense Presets (Add, Edit & Reorder)"
          description="Built from your frequent expenses or customized. Tap a chip in Quick Add to fill amount, category, and note."
        >
          <form onSubmit={handleSave} className="space-y-3">
            {editError && (
              <div className="p-2.5 rounded-xl bg-flare-soft border border-flare/30 text-flare-text text-xs font-medium">
                {editError}
              </div>
            )}

            <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1 custom-scrollbar">
              {draftPresets.map((item, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-2xl bg-moss border border-line space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) =>
                        setDraftPresets((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, label: e.target.value } : p))
                        )
                      }
                      placeholder="Expense label (e.g. Chai)"
                      className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl border border-line bg-card text-sm text-ink"
                    />
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={item.amount || ''}
                      onChange={(e) =>
                        setDraftPresets((prev) =>
                          prev.map((p, i) =>
                            i === idx ? { ...p, amount: Number(e.target.value) } : p
                          )
                        )
                      }
                      placeholder="₹"
                      className="w-24 min-h-[44px] px-3 rounded-xl border border-line bg-card text-sm font-mono font-bold text-ink text-right"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={item.categoryId || ''}
                      onChange={(e) =>
                        setDraftPresets((prev) =>
                          prev.map((p, i) =>
                            i === idx ? { ...p, categoryId: e.target.value || undefined } : p
                          )
                        )
                      }
                      className="flex-1 min-w-0 min-h-[44px] px-2.5 rounded-xl border border-line bg-card text-xs text-ink"
                      aria-label="Preset category"
                    >
                      <option value="">Any / Auto Category</option>
                      {expenseCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMove(idx, -1)}
                        className="min-w-[44px] min-h-[44px] rounded-xl border border-line bg-card text-muted hover:text-ink disabled:opacity-30 flex items-center justify-center cursor-pointer"
                        aria-label="Move preset up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draftPresets.length - 1}
                        onClick={() => handleMove(idx, 1)}
                        className="min-w-[44px] min-h-[44px] rounded-xl border border-line bg-card text-muted hover:text-ink disabled:opacity-30 flex items-center justify-center cursor-pointer"
                        aria-label="Move preset down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftPresets((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="min-w-[44px] min-h-[44px] rounded-xl border border-line bg-card text-muted hover:text-flare-text flex items-center justify-center cursor-pointer"
                        aria-label="Delete preset"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <button
                type="button"
                disabled={draftPresets.length >= MAX_EXPENSE_PRESETS}
                onClick={handleAddRow}
                className="min-h-[44px] px-3 rounded-xl border border-dashed border-line text-xs font-bold text-pine-text hover:bg-moss disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  Add preset ({draftPresets.length}/{MAX_EXPENSE_PRESETS})
                </span>
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePullFrequent}
                  className="min-h-[44px] px-2.5 rounded-xl text-xs font-semibold text-pine-text hover:bg-moss flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Load Frequent</span>
                </button>
                {customPresets !== null && (
                  <button
                    type="button"
                    onClick={handleResetAuto}
                    className="min-h-[44px] px-2.5 rounded-xl text-xs font-semibold text-muted hover:text-ink flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Auto</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-line">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsEditOpen(false)}
                className="flex-1 min-h-[44px]"
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" className="flex-1 min-h-[44px]">
                Save Presets
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
