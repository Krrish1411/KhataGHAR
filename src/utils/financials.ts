import type {
  Account,
  Transaction,
  PeopleLedgerEntry,
  Budget,
  Liability,
  Asset,
  SavingsGoal,
  PlannedExpense,
  Category,
} from '../types';
import { computeMoneySummary, type DerivedFinancials, type SpendableBreakdown } from '../domain/moneyEngine';

export type { DerivedFinancials, SpendableBreakdown };

/**
 * Backward-compatible wrapper delegating to the unified `src/domain/moneyEngine.ts`.
 */
export function computeDerivedFinancials(
  accounts: Account[],
  transactions: Transaction[],
  peopleLedger: PeopleLedgerEntry[],
  budgets: Budget[],
  assets: Asset[] = [],
  liabilities: Liability[] = [],
  goals: SavingsGoal[] = [],
  plannedExpenses: PlannedExpense[] = [],
  categories: Category[] = [],
  baseCurrency: string = 'INR',
  exchangeRates: Record<string, number> = {}
): DerivedFinancials {
  return computeMoneySummary({
    accounts,
    transactions,
    peopleLedger,
    budgets,
    assets,
    liabilities,
    goals,
    plannedExpenses,
    categories,
    baseCurrency,
    exchangeRates,
  });
}
