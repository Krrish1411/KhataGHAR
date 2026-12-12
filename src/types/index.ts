// TypeScript Data Model Interfaces for Khata Ghar

export type NumberFormatType = 'indian' | 'international';
export type CurrencyCode = string; // 'INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'CAD', etc.

export interface DecoyVaultConfig {
  enabled: boolean;
  pinHash: string; // SHA-256 hex of decoy pin
  mode: 'full_dummy' | 'mirror_scaled';
  scaleFactor?: number; // e.g. 25x or 50x
  encryptedSnapshot?: {
    iv: string;
    ciphertext: string;
  };
}

export interface VaultMeta {
  id: string; // UUID plaintext
  name: string;
  salt: string; // Hex or base64 encoded salt for PBKDF2
  verifier: string; // Encrypted known string to verify password
  iterations?: number; // PBKDF2 iteration count (default: 600,000)
  createdAt: string; // ISO string
  currency: CurrencyCode; // Base currency, e.g. 'INR'
  numberFormat: NumberFormatType;
  fyStartMonth: number; // 4 for April (Indian FY), 1 for January (CY)
  isPrimary: boolean;
  includeInFamilyOverview: boolean;
  autoLockMinutes: number; // e.g. 5
  exchangeRates: Record<CurrencyCode, number>; // e.g. { USD: 86.5, EUR: 92.0, GBP: 110.0 }
  decoyConfig?: DecoyVaultConfig;
  isDemo?: boolean;
  showPersonalBorrowingsInLiabilities?: boolean; // Default: true — show People-Ledger borrowed entries in Liabilities tab
  customShortcuts?: Record<string, string>; // User customized keyboard shortcuts mapped by action ID
  isMerged?: boolean; // True if this is a consolidated merged multi-vault
  mergedSourceVaultIds?: string[]; // IDs of the constituent source vaults merged into this enclave
}

export type AccountType = 'bank' | 'cash' | 'credit_card' | 'wallet' | 'upi' | 'investment' | 'other';
export type AccountTag = 'personal' | 'household';

export interface Account {
  id: string;
  vaultId: string;
  name: string;
  type: AccountType;
  currency: CurrencyCode;
  balance: number;
  initialBalance?: number;
  balanceAsOfDate?: string; // YYYY-MM-DD baseline date
  isVisibleOnDashboard: boolean;
  tag: AccountTag;
  institutionName?: string;
  accountNumberLast4?: string;
  color?: string;
  notes?: string;
  documentIds?: string[];
  updatedAt: string;
}

export type TransactionType = 'expense' | 'income' | 'transfer';
export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface TransactionSplit {
  id: string;
  amount: number;
  categoryId?: string;
  linkedAssetId?: string;
  linkedLiabilityId?: string;
  note?: string;
}

export interface Transaction {
  id: string;
  vaultId: string;
  date: string; // YYYY-MM-DD
  amount: number;
  type: TransactionType;
  currency: CurrencyCode;
  accountId: string;
  toAccountId?: string; // For transfers
  categoryId?: string;
  subcategoryId?: string;
  note?: string;
  tags?: string[];
  isRecurring?: boolean;
  recurringFrequency?: RecurringFrequency;
  lastGeneratedDate?: string;
  documentIds?: string[];
  rawSource?: string; // For imported transactions
  referenceNumber?: string;
  // Linked Asset or Liability for investments and loan paydowns
  linkedAssetId?: string;
  linkedLiabilityId?: string;
  linkedPeopleEntryId?: string;
  linkedSettlementId?: string;
  trancheId?: string;
  subType?: 'investment' | 'debt_payment' | 'regular' | 'asset_sale' | 'loan_received' | 'people_settlement';
  isInitialPurchase?: boolean;
  isSaleTrancheHandled?: boolean;
  // Split Transaction Support
  splits?: TransactionSplit[];
  // Import Batch Rollback Tag
  importBatchId?: string;
  // Asset Realized Capital Gain/Loss
  realizedGain?: number;
  units?: number;
  unitPrice?: number;
  accrualMonth?: string; // e.g. '2026-08' for budget month matching
  // Third-party payment support
  paidByContactId?: string;
  paidByContactName?: string;
  // Multi-Party Group Split Support
  groupSplit?: {
    totalBill: number;
    yourShare: number;
    splits: Array<{ contactName: string; amount: number }>;
  };
  // TODO(phase-I): I1 optional spentBy?: string ("who spent" chooser after 2 weeks of Simple Mode usage)
  updatedAt: string;
}

