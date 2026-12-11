import type { PlannedExpense, SavingsGoal, Transaction } from '../types';

export interface EntityDependencyReport {
  transactionCount: number;
  planCount: number;
  goalCount: number;
  total: number;
}

export function getAccountDependencies(
  accountId: string,
  transactions: Transaction[],
  plannedExpenses: PlannedExpense[],
  goals: SavingsGoal[]
): EntityDependencyReport {
  const transactionCount = transactions.filter(
    (t) => t.accountId === accountId || t.toAccountId === accountId
  ).length;
  const planCount = plannedExpenses.filter((p) => p.accountId === accountId).length;
  const goalCount = goals.filter((g) => g.linkedAccountId === accountId).length;
  return {
    transactionCount,
    planCount,
    goalCount,
    total: transactionCount + planCount + goalCount,
  };
}

export function getCategoryDependencies(
  categoryId: string,
  transactions: Transaction[],
  plannedExpenses: PlannedExpense[]
): { transactionCount: number; planCount: number; total: number } {
  const transactionCount = transactions.filter(
    (t) => t.categoryId === categoryId || t.splits?.some((s) => s.categoryId === categoryId)
  ).length;
  const planCount = plannedExpenses.filter((p) => p.categoryId === categoryId).length;
  return { transactionCount, planCount, total: transactionCount + planCount };
}
