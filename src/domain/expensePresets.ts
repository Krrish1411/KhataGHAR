import type { Category, Transaction } from '../types';
import { round2 } from './fx';

export interface ExpensePreset {
  label: string;
  amount: number;
  categoryId?: string;
  accountId?: string;
}

const EXPENSE_PRESETS_KEY_PREFIX = 'growledger_expense_presets_';
export const MAX_EXPENSE_PRESETS = 12;

export const DEFAULT_EXPENSE_PRESETS: Array<ExpensePreset & { categoryKeywords: string[] }> = [
  { label: 'Groceries', amount: 300, categoryKeywords: ['grocer'] },
  { label: 'Tea / Coffee', amount: 40, categoryKeywords: ['dining', 'food', 'cafe'] },
  { label: 'Bus / Metro', amount: 50, categoryKeywords: ['transport', 'commute', 'fuel'] },
  { label: 'Lunch / Snacks', amount: 150, categoryKeywords: ['dining', 'food'] },
  { label: 'Fruits & Milk', amount: 100, categoryKeywords: ['grocer', 'food'] },
  { label: 'Mobile / WiFi', amount: 299, categoryKeywords: ['utilit', 'bill', 'recharge'] },
];

function matchCategoryId(categories: Category[], keywords: string[]): string | undefined {
  for (const kw of keywords) {
    const hit = categories.find(
      (c) => c.type === 'expense' && !c.hidden && c.name.toLowerCase().includes(kw)
    );
    if (hit) return hit.id;
  }
  return undefined;
}

export function getDefaultExpensePresets(categories: Category[] = []): ExpensePreset[] {
  return DEFAULT_EXPENSE_PRESETS.map((item) => ({
    label: item.label,
    amount: item.amount,
    categoryId: matchCategoryId(categories, item.categoryKeywords),
  }));
}

/**
 * Derives top frequent expense presets from past transactions, ordered by frequency then recency.
 * Automatically fills remaining slots (up to `maxCount`) with starter defaults (including Groceries)
 * so new or low-history vaults always have ready-to-use expense buttons.
 */
export function deriveFrequentExpensePresets(
  transactions: Transaction[],
  categories: Category[],
  maxCount: number = 6
): ExpensePreset[] {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const buckets = new Map<
    string,
    {
      label: string;
      amount: number;
      categoryId?: string;
      accountId?: string;
      count: number;
      latestDate: string;
    }
  >();

  for (const tx of transactions) {
    if (tx.type !== 'expense' || !Number.isFinite(tx.amount) || tx.amount <= 0) continue;
    const rawLabel = (tx.note || '').trim() || (tx.categoryId ? catMap.get(tx.categoryId) || '' : '');
    if (!rawLabel) continue;
    const cleanAmt = round2(tx.amount);
    const key = `${rawLabel.toLowerCase()}__${cleanAmt}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      if (tx.date > existing.latestDate) {
        existing.latestDate = tx.date;
        existing.categoryId = tx.categoryId;
        existing.accountId = tx.accountId;
      }
    } else {
      buckets.set(key, {
        label: rawLabel,
        amount: cleanAmt,
        categoryId: tx.categoryId,
        accountId: tx.accountId,
        count: 1,
        latestDate: tx.date || '',
      });
    }
  }

  const ranked = [...buckets.values()].sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return b.latestDate.localeCompare(a.latestDate);
  });

  const combined: ExpensePreset[] = ranked.slice(0, maxCount).map((item) => ({
    label: item.label,
    amount: item.amount,
    categoryId: item.categoryId,
    accountId: item.accountId,
  }));

  if (combined.length < maxCount) {
    const seenLabels = new Set(combined.map((p) => p.label.toLowerCase()));
    for (const def of getDefaultExpensePresets(categories)) {
      if (combined.length >= maxCount) break;
      if (!seenLabels.has(def.label.toLowerCase())) {
        combined.push(def);
        seenLabels.add(def.label.toLowerCase());
      }
    }
  }

  return combined;
}

/**
 * Returns `null` when user has not customized presets yet (so auto-frequent mode applies).
 */
export function loadCustomExpensePresets(vaultId: string): ExpensePreset[] | null {
  if (typeof localStorage === 'undefined' || !vaultId) return null;
  try {
    const raw = localStorage.getItem(`${EXPENSE_PRESETS_KEY_PREFIX}${vaultId}`);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed
      .filter(
        (p): p is ExpensePreset =>
          Boolean(p) &&
          typeof p.label === 'string' &&
          p.label.trim().length > 0 &&
          typeof p.amount === 'number' &&
          Number.isFinite(p.amount) &&
          p.amount > 0
      )
      .slice(0, MAX_EXPENSE_PRESETS)
      .map((p) => ({
        label: p.label.trim(),
        amount: round2(p.amount),
        categoryId: typeof p.categoryId === 'string' ? p.categoryId : undefined,
        accountId: typeof p.accountId === 'string' ? p.accountId : undefined,
      }));
  } catch {
    return null;
  }
}

export function saveCustomExpensePresets(vaultId: string, presets: ExpensePreset[] | null): void {
  if (typeof localStorage === 'undefined' || !vaultId) return;
  try {
    if (presets === null) {
      localStorage.removeItem(`${EXPENSE_PRESETS_KEY_PREFIX}${vaultId}`);
    } else {
      localStorage.setItem(
        `${EXPENSE_PRESETS_KEY_PREFIX}${vaultId}`,
        JSON.stringify(presets.slice(0, MAX_EXPENSE_PRESETS))
      );
    }
  } catch {
    // ignore storage errors
  }
}