export interface Category {
  id: string;
  vaultId: string;
  name: string;
  type: 'income' | 'expense';
  parentId?: string; // For subcategories
  icon: string; // Lucide icon name
  color?: string;
  isEssential: boolean; // Essential vs Discretionary
  isStarter?: boolean;
  hidden?: boolean; // If true, category won't show in dropdowns
  updatedAt: string;
}

export type PeopleEntryType = 'lent' | 'borrowed' | 'holding';
export type PeopleEntryStatus = 'open' | 'partially_settled' | 'closed';

export interface SettlementRecord {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  note?: string;
  accountId?: string; // Connected account for auto transaction logging
  importBatchId?: string; // Import batch tracking for clean rollback
}

export interface PeopleLedgerEntry {
  id: string;
  vaultId: string;
  contactName: string;
  contactPhone?: string;
  accountId?: string; // Account where the held/lent/borrowed money is stored or transacted
  type: PeopleEntryType;
  amount: number;
  currency: CurrencyCode;
  date: string; // YYYY-MM-DD
  dueDate?: string;
  hasInterest?: boolean;
  interestRate?: number; // Annual %
  status: PeopleEntryStatus;
  notes?: string;
  settlements: SettlementRecord[];
  importBatchId?: string; // Import batch tracking for clean rollback
  // Custodial Asset Holding Location Tracking
  heldInType?: 'account' | 'asset' | 'unallocated';
  linkedAssetId?: string; // Asset where held funds are invested/parked (e.g. Liquid MF, Gold, FD)
  documentIds?: string[];
  updatedAt: string;
}

export type BudgetPeriod = 'monthly' | 'quarterly' | 'yearly' | 'custom';

export interface Budget {
  id: string;
  vaultId: string;
  categoryId: string;
  period: BudgetPeriod;
  amount: number;
  rollover: boolean;
  startDate?: string;
  endDate?: string;
  updatedAt: string;
}

export interface SavingsGoal {
  id: string;
  vaultId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD
  currency: CurrencyCode;
  category?: string;
  notes?: string;
  icon?: string;
  isCompleted?: boolean;
  deductFromAvailableToSpend?: boolean; // When true, unfulfilled target is deducted from Available to Spend (Hero Green Box)
  linkedAccountId?: string;
  documentIds?: string[];
  updatedAt: string;
}

export type DueKind = 'bill' | 'emi' | 'sip' | 'premium' | 'doc_expiry' | 'iou' | 'subscription';

export interface PlannedExpense {
  id: string;
  vaultId: string;
  name: string;
  amount: number;
  dueDate: string; // YYYY-MM-DD
  recurrence: 'once' | 'monthly' | 'yearly';
  categoryId?: string | null;
  accountId?: string | null;
  status: 'pending' | 'paid' | 'cancelled';
  paidDate?: string;
  notes?: string;
  reminderEnabled?: boolean;
  reminderDaysBefore?: number; // 0 = on due date, 1 = 1 day before, 2 = 2 days before, etc.
  kind?: DueKind;
  autoCreated?: boolean;
  linkedLiabilityId?: string;
  linkedAssetId?: string;
  linkedDocumentId?: string;
  linkedPeopleEntryId?: string;
  linkedGoalId?: string;
  updatedAt: string;
}

