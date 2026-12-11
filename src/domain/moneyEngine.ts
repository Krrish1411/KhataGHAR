import type {
  Account,
  Transaction,
  PeopleLedgerEntry,
  Budget,
  Asset,
  Liability,
  SavingsGoal,
  PlannedExpense,
  Category,
} from '../types';
import { convertToBase, round2 } from './fx';

export interface MoneyEngineInput {
  accounts: Account[];
  transactions: Transaction[];
  peopleLedger: PeopleLedgerEntry[];
  budgets: Budget[];
  assets?: Asset[];
  liabilities?: Liability[];
  goals?: SavingsGoal[];
  plannedExpenses?: PlannedExpense[];
  categories?: Category[];
  baseCurrency?: string;
  exchangeRates?: Record<string, number>;
  asOfDate?: Date;
}

export interface SpendableBreakdown {
  liquidCash: number;
  othersMoney: number;
  creditCardDues: number;
  upcomingDues: number;
  goalEarmarks: number;
  availableToSpend: number;
}

export interface DerivedFinancials {
  liquidBalance: number;
  creditOutstanding: number;
  totalAssets: number;
  totalLiabilities: number;
  reservedHolding: number;
  reservedBorrowed: number;
  reservedLiquidTotal: number;
  reservedAssetHolding: number;
  givenOutTotal: number;
  reservedTotal: number;
  committedTotal: number;
  grossCommittedTotal: number;
  committedPaidThisMonth: number;
  goalReservations: number;
  upcomingDuesTotal: number;
  spendableBreakdown: SpendableBreakdown;
  availableToSpend: number;
  totalLiquidCash: number;
  netWorth: number;
  thisMonthIncome: number;
  thisMonthExpense: number;
  lastMonthIncome: number;
  lastMonthExpense: number;
  savingsRate: number;
  expenseRatio: number;
  avgMonthlyExpense: number;
  liquidityRatio: number;
  debtToIncome: number;
  series: Array<{ key: string; label: string; income: number; expense: number; netWorth: number }>;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function buildMonthIndex(transactions: Transaction[]): Map<string, Transaction[]> {
  const map = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    const key = (tx.date || '').slice(0, 7);
    if (!key) continue;
    const bucket = map.get(key);
    if (bucket) bucket.push(tx);
    else map.set(key, [tx]);
  }
  return map;
}

export function isOperatingIncomeTx(tx: Transaction): boolean {
  if (tx.type !== 'income') return false;
  if (tx.subType === 'asset_sale' || (Boolean(tx.linkedAssetId) && tx.subType !== 'regular') || tx.tags?.includes('asset-sale')) {
    return false;
  }
  if (tx.subType === 'loan_received' || Boolean(tx.linkedLiabilityId) || tx.tags?.includes('loan-disbursement')) {
    return false;
  }
  if (tx.subType === 'people_settlement') return false;
  return true;
}

export function isOperatingExpenseTx(tx: Transaction, categoryMap?: Map<string, Category>): boolean {
  if (tx.type !== 'expense') return false;
  if (tx.subType === 'investment' || Boolean(tx.linkedAssetId) || tx.tags?.includes('investment')) {
    return false;
  }
  if (tx.subType === 'debt_payment' || Boolean(tx.linkedLiabilityId)) {
    return false;
  }
  if (tx.subType === 'people_settlement') return false;
  if (categoryMap && tx.categoryId) {
    const cat = categoryMap.get(tx.categoryId);
    if (cat && (cat.name.toLowerCase().includes('invest') || cat.name.toLowerCase().includes('sip'))) {
      return false;
    }
  }
  return true;
}

/**
 * Pure, single source of truth for all balance sheet, cashflow, spendable, and historical metrics.
 * Accounts with `isVisibleOnDashboard === false` are still included in Net Worth and Debt
 * so hiding an account from the home screen never falsifies financial totals.
 */
