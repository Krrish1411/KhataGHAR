import type { Account, Category, CurrencyCode } from '../types';
import { round2 } from './fx';

export type ReconcileSpendResult =
  | { kind: 'spent'; amount: number }
  | { kind: 'added'; amount: number }
  | { kind: 'equal'; amount: 0 }
  | { kind: 'invalid'; amount: 0 };

/**
 * Returns the first household cash account (`type === 'cash'` and `tag === 'household'`).
 */
export function findHouseholdCashAccount(accounts: Account[]): Account | undefined {
  return accounts.find((acc) => acc.type === 'cash' && acc.tag === 'household');
}

/**
 * Builds input for creating the one-tap "Ghar ka Cash" account via VaultContext.addAccount.
 */
export function buildHouseholdCashAccountInput(
  currency: CurrencyCode
): Omit<Account, 'id' | 'vaultId' | 'updatedAt'> {
  return {
    name: 'Household Cash',
    type: 'cash',
    tag: 'household',
    currency,
    balance: 0,
    isVisibleOnDashboard: true,
  };
}

/**
 * Computes spend or positive cash correction when counting physical household cash.
 * Rejects negative or non-finite counted balances.
 */
export function reconcileSpend(
  previousBalance: number,
  countedBalance: number
): ReconcileSpendResult {
  if (
    !Number.isFinite(previousBalance) ||
    !Number.isFinite(countedBalance) ||
    countedBalance < 0
  ) {
    return { kind: 'invalid', amount: 0 };
  }

  const diff = round2(previousBalance - countedBalance);
  if (diff === 0) {
    return { kind: 'equal', amount: 0 };
  }
  if (diff > 0) {
    return { kind: 'spent', amount: diff };
  }
  return { kind: 'added', amount: round2(Math.abs(diff)) };
}

/**
 * Finds an existing non-hidden expense category matching "Groceries" (case-insensitive).
 */
export function findGroceriesCategoryId(categories: Category[]): string | undefined {
  const match = categories.find(
    (cat) =>
      cat.type === 'expense' &&
      !cat.hidden &&
      cat.name.toLowerCase().includes('grocer')
  );
  return match?.id;
}