export type AssetType =
  | 'property'
  | 'vehicle'
  | 'gold'
  | 'fd_rd'
  | 'mutual_fund'
  | 'stock'
  | 'epf_ppf_nps'
  | 'insurance'
  | 'chit_fund'
  | 'other';

export interface ValuationLog {
  id: string;
  date: string; // YYYY-MM-DD
  value: number;
  note?: string;
}

export interface AssetTranche {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number; // Purchase price / invested capital
  units?: number; // Shares, mutual fund units, gold grams
  unitPrice?: number; // NAV or price per unit at purchase
  transactionId?: string; // Linked bank ledger transaction ID
  note?: string;
  type?: 'buy' | 'sell';
  realizedGain?: number;
}

export interface Asset {
  id: string;
  vaultId: string;
  name: string;
  type: AssetType;
  currentValue: number;
  currency: CurrencyCode;
  purchaseDate?: string;
  purchasePrice?: number;
  valuationHistory: ValuationLog[];
  notes?: string;
  documentIds?: string[];
  premiumDueDate?: string; // For insurance / recurring policies
  premiumAmount?: number;
  maturityDate?: string;
  // Multi-lot / SIP capabilities
  tranches?: AssetTranche[];
  totalUnits?: number;
  currentUnitPrice?: number; // Current NAV / market price per unit
  isSip?: boolean;
  sipMonthlyAmount?: number;
  sipDayOfMonth?: number;
  totalDividends?: number;
  importBatchId?: string; // Import batch tracking for clean rollback
  // Custodial Asset Tagging (Asset held on behalf of someone)
  custodialContactName?: string;
  custodialAmount?: number;
  updatedAt: string;
}

export type LiabilityType =
  | 'home_loan'
  | 'car_loan'
  | 'personal_loan'
  | 'education_loan'
  | 'credit_card'
  | 'gold_loan'
  | 'family_peer'
  | 'other';

export interface Liability {
  id: string;
  vaultId: string;
  name: string;
  type: LiabilityType;
  category?: string; // e.g. 'Sister Loan', 'Family Debt', 'Hand Loan'
  lender: string;
  principalAmount: number;
  outstandingBalance: number;
  interestRate: number; // Annual % (Effective APR)
  emiAmount: number;
  nextDueDate?: string; // YYYY-MM-DD
  tenureRemainingMonths?: number;
  currency: CurrencyCode;
  notes?: string;
  documentIds?: string[];
  // Floating Rate Support
  interestType?: 'fixed' | 'floating';
  benchmarkName?: string; // e.g. 'RBI Repo Rate'
  benchmarkRate?: number; // e.g. 6.50
  spread?: number; // e.g. 2.05
  importBatchId?: string;
  updatedAt: string;
}

export type LinkedEntityType =
  | 'transaction'
  | 'asset'
  | 'liability'
  | 'goal'
  | 'people'
  | 'account'
  | 'note'
  | 'none';

export interface DocumentLink {
  entityType: LinkedEntityType;
  entityId: string;
  entityName?: string;
  linkedAt: string;
}

