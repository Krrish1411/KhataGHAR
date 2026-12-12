// Realistic Indian Demo Data Seeder for Khata Ghar
import type {
  Account,
  Transaction,
  Category,
  PeopleLedgerEntry,
  Budget,
  SavingsGoal,
  Liability,
  Asset,
  PlannedExpense,
  CurrencyCode,
} from '../types';
import { generateUUID } from './storage';
import { getWeeklyHouseholdBudget, setWeeklyHouseholdBudget } from '../domain/envelope';
import { formatDateISO } from '../utils/dates';

export interface DemoDataset {
  accounts: Account[];
  transactions: Transaction[];
  categories: Category[];
  peopleLedger: PeopleLedgerEntry[];
  budgets: Budget[];
  goals: SavingsGoal[];
  assets: Asset[];
  liabilities: Liability[];
  plannedExpenses: PlannedExpense[];
}

export function buildDemoHouseholdSeed(
  vaultId: string,
  baseCurrency: CurrencyCode,
  categories: Category[],
  existingAccount?: Account
): { account: Account; transactions: Transaction[] } {
  const now = new Date();
  const nowISO = now.toISOString();
  const todayISO = formatDateISO(now);
  const dayOffsetFromMonday = (now.getDay() + 6) % 7;
  const mondayDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - dayOffsetFromMonday
  );

  const weekDayISO = (offsetFromMon: number) => {
    const clamped = Math.min(offsetFromMon, dayOffsetFromMonday);
    const dt = new Date(mondayDate);
    dt.setDate(mondayDate.getDate() + clamped);
    return formatDateISO(dt);
  };

  const findCat = (kw: string) =>
    categories.find((c) => c.type === 'expense' && c.name.toLowerCase().includes(kw))?.id;

  const account: Account = existingAccount || {
    id: generateUUID(),
    vaultId,
    name: 'Household Cash',
    type: 'cash',
    balance: 4250,
    initialBalance: 4250,
    currency: baseCurrency,
    balanceAsOfDate: todayISO,
    tag: 'household',
    isVisibleOnDashboard: true,
    updatedAt: nowISO,
  };

  const mkHouseholdTx = (
    tx: Omit<Transaction, 'id' | 'vaultId' | 'currency' | 'updatedAt' | 'accountId'>
  ): Transaction => ({
    id: generateUUID(),
    vaultId,
    accountId: account.id,
    currency: baseCurrency,
    updatedAt: nowISO,
    ...tx,
  });

  const transactions: Transaction[] = [
    mkHouseholdTx({
      amount: 5000,
      type: 'income',
      date: weekDayISO(0),
      note: 'Cash Added — Household',
    }),
    mkHouseholdTx({
      amount: 180,
      type: 'expense',
      categoryId: findCat('grocer'),
      date: weekDayISO(0),
      note: 'Vegetables & Milk',
    }),
    mkHouseholdTx({
      amount: 420,
      type: 'expense',
      categoryId: findCat('grocer'),
      date: weekDayISO(1),
      note: 'Groceries',
    }),
    mkHouseholdTx({
      amount: 60,
      type: 'expense',
      categoryId: findCat('transport'),
      date: weekDayISO(2),
      note: 'Bus / Transit',
    }),
    mkHouseholdTx({
      amount: 90,
      type: 'expense',
      categoryId: findCat('dining'),
      date: todayISO,
      note: 'Coffee & Snacks',
    }),
  ];

  if (getWeeklyHouseholdBudget(vaultId) === 0) {
    setWeeklyHouseholdBudget(vaultId, 3000);
  }

  return { account, transactions };
}

