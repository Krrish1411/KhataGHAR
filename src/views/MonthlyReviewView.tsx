import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useVault } from '../context/VaultContext';
import { usePrivacy } from '../context/PrivacyContext';
import { computeMoneySummary } from '../domain/moneyEngine';
import { formatCurrency } from '../utils/formatters';
import { ArrowLeft, CalendarCheck } from 'lucide-react';

export const MonthlyReviewView: React.FC = () => {
  // TODO(phase-I): I6 Cash vs UPI split in monthly review after 1 month of data
  const navigate = useNavigate();
  const { activeVault, accounts, transactions, peopleLedger, budgets, assets, liabilities, goals, plannedExpenses, categories } = useVault();
  const { isPrivacyMode } = usePrivacy();

  const baseCurrency = activeVault?.currency || 'INR';
  const numberFormat = activeVault?.numberFormat || 'indian';

  const summary = useMemo(
    () =>
      computeMoneySummary({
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
        exchangeRates: activeVault?.exchangeRates || {},
      }),
    [accounts, transactions, peopleLedger, budgets, assets, liabilities, goals, plannedExpenses, categories, baseCurrency, activeVault?.exchangeRates]
  );

  const savedPct = Math.round((summary.savingsRate || 0) * 100);
  const netWorthChange = useMemo(() => {
    const pts = summary.series;
    if (pts.length < 2) return 0;
    return pts[pts.length - 1].netWorth - pts[pts.length - 2].netWorth;
  }, [summary.series]);

  const monthLabel = new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-16 anim-fade-up">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-2xl bg-pine-soft border border-line grid place-items-center text-pine-text">
            <CalendarCheck className="w-5 h-5" />
          </span>
          <div>
            <h1 className="font-display font-extrabold text-xl sm:text-2xl text-ink">
              Monthly Review · {monthLabel}
            </h1>
            <p className="text-sm text-muted">4 key numbers at a glance</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-3.5 py-2 rounded-xl border border-line bg-card hover:bg-card2 text-xs font-bold text-ink flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back Home</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-card border border-line bg-card p-5 space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-muted">Income</span>
          <div className="font-display font-extrabold text-2xl num text-pine-text">
            {formatCurrency(summary.thisMonthIncome, baseCurrency, numberFormat, isPrivacyMode)}
          </div>
        </div>

        <div className="rounded-card border border-line bg-card p-5 space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-muted">Spent</span>
          <div className="font-display font-extrabold text-2xl num text-ink">
            {formatCurrency(summary.thisMonthExpense, baseCurrency, numberFormat, isPrivacyMode)}
          </div>
        </div>

        <div className="rounded-card border border-line bg-card p-5 space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-muted">Saved %</span>
          <div className="font-display font-extrabold text-2xl num text-pine-text">
            {isPrivacyMode ? '••%' : `${savedPct}%`}
          </div>
        </div>

        <div className="rounded-card border border-line bg-card p-5 space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-muted">Net Worth Change</span>
          <div className={`font-display font-extrabold text-2xl num ${netWorthChange >= 0 ? 'text-pine-text' : 'text-mari-text'}`}>
            {netWorthChange >= 0 ? '+' : ''}
            {formatCurrency(netWorthChange, baseCurrency, numberFormat, isPrivacyMode)}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-card2 p-4 text-sm text-ink font-medium">
        {summary.thisMonthIncome === 0 && summary.thisMonthExpense === 0
          ? 'No income or spending logged yet this month — add an entry to start tracking your pace.'
          : savedPct >= 20
          ? `Strong month: you saved ${savedPct}% of your income and stayed ahead of commitments.`
          : savedPct > 0
          ? `Steady month: you kept ${savedPct}% of your income after expenses.`
          : 'Spending exceeded income this month — review your top categories to rebalance next month.'}
      </div>
    </div>
  );
};
