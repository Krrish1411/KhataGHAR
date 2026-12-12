import type { Transaction } from '../types';
import { round2 } from './fx';

export interface WeeklyEnvelopeResult {
  spent: number;
  left: number;
  pctUsed: number;
  daysLeft: number;
}

const BUDGET_KEY_PREFIX = 'growledger_household_weekly_budget_';

function parseISODateLocal(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

function toISODateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns the Monday..Sunday boundary for `today` and computes weekly household cash spend.
 * Week starts on Monday (dayOffset 0) and ends on Sunday (dayOffset 6).
 */
export function weeklyEnvelope(
  transactions: Transaction[],
  accountId: string,
  budget: number,
  today: Date | string = new Date()
): WeeklyEnvelopeResult {
  const todayDate = typeof today === 'string' ? parseISODateLocal(today) : new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const todayISO = toISODateLocal(todayDate);

  // Convert JS Sun=0..Sat=6 into Mon=0..Sun=6
  const dayOffset = (todayDate.getDay() + 6) % 7;
  const mondayDate = new Date(todayDate);
  mondayDate.setDate(todayDate.getDate() - dayOffset);
  const mondayISO = toISODateLocal(mondayDate);
  const daysLeft = 6 - dayOffset;

  const spent = round2(
    transactions.reduce((sum, tx) => {
      if (tx.type !== 'expense') return sum;
      if (tx.accountId !== accountId) return sum;
      if (tx.date < mondayISO || tx.date > todayISO) return sum;
      return sum + (Number.isFinite(tx.amount) ? tx.amount : 0);
    }, 0)
  );

  if (!Number.isFinite(budget) || budget <= 0) {
    return { spent, left: 0, pctUsed: 0, daysLeft };
  }

  const cleanBudget = round2(budget);
  const left = round2(cleanBudget - spent);
  const pctUsed = round2((spent / cleanBudget) * 100);

  return { spent, left, pctUsed, daysLeft };
}

export function getWeeklyHouseholdBudget(vaultId: string): number {
  if (typeof localStorage === 'undefined' || !vaultId) return 0;
  try {
    const raw = localStorage.getItem(`${BUDGET_KEY_PREFIX}${vaultId}`);
    if (!raw) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? round2(parsed) : 0;
  } catch {
    return 0;
  }
}

export function setWeeklyHouseholdBudget(vaultId: string, amount: number): void {
  if (typeof localStorage === 'undefined' || !vaultId) return;
  try {
    const clean = Number.isFinite(amount) && amount > 0 ? round2(amount) : 0;
    localStorage.setItem(`${BUDGET_KEY_PREFIX}${vaultId}`, String(clean));
  } catch {
    // ignore storage errors
  }
}