export function computeMoneySummary(input: MoneyEngineInput): DerivedFinancials {
  const {
    accounts,
    transactions,
    peopleLedger,
    budgets,
    assets = [],
    liabilities = [],
    goals = [],
    plannedExpenses = [],
    categories = [],
    baseCurrency = 'INR',
    exchangeRates = {},
    asOfDate = new Date(),
  } = input;

  const toBase = (amt: number, cur?: string) => convertToBase(amt, cur, baseCurrency, exchangeRates);
  const categoryMap = new Map<string, Category>(categories.map((c) => [c.id, c]));

  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  const thisMonthKey = monthKey(asOfDate);
  const lastMonthKey = monthKey(new Date(asOfDate.getFullYear(), asOfDate.getMonth() - 1, 1));
  const todayISO = `${asOfDate.getFullYear()}-${pad(asOfDate.getMonth() + 1)}-${pad(asOfDate.getDate())}`;
  const endOfMonthISO = `${asOfDate.getFullYear()}-${pad(asOfDate.getMonth() + 1)}-${pad(
    new Date(asOfDate.getFullYear(), asOfDate.getMonth() + 1, 0).getDate()
  )}`;

  // 1. Account balances (all accounts count toward real Net Worth & Debt)
  const overdraftDebt = round2(
    accounts
      .filter((a) => a.type !== 'credit_card' && a.balance < 0)
      .reduce((sum, a) => sum + toBase(Math.abs(a.balance), a.currency), 0)
  );

  const liquidBalance = round2(
    accounts
      .filter((a) => a.type !== 'credit_card')
      .reduce((sum, a) => sum + toBase(a.balance, a.currency), 0)
  );

  const creditOutstanding = round2(
    Math.max(
      0,
      accounts
        .filter((a) => a.type === 'credit_card' && a.balance < 0)
        .reduce((sum, a) => sum + toBase(Math.abs(a.balance), a.currency), 0)
    )
  );

  const extraAssetsVal = round2(assets.reduce((sum, a) => sum + toBase(a.currentValue || 0, a.currency), 0));
  const extraLiabVal = round2(liabilities.reduce((sum, l) => sum + toBase(l.outstandingBalance || 0, l.currency), 0));
  const monthlyEMIs = round2(liabilities.reduce((sum, l) => sum + toBase(l.emiAmount || 0, l.currency), 0));

  // 2. People Ledger
  const activeEntries = peopleLedger.filter((p) => p.status !== 'closed');
  let reservedHolding = 0;
  let reservedBorrowed = 0;
  let givenOutTotal = 0;
  let reservedLiquidHolding = 0;
  let reservedAssetHolding = 0;

  for (const p of activeEntries) {
    const settled = (p.settlements || []).reduce((s, st) => s + st.amount, 0);
    const rem = toBase(Math.max(0, p.amount - settled), p.currency);
    if (p.type === 'holding') {
      reservedHolding += rem;
      if (p.heldInType === 'asset' || p.linkedAssetId) {
        reservedAssetHolding += rem;
      } else {
        reservedLiquidHolding += rem;
      }
    } else if (p.type === 'borrowed') {
      reservedBorrowed += rem;
    } else if (p.type === 'lent') {
      givenOutTotal += rem;
    }
  }

  reservedHolding = round2(reservedHolding);
  reservedBorrowed = round2(reservedBorrowed);
  givenOutTotal = round2(givenOutTotal);
  const reservedTotal = round2(reservedHolding + reservedBorrowed);
  const reservedLiquidTotal = round2(reservedLiquidHolding + reservedBorrowed);

  // 3. Institutional Balance Sheet
  const totalAssets = round2(
    accounts.reduce((sum, a) => sum + toBase(Math.max(0, a.balance), a.currency), 0) +
      extraAssetsVal +
      givenOutTotal
  );
  const totalLiabilities = round2(creditOutstanding + overdraftDebt + extraLiabVal + reservedTotal);
  const netWorth = round2(totalAssets - totalLiabilities);

  // 4. Month-indexed transactions for O(1) monthly lookups
  const monthIndex = buildMonthIndex(transactions);
  const thisMonthTxs = monthIndex.get(thisMonthKey) || [];

  let remainingBudgetsTotal = 0;
  for (const b of budgets) {
    let spentThisMonth = 0;
    for (const t of thisMonthTxs) {
      if (t.type !== 'expense') continue;
      if (t.splits && t.splits.length > 0) {
        for (const sp of t.splits) {
          if (sp.categoryId === b.categoryId) spentThisMonth += toBase(sp.amount, t.currency);
        }
      } else if (t.categoryId === b.categoryId) {
        spentThisMonth += toBase(t.amount, t.currency);
      }
    }
    remainingBudgetsTotal += Math.max(0, b.amount - spentThisMonth);
  }

  // Remaining EMIs not yet paid this month
  const linkedEmiLiabilityIdsWithPlan = new Set(
    plannedExpenses
      .filter((pe) => pe.status !== 'paid' && pe.linkedLiabilityId && pe.dueDate <= endOfMonthISO)
      .map((pe) => pe.linkedLiabilityId!)
  );

  let remainingEMIsTotal = 0;
  for (const l of liabilities) {
    if (!l.emiAmount || l.emiAmount <= 0) continue;
    if (linkedEmiLiabilityIdsWithPlan.has(l.id)) continue; // Avoid double-counting with pending PlannedExpense
    const paidThisMonth = thisMonthTxs
      .filter((t) => t.type === 'expense' && t.linkedLiabilityId === l.id)
      .reduce((sum, t) => sum + toBase(t.amount, t.currency), 0);
    remainingEMIsTotal += Math.max(0, toBase(l.emiAmount, l.currency) - paidThisMonth);
  }

  // Pending Planned Expenses / Dues due on or before end of current month (or overdue)
  const pendingPlannedBills = round2(
    plannedExpenses
      .filter((pe) => pe.status !== 'paid' && pe.dueDate && pe.dueDate <= endOfMonthISO)
      .reduce((sum, pe) => sum + Math.max(0, pe.amount || 0), 0)
  );

  const upcomingDuesTotal = round2(remainingEMIsTotal + pendingPlannedBills);

  const totalBudgeted = budgets.reduce((sum, b) => sum + b.amount, 0);
  const grossCommittedTotal = round2(totalBudgeted + monthlyEMIs);
  const committedTotal = round2(remainingBudgetsTotal + remainingEMIsTotal);
  const committedPaidThisMonth = round2(Math.max(0, grossCommittedTotal - committedTotal));

  // 5. Goal Earmarks
  const goalReservations = round2(
    goals
      .filter((g) => g.deductFromAvailableToSpend === true)
      .reduce((sum, g) => sum + Math.max(0, g.currentAmount || 0), 0)
  );

  // 6. Spendable = liquid cash − others' money − credit card dues − upcoming dues − goal earmarks
  const availableToSpend = round2(
    liquidBalance - reservedLiquidTotal - creditOutstanding - upcomingDuesTotal - goalReservations
  );

  const spendableBreakdown: SpendableBreakdown = {
    liquidCash: liquidBalance,
    othersMoney: reservedLiquidTotal,
    creditCardDues: creditOutstanding,
    upcomingDues: upcomingDuesTotal,
    goalEarmarks: goalReservations,
    availableToSpend,
  };

  // 7. Monthly Operating Cashflows (consistent with ratios & health score)
  const sumMonth = (key: string) => {
    const txs = monthIndex.get(key) || [];
    let income = 0;
    let expense = 0;
    for (const t of txs) {
      const amt = toBase(t.amount, t.currency);
      if (isOperatingIncomeTx(t)) income += amt;
      else if (isOperatingExpenseTx(t, categoryMap)) expense += amt;
    }
    return { income: round2(income), expense: round2(expense) };
  };

  const thisM = sumMonth(thisMonthKey);
  const lastM = sumMonth(lastMonthKey);

  const expPast: number[] = [];
  const incPast: number[] = [];
  for (let i = 1; i <= 3; i++) {
    const d = new Date(asOfDate.getFullYear(), asOfDate.getMonth() - i, 1);
    const s = sumMonth(monthKey(d));
    expPast.push(s.expense);
    incPast.push(s.income);
  }
  const avgMonthlyExpense = round2((expPast.reduce((s, v) => s + v, 0) || thisM.expense) / 3);
  const avgMonthlyIncome = round2((incPast.reduce((s, v) => s + v, 0) || thisM.income) / 3);

  const savingsRate =
    thisM.income > 0 ? round2(Math.max(-1, Math.min(1, (thisM.income - thisM.expense) / thisM.income))) : 0;
  const expenseRatio = thisM.income > 0 ? round2(thisM.expense / thisM.income) : thisM.expense > 0 ? 1 : 0;
  const liquidityRatio = avgMonthlyExpense > 0 ? round2(liquidBalance / avgMonthlyExpense) : liquidBalance > 0 ? 99 : 0;

  const monthlyCreditObligation = creditOutstanding * 0.05 + monthlyEMIs;
  const debtToIncome =
    avgMonthlyIncome > 0
      ? round2(monthlyCreditObligation / avgMonthlyIncome)
      : monthlyCreditObligation > 0
      ? 1
      : 0;

  // 8. 8-Month Historical Net Worth Trajectory (reconstructs assets, liabilities & people by date)
  const series: Array<{ key: string; label: string; income: number; expense: number; netWorth: number }> = [];
  for (let i = 7; i >= 0; i--) {
    const d = new Date(asOfDate.getFullYear(), asOfDate.getMonth() - i, 1);
    const key = monthKey(d);
    const { income, expense } = sumMonth(key);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    const endISO = `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`;

    // Reconstruct account balances at endISO
    let historicalLiquid = 0;
    let historicalCredit = 0;
    let historicalOverdraft = 0;

    for (const a of accounts) {
      let accBal = a.balance;
      for (const t of transactions) {
        if (t.date > endISO) {
          if (t.accountId === a.id) {
            if (t.type === 'income') accBal -= t.amount;
            else if (t.type === 'expense' || t.type === 'transfer') accBal += t.amount;
          }
          if (t.toAccountId === a.id && t.type === 'transfer') {
            accBal -= t.amount;
          }
        }
      }
      const baseBal = toBase(accBal, a.currency);
      if (a.type === 'credit_card') {
        historicalCredit += Math.max(0, -baseBal);
      } else if (baseBal >= 0) {
        historicalLiquid += baseBal;
      } else {
        historicalOverdraft += Math.abs(baseBal);
      }
    }

    // Reconstruct asset values at endISO
    let historicalAssets = 0;
    for (const ast of assets) {
      if (ast.purchaseDate && ast.purchaseDate > endISO) continue;
      let val = ast.currentValue || 0;
      const historyBefore = (ast.valuationHistory || [])
        .filter((h) => h.date <= endISO)
        .sort((a, b) => b.date.localeCompare(a.date));
      if (historyBefore.length > 0) {
        val = historyBefore[0].value;
      } else {
        // Subtract tranches added after endISO
        const postTranches = (ast.tranches || [])
          .filter((tr) => tr.date > endISO)
          .reduce((s, tr) => s + (tr.type === 'sell' ? -tr.amount : tr.amount), 0);
        val = Math.max(0, val - postTranches);
      }
      historicalAssets += toBase(val, ast.currency);
    }

    // Reconstruct liabilities at endISO (add back principal paid after endISO)
    let historicalLiabilities = 0;
    for (const liab of liabilities) {
      let bal = liab.outstandingBalance || 0;
      for (const t of transactions) {
        if (t.date > endISO && t.linkedLiabilityId === liab.id) {
          if (t.type === 'expense') bal += t.amount;
          else if (t.type === 'income') bal = Math.max(0, bal - t.amount);
        }
      }
      historicalLiabilities += toBase(bal, liab.currency);
    }

    // Reconstruct people balances at endISO
    let histLent = 0;
    let histReserved = 0;
    for (const p of peopleLedger) {
      if (p.date > endISO) continue;
      const settledByEnd = (p.settlements || [])
        .filter((s) => s.date <= endISO)
        .reduce((sum, s) => sum + s.amount, 0);
      const rem = toBase(Math.max(0, p.amount - settledByEnd), p.currency);
      if (p.type === 'lent') histLent += rem;
      else if (p.type === 'borrowed' || p.type === 'holding') histReserved += rem;
    }

    const nw =
      endISO >= todayISO
        ? netWorth
        : historicalLiquid -
          historicalCredit -
          historicalOverdraft +
          historicalAssets -
          historicalLiabilities -
          histReserved +
          histLent;

    series.push({
      key,
      label: `${MONTH_NAMES[d.getMonth()]} ${`${d.getFullYear()}`.slice(2)}`,
      income,
      expense,
      netWorth: Math.round(nw),
    });
  }

  return {
    liquidBalance,
    creditOutstanding,
    totalAssets,
    totalLiabilities,
    reservedHolding,
    reservedBorrowed,
    givenOutTotal,
    reservedTotal,
    reservedLiquidTotal,
    reservedAssetHolding,
    committedTotal,
    grossCommittedTotal,
    committedPaidThisMonth,
    goalReservations,
    upcomingDuesTotal,
    spendableBreakdown,
    availableToSpend,
    totalLiquidCash: liquidBalance,
    netWorth,
    thisMonthIncome: thisM.income,
    thisMonthExpense: thisM.expense,
    lastMonthIncome: lastM.income,
    lastMonthExpense: lastM.expense,
    savingsRate,
    expenseRatio,
    avgMonthlyExpense,
    liquidityRatio,
    debtToIncome,
    series,
  };
}
