import type { Transaction, RecurringFrequency } from '../types';
import { generateUUID } from '../services/storage';

function addFrequency(isoDate: string, freq: RecurringFrequency): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  if (freq === 'daily') {
    dt.setDate(dt.getDate() + 1);
  } else if (freq === 'weekly') {
    dt.setDate(dt.getDate() + 7);
  } else if (freq === 'monthly') {
    const targetMonth = dt.getMonth() + 1;
    dt.setMonth(targetMonth);
    if (dt.getMonth() !== targetMonth % 12) {
      dt.setDate(0);
    }
  } else if (freq === 'quarterly') {
    dt.setMonth(dt.getMonth() + 3);
  } else if (freq === 'yearly') {
    dt.setFullYear(dt.getFullYear() + 1);
  }
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export interface RecurringGenerationResult {
  newTransactions: Transaction[];
  updatedTemplates: Transaction[];
}

/**
 * Pure domain function: generates due recurring occurrences up to `todayISO`
 * using `lastGeneratedDate` on each recurring template so reloads never duplicate.
 */
export function generateDueRecurringTransactions(
  transactions: Transaction[],
  todayISO: string
): RecurringGenerationResult {
  const newTransactions: Transaction[] = [];
  const updatedTemplates: Transaction[] = [];
  const nowISO = new Date().toISOString();

  for (const tx of transactions) {
    if (!tx.isRecurring || !tx.recurringFrequency) continue;
    if (tx.tags?.includes('recurring-auto')) continue;

    let cursor = tx.lastGeneratedDate || tx.date;
    let latestGenerated = tx.lastGeneratedDate;
    let nextDue = addFrequency(cursor, tx.recurringFrequency);

    let guard = 0;
    while (nextDue <= todayISO && guard < 120) {
      guard++;
      newTransactions.push({
        ...tx,
        id: generateUUID(),
        date: nextDue,
        isRecurring: false,
        recurringFrequency: undefined,
        lastGeneratedDate: undefined,
        tags: [...(tx.tags || []), 'recurring-auto'],
        updatedAt: nowISO,
      });
      latestGenerated = nextDue;
      cursor = nextDue;
      nextDue = addFrequency(cursor, tx.recurringFrequency);
    }

    if (latestGenerated && latestGenerated !== tx.lastGeneratedDate) {
      updatedTemplates.push({
        ...tx,
        lastGeneratedDate: latestGenerated,
        updatedAt: nowISO,
      });
    }
  }

  return { newTransactions, updatedTemplates };
}