export function generateDemoDataset(vaultId: string, baseCurrency: CurrencyCode = 'INR'): DemoDataset {
  const now = new Date();
  const nowISO = now.toISOString();

  const addDays = (days: number): string => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  };

  const toISO = (d: Date): string => d.toISOString().split('T')[0];

  // 1. Categories
  const mkCat = (name: string, type: 'income' | 'expense', icon: string, color: string, isEssential: boolean): Category => ({
    id: generateUUID(),
    vaultId,
    name,
    type,
    icon,
    color,
    isEssential,
    updatedAt: nowISO,
  });

  const catSalary = mkCat('Salary', 'income', 'Briefcase', '#12855a', true);
  const catFreelance = mkCat('Freelance', 'income', 'Laptop', '#22c55e', false);
  const catRent = mkCat('Rent', 'expense', 'Home', '#9f1239', true);
  const catGroceries = mkCat('Groceries', 'expense', 'ShoppingCart', '#0ea5e9', true);
  const catDining = mkCat('Dining Out', 'expense', 'Utensils', '#92400e', false);
  const catUtilities = mkCat('Utilities', 'expense', 'Zap', '#8b5cf6', true);
  const catTransport = mkCat('Transport & Fuel', 'expense', 'Car', '#6366f1', true);
  const catInvestments = mkCat('SIP & Investments', 'expense', 'TrendingUp', '#10b981', true);
  const catSubscriptions = mkCat('Subscriptions', 'expense', 'Film', '#ec4899', false);

  const categories: Category[] = [
    catSalary,
    catFreelance,
    catRent,
    catGroceries,
    catDining,
    catUtilities,
    catTransport,
    catInvestments,
    catSubscriptions,
  ];

  // 2. Accounts
  const mkAcc = (name: string, type: Account['type'], balance: number): Account => ({
    id: generateUUID(),
    vaultId,
    name,
    type,
    balance,
    initialBalance: balance,
    currency: baseCurrency,
    balanceAsOfDate: toISO(now),
    tag: 'personal',
    isVisibleOnDashboard: true,
    updatedAt: nowISO,
  });

  const accHdfc = mkAcc('HDFC Bank Imperia ••4821', 'bank', 1245000);
  const accIcici = mkAcc('ICICI Wealth Savings ••9014', 'bank', 215000);
  const accCash = mkAcc('Cash in Hand', 'cash', 32500);
  const accHouseholdCash: Account = {
    ...mkAcc('Household Cash', 'cash', 4250),
    tag: 'household',
  };
  const accPaytm = mkAcc('Paytm UPI Wallet', 'wallet', 18500);
  const accSbiCard = mkAcc('SBI Prime Credit Card', 'credit_card', -11000);

  const accounts: Account[] = [accHdfc, accIcici, accCash, accHouseholdCash, accPaytm, accSbiCard];

  // Helper for Transaction creation
  const mkTx = (tx: Omit<Transaction, 'id' | 'vaultId' | 'currency' | 'updatedAt'>): Transaction => ({
    id: generateUUID(),
    vaultId,
    currency: baseCurrency,
    updatedAt: nowISO,
    ...tx,
  });

  // 3. Transactions (Full 12 months of healthy financial history)
  const transactions: Transaction[] = [];

  for (let back = 11; back >= 0; back--) {
    const base = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const isCur = back === 0;
    const maxDay = isCur ? Math.max(2, now.getDate()) : 28;
    const d = (day: number) => toISO(new Date(base.getFullYear(), base.getMonth(), Math.min(day, maxDay)));

    // Income
    transactions.push(
      mkTx({
        accountId: accHdfc.id,
        amount: 135000,
        type: 'income',
        categoryId: catSalary.id,
        date: d(1),
        note: 'Salary — TechCorp India',
        isRecurring: true,
      })
    );

    if (back % 2 === 1) {
      transactions.push(
        mkTx({
          accountId: accHdfc.id,
          amount: 18500 + (back % 4) * 1500,
          type: 'income',
          categoryId: catFreelance.id,
          date: d(17),
          note: 'Freelance — Product Design Consultation',
        })
      );
    }

    // Fixed Outflows
    transactions.push(
      mkTx({
        accountId: accHdfc.id,
        amount: 22000,
        type: 'expense',
        categoryId: catRent.id,
        date: d(4),
        note: 'House Rent — Mrs. Sharma',
        isRecurring: true,
      })
    );

    transactions.push(
      mkTx({
        accountId: accHdfc.id,
        amount: 15000,
        type: 'expense',
        categoryId: catInvestments.id,
        date: d(6),
        note: 'SIP — Nifty 50 Index Fund',
        subType: 'investment',
        isRecurring: true,
      })
    );

    transactions.push(
      mkTx({
        accountId: accHdfc.id,
        amount: 1180,
        type: 'expense',
        categoryId: catUtilities.id,
        date: d(11),
        note: 'MSEB Electricity Bill',
      })
    );

    transactions.push(
      mkTx({
        accountId: accPaytm.id,
        amount: 299,
        type: 'expense',
        categoryId: catUtilities.id,
        date: d(3),
        note: 'Jio 5G Unlimited Recharge',
      })
    );

    transactions.push(
      mkTx({
        accountId: accSbiCard.id,
        amount: 199,
        type: 'expense',
        categoryId: catSubscriptions.id,
        date: d(15),
        note: 'Netflix Premium',
        isRecurring: true,
      })
    );

    // Groceries
    if (!isCur || maxDay >= 5) {
      transactions.push(
        mkTx({
          accountId: accHdfc.id,
          amount: 2650,
          type: 'expense',
          categoryId: catGroceries.id,
          date: d(5),
          note: 'DMart — Monthly Household Supplies',
        })
      );
    }
    if (!isCur || maxDay >= 12) {
      transactions.push(
        mkTx({
          accountId: accHdfc.id,
          amount: 1840,
          type: 'expense',
          categoryId: catGroceries.id,
          date: d(12),
          note: 'BigBasket Fresh Vegetables',
        })
      );
    }

    // Dining
    if (!isCur || maxDay >= 8) {
      transactions.push(
        mkTx({
          accountId: accPaytm.id,
          amount: 420,
          type: 'expense',
          categoryId: catDining.id,
          date: d(8),
          note: 'Swiggy — Biryani Dinner',
        })
      );
    }
    if (!isCur || maxDay >= 16) {
      transactions.push(
        mkTx({
          accountId: accCash.id,
          amount: 280,
          type: 'expense',
          categoryId: catDining.id,
          date: d(16),
          note: 'Local Cafe & Chai',
        })
      );
    }

    // Transport
    if (!isCur || maxDay >= 7) {
      transactions.push(
        mkTx({
          accountId: accSbiCard.id,
          amount: 1300,
          type: 'expense',
          categoryId: catTransport.id,
          date: d(7),
          note: 'Indian Oil — Petrol Fill-up',
        })
      );
    }
    if (!isCur || maxDay >= 14) {
      transactions.push(
        mkTx({
          accountId: accPaytm.id,
          amount: 240,
          type: 'expense',
          categoryId: catTransport.id,
          date: d(14),
          note: 'Uber Auto Commute',
        })
      );
    }

    // Transfer
    if (!isCur) {
      transactions.push(
        mkTx({
          accountId: accHdfc.id,
          toAccountId: accPaytm.id,
          amount: 5000,
          type: 'transfer',
          date: d(10),
          note: 'Wallet Top-up via UPI',
        })
      );
    }
    if (back === 3 || back === 7) {
      transactions.push(
        mkTx({
          accountId: accHdfc.id,
          toAccountId: accIcici.id,
          amount: 50000,
          type: 'transfer',
          date: d(15),
          note: 'Emergency Reserve Sweep to ICICI Wealth',
        })
      );
    }
    if (back === 2) {
      transactions.push(
        mkTx({
          accountId: accHdfc.id,
          amount: 185000,
          type: 'income',
          date: d(19),
          note: 'Partial Mutual Fund Redemption — Parag Parikh Flexi Cap (Profit Booking)',
          tags: ['#redemption', '#tax-harvest'],
        })
      );
    }
    if (back === 5) {
      transactions.push(
        mkTx({
          accountId: accIcici.id,
          amount: 95000,
          type: 'income',
          date: d(22),
          note: 'Direct Equity Profit Booking — Zerodha Kite (TCS Tranche)',
          tags: ['#redemption', '#equity'],
        })
      );
    }

    // Split Loan EMI Transaction (Principal + Interest Split)
    if (!isCur || maxDay >= 5) {
      transactions.push(
        mkTx({
          accountId: accHdfc.id,
          amount: 39150,
          type: 'expense',
          date: d(5),
          note: 'HDFC Home Loan Monthly EMI Auto-Debit',
          splits: [
            {
              id: generateUUID(),
              amount: 23500,
              note: 'Principal Paydown',
            },
            {
              id: generateUUID(),
              amount: 15650,
              categoryId: catUtilities.id,
              note: 'Interest Charge (8.55% APR)',
            },
          ],
        })
      );
    }

    // Dividend Payout Inflow (Pure Income credited to Bank)
    if (back === 1) {
      transactions.push(
        mkTx({
          accountId: accHdfc.id,
          amount: 3500,
          type: 'income',
          categoryId: catSalary.id,
          date: d(18),
          note: 'TCS Q3 Interim Dividend Payout (Zerodha Kite)',
          tags: ['dividend', 'investment-income'],
        })
      );
    }
  }

  // Current-week Household Cash daily-use demo entries + weekly envelope seed
  const householdSeed = buildDemoHouseholdSeed(
    vaultId,
    baseCurrency,
    categories,
    accHouseholdCash
  );
  transactions.push(...householdSeed.transactions);

  // 4. People Ledger ("Not Your Money" / Custodial)
  const peopleLedger: PeopleLedgerEntry[] = [
    {
      id: generateUUID(),
      vaultId,
      contactName: 'Priya (sister)',
      contactPhone: '+91 98200 12345',
      accountId: accHdfc.id,
      type: 'holding',
      amount: 8000,
      currency: baseCurrency,
      date: addDays(-12),
      dueDate: addDays(6),
      status: 'open',
      notes: 'Wedding gift pool — return before engagement',
      settlements: [],
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      contactName: 'Amit (friend)',
      contactPhone: '+91 98450 67890',
      accountId: accCash.id,
      type: 'borrowed',
      amount: 5000,
      currency: baseCurrency,
      date: addDays(-40),
      dueDate: addDays(20),
      status: 'open',
      notes: 'Emergency medical top-up, repay after salary',
      settlements: [],
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      contactName: 'Rohit (cousin)',
      contactPhone: '+91 97110 54321',
      accountId: accHdfc.id,
      type: 'lent',
      amount: 3000,
      currency: baseCurrency,
      date: addDays(-9),
      dueDate: addDays(12),
      status: 'open',
      notes: 'Goa trip hotel advance bookings',
      settlements: [],
      updatedAt: nowISO,
    },
  ];

  // 5. Budgets
  const budgets: Budget[] = [
    {
      id: generateUUID(),
      vaultId,
      categoryId: catGroceries.id,
      period: 'monthly',
      amount: 8000,
      rollover: true,
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      categoryId: catDining.id,
      period: 'monthly',
      amount: 3500,
      rollover: false,
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      categoryId: catTransport.id,
      period: 'monthly',
      amount: 3000,
      rollover: false,
      updatedAt: nowISO,
    },
  ];

  // 6. Savings Goals
  const goals: SavingsGoal[] = [
    {
      id: generateUUID(),
      vaultId,
      name: 'Emergency Buffer (6 Mo)',
      targetAmount: 150000,
      currentAmount: 65000,
      targetDate: addDays(180),
      currency: baseCurrency,
      category: 'Safety',
      deductFromAvailableToSpend: false,
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Japan Autumn Trip',
      targetAmount: 200000,
      currentAmount: 45000,
      targetDate: addDays(240),
      currency: baseCurrency,
      category: 'Travel',
      deductFromAvailableToSpend: false,
      updatedAt: nowISO,
    },
  ];

  // 7. Assets (Comprehensive Portfolio across ALL 10 Asset Types ~ ₹11.00 Cr)
  const assets: Asset[] = [
    {
      id: generateUUID(),
      vaultId,
      name: '3BHK Penthouse (Indiranagar, Bengaluru)',
      type: 'property',
      currentValue: 34500000,
      currency: baseCurrency,
      purchaseDate: '2021-03-15',
      purchasePrice: 24500000,
      valuationHistory: [
        { id: generateUUID(), date: '2021-03-15', value: 24500000, note: 'Registry & Stamp Duty Purchase' },
        { id: generateUUID(), date: '2025-01-10', value: 34500000, note: 'Bank Refinance Valuation' },
      ],
      notes: 'Under HDFC Home Loan. Self-occupied primary residence.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Commercial Office Suite (Baner, Pune)',
      type: 'property',
      currentValue: 18500000,
      currency: baseCurrency,
      purchaseDate: '2022-11-10',
      purchasePrice: 14200000,
      valuationHistory: [
        { id: generateUUID(), date: '2022-11-10', value: 14200000, note: 'Commercial Deed' },
        { id: generateUUID(), date: '2025-06-01', value: 18500000, note: 'Rental Yield Revaluation (7.4%)' },
      ],
      notes: 'Leased to SaaS firm at ₹1,15,000/month.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Ancestral Agricultural Land (2.4 Acres, Pune)',
      type: 'property',
      currentValue: 6500000,
      currency: baseCurrency,
      purchaseDate: '2017-08-20',
      purchasePrice: 3200000,
      valuationHistory: [
        { id: generateUUID(), date: '2017-08-20', value: 3200000, note: 'Inheritance Circle Rate' },
        { id: generateUUID(), date: '2024-11-05', value: 6500000, note: 'Local Circle Rate Revaluation' },
      ],
      notes: 'Clear 7/12 land extract. Agricultural revenue land.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'BMW X1 sDrive18i M Sport',
      type: 'vehicle',
      currentValue: 3250000,
      currency: baseCurrency,
      purchaseDate: '2024-02-10',
      purchasePrice: 4950000,
      valuationHistory: [
        { id: generateUUID(), date: '2024-02-10', value: 4950000, note: 'On-Road Invoice' },
        { id: generateUUID(), date: '2025-05-10', value: 3250000, note: 'IDV Insurance Declared Value' },
      ],
      notes: 'Comprehensive zero-dep insurance active.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: '24K Sovereign Gold Bonds (SGB 2020-Series VI)',
      type: 'gold',
      currentValue: 2450000,
      currency: baseCurrency,
      purchaseDate: '2020-09-08',
      purchasePrice: 1480000,
      maturityDate: '2028-09-08',
      valuationHistory: [
        { id: generateUUID(), date: '2020-09-08', value: 1480000, note: 'RBI Issue Price ₹5,000/g' },
        { id: generateUUID(), date: '2025-08-01', value: 2450000, note: 'Current Gold Rate' },
      ],
      notes: '2.5% semi-annual interest credited to HDFC. Tax exempt on maturity.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Hallmarked 22K Physical Gold Jewelry & Coins',
      type: 'gold',
      currentValue: 1950000,
      currency: baseCurrency,
      purchaseDate: '2019-10-25',
      purchasePrice: 1250000,
      valuationHistory: [
        { id: generateUUID(), date: '2019-10-25', value: 1250000, note: 'Tanishq Invoice' },
        { id: generateUUID(), date: '2025-07-15', value: 1950000, note: 'Bank Locker Audit Valuation' },
      ],
      notes: 'Bank safety deposit locker in SBI.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'UTI Nifty 50 Index Fund Direct-Growth',
      type: 'mutual_fund',
      currentValue: 8250000,
      currency: baseCurrency,
      purchaseDate: '2020-01-15',
      purchasePrice: 5200000,
      valuationHistory: [
        { id: generateUUID(), date: '2020-01-15', value: 5200000, note: 'Cumulative SIP Basis' },
        { id: generateUUID(), date: '2025-08-15', value: 8250000, note: 'CAMS Portfolio Statement' },
      ],
      notes: '₹50,000/month recurring SIP mandate active.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Parag Parikh Flexi Cap Fund Direct-Growth',
      type: 'mutual_fund',
      currentValue: 7400000,
      currency: baseCurrency,
      purchaseDate: '2020-06-10',
      purchasePrice: 4650000,
      totalUnits: 98469.72,
      currentUnitPrice: 75.15,
      tranches: [
        {
          id: generateUUID(),
          date: '2024-04-10',
          amount: 500000,
          units: 7204.5,
          unitPrice: 69.40,
          type: 'buy',
          note: 'Lump-sum market dip purchase',
        },
        {
          id: generateUUID(),
          date: '2025-01-10',
          amount: 150000,
          units: 1996.0,
          unitPrice: 75.15,
          type: 'buy',
          note: 'Monthly SIP Installment',
        },
        {
          id: generateUUID(),
          date: addDays(-60),
          amount: 185000,
          units: 2461.74,
          unitPrice: 75.15,
          type: 'sell',
          realizedGain: 42000,
          note: 'LTCG Tax-Harvest Redemption',
        },
      ],
      valuationHistory: [
        { id: generateUUID(), date: '2020-06-10', value: 4650000, note: 'Cost Basis' },
        { id: generateUUID(), date: '2025-08-15', value: 7400000, note: 'CAMS Current NAV Valuation' },
      ],
      notes: 'Diversified equity exposure with international tech holding.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Direct Equity Demat Portfolio (Zerodha Kite)',
      type: 'stock',
      currentValue: 14800000,
      currency: baseCurrency,
      purchaseDate: '2019-04-10',
      purchasePrice: 9200000,
      totalDividends: 245000,
      valuationHistory: [
        { id: generateUUID(), date: '2019-04-10', value: 9200000, note: 'Acquisition Basis' },
        { id: generateUUID(), date: '2025-08-20', value: 14800000, note: 'Live CDSL holding valuation' },
      ],
      notes: 'Blue-chip holdings: TCS, Infosys, Reliance, HDFC Bank, ITC, Titan.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'SBI 3-Year Cumulative Fixed Deposit Ladder (7.25% p.a.)',
      type: 'fd_rd',
      currentValue: 2800000,
      currency: baseCurrency,
      purchaseDate: '2023-11-01',
      purchasePrice: 2500000,
      maturityDate: '2026-11-01',
      valuationHistory: [
        { id: generateUUID(), date: '2023-11-01', value: 2500000, note: 'Deposit certificate principal' },
        { id: generateUUID(), date: '2025-05-01', value: 2800000, note: 'Principal + accrued interest' },
      ],
      notes: 'Emergency laddered FDs across 3 maturity dates.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Public Provident Fund (PPF - 15 Year 80C Enclave)',
      type: 'epf_ppf_nps',
      currentValue: 2250000,
      currency: baseCurrency,
      purchaseDate: '2015-04-05',
      purchasePrice: 1500000,
      maturityDate: '2030-04-05',
      valuationHistory: [
        { id: generateUUID(), date: '2015-04-05', value: 1500000, note: 'Cumulative deposits' },
        { id: generateUUID(), date: '2025-03-31', value: 2250000, note: 'Annual interest capitalization' },
      ],
      notes: 'EEE sovereign tax-free status under Section 80C. 7.1% interest rate.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Employee Provident Fund (EPF Passbook UAN)',
      type: 'epf_ppf_nps',
      currentValue: 3400000,
      currency: baseCurrency,
      purchaseDate: '2017-07-01',
      purchasePrice: 2450000,
      valuationHistory: [
        { id: generateUUID(), date: '2017-07-01', value: 2450000, note: 'Historical employee+employer contributions' },
        { id: generateUUID(), date: '2025-04-01', value: 3400000, note: 'EPFO audited passbook credit' },
      ],
      notes: 'Linked to Aadhaar verified UAN.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Tier-1 National Pension System (NPS - 80CCD)',
      type: 'epf_ppf_nps',
      currentValue: 1850000,
      currency: baseCurrency,
      purchaseDate: '2018-10-10',
      purchasePrice: 1150000,
      maturityDate: '2050-06-30',
      valuationHistory: [
        { id: generateUUID(), date: '2018-10-10', value: 1150000, note: 'Cumulative contributions' },
        { id: generateUUID(), date: '2025-08-01', value: 1850000, note: 'PRAN holding statement' },
      ],
      notes: 'Active Choice (75% Equity Class E, 25% Corporate Debt Class C).',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'HDFC Life Term & Wealth Insurance (₹3 Cr Cover)',
      type: 'insurance',
      currentValue: 650000,
      currency: baseCurrency,
      purchaseDate: '2020-08-10',
      purchasePrice: 520000,
      premiumDueDate: addDays(45),
      premiumAmount: 42500,
      maturityDate: '2060-08-10',
      valuationHistory: [
        { id: generateUUID(), date: '2020-08-10', value: 520000, note: 'Paid-up value' },
        { id: generateUUID(), date: '2025-08-10', value: 650000, note: 'Current surrender / fund value' },
      ],
      notes: '₹3 Crore protection cover. Nominee: Spouse.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'KSFE Government Registered Chit Fund (50 Months)',
      type: 'chit_fund',
      currentValue: 550000,
      currency: baseCurrency,
      purchaseDate: '2023-09-10',
      purchasePrice: 480000,
      maturityDate: '2027-11-10',
      valuationHistory: [
        { id: generateUUID(), date: '2023-09-10', value: 480000, note: 'Paid installments' },
        { id: generateUUID(), date: '2025-08-10', value: 550000, note: 'Accumulated dividend share + principal' },
      ],
      notes: 'State government backed chit fund.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Early Stage Angel Investment / Startup Equity SAFE',
      type: 'other',
      currentValue: 1400000,
      currency: baseCurrency,
      purchaseDate: '2023-12-01',
      purchasePrice: 800000,
      valuationHistory: [
        { id: generateUUID(), date: '2023-12-01', value: 800000, note: 'Seed round SAFE note' },
        { id: generateUUID(), date: '2025-06-15', value: 1400000, note: 'Series A marked-up valuation' },
      ],
      notes: 'Fintech SaaS platform angel round.',
      updatedAt: nowISO,
    },
  ];

  // 8. Liabilities (Comprehensive Coverage across ALL 8 Liability Types ~ ₹1.15 Cr)
  const liabilities: Liability[] = [
    {
      id: generateUUID(),
      vaultId,
      name: 'HDFC Bank Home Loan (Penthouse)',
      lender: 'HDFC Bank',
      type: 'home_loan',
      principalAmount: 11000000,
      outstandingBalance: 7800000,
      interestRate: 8.45,
      emiAmount: 84500,
      nextDueDate: addDays(5),
      tenureRemainingMonths: 132,
      currency: baseCurrency,
      interestType: 'floating',
      benchmarkName: 'RBI Repo Rate',
      benchmarkRate: 6.50,
      spread: 1.95,
      notes: 'Linked to RBI Repo Benchmark Rate. Part-prepayment allowed with 0 penalty.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'ICICI Bank Auto Loan (BMW X1)',
      lender: 'ICICI Bank',
      type: 'car_loan',
      principalAmount: 2400000,
      outstandingBalance: 1450000,
      interestRate: 8.95,
      emiAmount: 42500,
      nextDueDate: addDays(10),
      tenureRemainingMonths: 38,
      currency: baseCurrency,
      notes: 'Auto-debit mandate on HDFC Imperia account.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'SBI Scholar Education Loan (Executive MBA)',
      lender: 'State Bank of India',
      type: 'education_loan',
      principalAmount: 1200000,
      outstandingBalance: 720000,
      interestRate: 8.15,
      emiAmount: 18500,
      nextDueDate: addDays(14),
      tenureRemainingMonths: 44,
      currency: baseCurrency,
      notes: 'Section 80E interest tax deduction eligible.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Axis Bank Flexi Personal Loan',
      lender: 'Axis Bank',
      type: 'personal_loan',
      principalAmount: 900000,
      outstandingBalance: 650000,
      interestRate: 10.75,
      emiAmount: 21200,
      nextDueDate: addDays(17),
      tenureRemainingMonths: 36,
      currency: baseCurrency,
      notes: 'Home interior renovation facility.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Muthoot Sovereign Gold Overdraft',
      lender: 'Muthoot Finance',
      type: 'gold_loan',
      principalAmount: 500000,
      outstandingBalance: 350000,
      interestRate: 9.25,
      emiAmount: 10500,
      nextDueDate: addDays(20),
      tenureRemainingMonths: 24,
      currency: baseCurrency,
      notes: 'Working capital bridge facility.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'HDFC Infinia SmartEMI Conversion',
      lender: 'HDFC Credit Cards',
      type: 'credit_card',
      principalAmount: 300000,
      outstandingBalance: 230000,
      interestRate: 13.0,
      emiAmount: 14800,
      nextDueDate: addDays(9),
      tenureRemainingMonths: 18,
      currency: baseCurrency,
      notes: 'MacBook Pro & Studio Display 18M EMI.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Family Bridge Loan (Rakesh Uncle)',
      lender: 'Rakesh Patel (Family)',
      type: 'family_peer',
      category: 'Family Loan',
      principalAmount: 300000,
      outstandingBalance: 200000,
      interestRate: 0,
      emiAmount: 25000,
      nextDueDate: addDays(25),
      tenureRemainingMonths: 8,
      currency: baseCurrency,
      notes: 'Interest-free family bridge loan.',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Bajaj Finserv Zero-Cost Appliance EMI',
      lender: 'Bajaj Finserv',
      type: 'other',
      principalAmount: 150000,
      outstandingBalance: 100000,
      interestRate: 0,
      emiAmount: 12500,
      nextDueDate: addDays(11),
      tenureRemainingMonths: 8,
      currency: baseCurrency,
      notes: 'Solar inverter & battery backup zero-cost EMI.',
      updatedAt: nowISO,
    },
  ];

  // 9. Planned Expenses
  const plannedExpenses: PlannedExpense[] = [
    {
      id: generateUUID(),
      vaultId,
      name: 'House Rent (Indiranagar 2BHK)',
      amount: 28000,
      dueDate: addDays(4),
      recurrence: 'monthly',
      categoryId: catRent.id,
      accountId: accHdfc.id,
      status: 'pending',
      notes: 'Due to landlord Mr. Raman via NEFT',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Zerodha Nifty 50 Index SIP',
      amount: 10000,
      dueDate: addDays(8),
      recurrence: 'monthly',
      categoryId: catInvestments.id,
      accountId: accHdfc.id,
      status: 'pending',
      notes: 'Auto-debit mandate',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'HDFC Car Loan EMI',
      amount: 8420,
      dueDate: addDays(5),
      recurrence: 'monthly',
      accountId: accHdfc.id,
      status: 'pending',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Jio 5G Fiber Broadband',
      amount: 1180,
      dueDate: addDays(12),
      recurrence: 'monthly',
      categoryId: catUtilities.id,
      accountId: accPaytm.id,
      status: 'pending',
      notes: '300 Mbps unlimited plan',
      updatedAt: nowISO,
    },
    {
      id: generateUUID(),
      vaultId,
      name: 'Netflix 4K Premium',
      amount: 649,
      dueDate: addDays(18),
      recurrence: 'monthly',
      categoryId: catDining.id,
      accountId: accSbiCard.id,
      status: 'pending',
      updatedAt: nowISO,
    },
  ];

  return {
    accounts,
    transactions,
    categories,
    peopleLedger,
    budgets,
    goals,
    assets,
    liabilities,
    plannedExpenses,
  };
}