export interface DocumentFolder {
  id: string;
  vaultId?: string;
  name: string;
  icon?: string;
  color?: string;
  isSystem?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface DocumentPayload {
  id: string; // Matches document id
  vaultId: string;
  dataUrl: string; // Full uncompressed or optimized base64 payload
  updatedAt: string;
}

export interface DocumentRecord {
  id: string;
  vaultId: string;
  name: string;
  fileType: string;
  fileSize: number; // in bytes, max 50MB
  thumbnailUrl?: string; // Light ~15KB preview thumbnail for ultra-fast gallery loading
  dataUrl?: string; // Optional for backwards compatibility, lazy-loaded on demand from doc_payload
  isUncompressed?: boolean; // True if user selected Original Uncompressed
  folderId?: string; // Built-in: 'receipts' | 'deeds' | 'loans' | 'people' | 'bank' | 'tax' | 'unfiled' or custom UUID
  tags?: string[];
  notes?: string;
  linkedType: LinkedEntityType; // Primary link for backward compatibility
  linkedId?: string;
  links?: DocumentLink[]; // Multi-entity linkage
  expiryDate?: string;
  createdAt: string;
  updatedAt: string;
}

// Encrypted Financial Notes Models
export interface NoteFolder {
  id: string;
  vaultId: string;
  name: string;
  icon?: string;
  color?: string;
  isDefault?: boolean;
  updatedAt: string;
}

export interface NoteAttachment {
  id: string;
  name: string;
  type: 'image' | 'pdf' | 'document' | 'video' | 'audio';
  size: number;
  mimeType?: string;
  dataUrl: string; // Base64 data url, encrypted in blob
  wasCompressed?: boolean;
  createdAt?: string;
}

export interface VaultNote {
  id: string;
  vaultId: string;
  folderId: string; // e.g. 'all', 'tax', 'bank', 'nominees', 'investments', 'agreements', or custom
  title: string;
  content: string; // Markdown or rich text
  tags: string[];
  isPinned: boolean;
  color?: string;
  icon?: string;
  attachments?: NoteAttachment[];
  createdAt: string;
  updatedAt: string;
}

export type RecordType =
  | 'account'
  | 'transaction'
  | 'category'
  | 'people'
  | 'budget'
  | 'goal'
  | 'asset'
  | 'liability'
  | 'document'
  | 'doc_payload'
  | 'doc_folder'
  | 'plan'
  | 'note'
  | 'folder';

// Encrypted Row in Dexie IndexedDB
export interface EncryptedRecord {
  id: string; // Plaintext UUID
  vaultId: string; // Plaintext UUID
  type: RecordType;
  iv: string; // Hex / Base64 IV
  ciphertext: string; // Base64 encrypted JSON
  updatedAt: string;
}

// Decrypted In-Memory Store for active vault
export interface VaultData {
  accounts: Account[];
  transactions: Transaction[];
  categories: Category[];
  peopleLedger: PeopleLedgerEntry[];
  budgets: Budget[];
  goals: SavingsGoal[];
  assets: Asset[];
  liabilities: Liability[];
  documents: DocumentRecord[];
  documentFolders?: DocumentFolder[];
  plannedExpenses?: PlannedExpense[];
  notes?: VaultNote[];
  folders?: NoteFolder[];
}

export interface FinancialRatios {
  savingsRate: number; // %
  expenseToIncomeRatio: number;
  debtToIncomeRatio: number; // EMI / Income
  essentialSpendRatio: number; // Essential / Total Spend
  discretionarySpendRatio: number;
  averageDailySpend: number;
  averageTransactionSize: number;
  burnRateMonthly: number;
  runwayMonths: number;
  emergencyFundCoverageMonths: number;
  netWorthGrowthMoM: number;
  netWorthGrowthYoY: number;
  investmentRate: number; // Total Invested / Total Income
  liquidityRatio: number; // Liquid Assets / Short-term liabilities
  peopleNetPosition: number; // Lent - Borrowed
  recurringExpenseRatio: number;
  assetToDebtRatio: number; // Total Assets / Total Debt
}

export interface HealthScoreBreakdown {
  score: number; // 0 - 100
  rating: 'Critical' | 'Fair' | 'Good' | 'Strong' | 'Excellent';
  savingsRateScore: { value: number; score: number; weight: number; status: string; advice: string };
  debtToIncomeScore: { value: number; score: number; weight: number; status: string; advice: string };
  emergencyFundScore: { value: number; score: number; weight: number; status: string; advice: string };
  budgetAdherenceScore: { value: number; score: number; weight: number; status: string; advice: string };
  netWorthTrendScore: { value: number; score: number; weight: number; status: string; advice: string };
  keyStrengths: string[];
  keyImprovements: string[];
  rule503020?: {
    needsPercent: number;
    wantsPercent: number;
    savingsPercent: number;
    isOptimal: boolean;
  };
}

export * from './updater';
