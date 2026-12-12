import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '../common/Modal';
import { useVault } from '../../context/VaultContext';
import { formatDateISO } from '../../utils/dates';
import type { TransactionType, RecurringFrequency, TransactionSplit } from '../../types';
import { AssetModal } from '../assets/AssetModal';
import { LiabilityModal } from '../liabilities/LiabilityModal';
import { AccountModal } from '../accounts/AccountModal';
import { ContactSelect } from '../people/ContactSelect';
import { ContactModal } from '../people/ContactModal';
import {
  Users,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Check,
  Repeat,
  Tag,
  TrendingUp,
  TrendingDown,
  Landmark,
  Calendar,
  Wallet,
  Sparkles,
  Split,
  Plus,
  Trash2,
  AlertCircle,
  Search,
  UserPlus,
  Share2,
  Palette,
  CheckCircle2,
  ChevronDown,
  Paperclip,
  StickyNote,
} from 'lucide-react';
import { IconRenderer, getCategoryEmoji, suggestCategoryIcon } from '../common/IconRenderer';
import { CategoryModal } from '../categories/CategoryModal';
import { AttachmentField, type AttachmentItem } from '../documents/AttachmentField';
import { StyledDatePicker } from '../common/StyledDatePicker';
import { StyledSelect } from '../common/StyledSelect';
import { evaluateBasicMath } from '../../utils/mathEval';
import { ExpensePresetChips } from './ExpensePresetChips';

export type TransactionEntryMode = 'expense' | 'income' | 'transfer' | 'invest' | 'redeem' | 'debt_payment' | 'people';

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialType?: TransactionEntryMode;
  initialAccountId?: string;
}

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  isOpen,
  onClose,
  initialType = 'expense',
  initialAccountId,
}) => {
  const {
    activeVault,
    accounts,
    transactions,
    categories,
    assets,
    liabilities,
    addTransaction,
    addCategory,
    addPeopleEntry,
    addSettlement,
    peopleLedger,
    sellAsset,
    updateLiability,
    addDocument,
    linkDocumentToEntity,
  } = useVault();

  const [entryMode, setEntryMode] = useState<TransactionEntryMode>(initialType);
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [selectedLiabilityId, setSelectedLiabilityId] = useState('');
  const [peopleType, setPeopleType] = useState<'lent' | 'borrowed' | 'holding' | 'holding_returned' | 'lent_repaid' | 'borrowed_repaid'>('lent');
  const [contactName, setContactName] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [units, setUnits] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [date, setDate] = useState(formatDateISO(new Date()));
  const [note, setNote] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringFrequency, setRecurringFrequency] = useState<RecurringFrequency>('monthly');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Sub-mode states
  const [investSubMode, setInvestSubMode] = useState<'buy' | 'sell'>('buy');
  const [saleUnits, setSaleUnits] = useState('');
  const [salePricePerUnit, setSalePricePerUnit] = useState('');
  const [debtSubMode, setDebtSubMode] = useState<'emi' | 'repayment' | 'received'>('emi');

  // Inline modal states (open nested modals without leaving QuickAdd)
  const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);
  const [isLiabilityModalOpen, setIsLiabilityModalOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [accountModalTarget, setAccountModalTarget] = useState<'from' | 'to'>('from');

  // Paid by Contact State (Someone else paid for my expense directly)
  const [isPaidByContact, setIsPaidByContact] = useState(false);
  const [paidByContactName, setPaidByContactName] = useState('');

  // Progressive disclosure toggles (keeps QuickAdd compact and simple on open)
  const [showNoteTag, setShowNoteTag] = useState(false);
  const [showAttachment, setShowAttachment] = useState(false);
  const [showRecurring, setShowRecurring] = useState(false);
  const [showPaidByOther, setShowPaidByOther] = useState(false);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [showKeypad, setShowKeypad] = useState(true);

  // Group Split State (Trip Splitter)
  const [isGroupSplitMode, setIsGroupSplitMode] = useState(false);
  const [myShareAmount, setMyShareAmount] = useState('');
  const [groupMembers, setGroupMembers] = useState<Array<{ id: string; contactName: string; amount: string }>>([
    { id: 'gm_1', contactName: '', amount: '' },
  ]);

  // Split Transaction State (Multi-category)
  const [isSplitMode, setIsSplitMode] = useState(false);
  const [splits, setSplits] = useState<
    Array<{
      id: string;
      amount: string;
      categoryId: string;
      note: string;
      linkedLiabilityId?: string;
      linkedAssetId?: string;
    }>
  >([]);

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId),
    [assets, selectedAssetId]
  );
  const selectedLiability = useMemo(
    () => liabilities.find((l) => l.id === selectedLiabilityId),
    [liabilities, selectedLiabilityId]
  );

  useEffect(() => {
    if (!isOpen) return;
    setEntryMode(initialType);
    setAmount('');
    setDate(formatDateISO(new Date()));
    setNote('');
    setTagInput('');
    setIsRecurring(false);
    setError('');
    setUnits('');
    setUnitPrice('');
    setContactName('');
    setDueDate('');
    setPeopleType('lent');
    setIsSplitMode(false);
    setSplits([]);
    setIsPaidByContact(false);
    setPaidByContactName('');
    setIsGroupSplitMode(false);
    setMyShareAmount('');
    setGroupMembers([{ id: 'gm_1', contactName: '', amount: '' }]);
    setInvestSubMode('buy');
    setSaleUnits('');
    setSalePricePerUnit('');
    setDebtSubMode('emi');
    setShowNoteTag(false);
    setShowAttachment(false);
    setShowRecurring(false);
    setShowPaidByOther(false);
    setShowCategoryDropdown(false);

    if (accounts.length > 0) {
      let preferredAccId = accounts[0].id;
      if (initialAccountId && accounts.some((a) => a.id === initialAccountId)) {
        preferredAccId = initialAccountId;
      } else {
        try {
          const lastUsed = localStorage.getItem('growledger_last_account_id');
          if (lastUsed && accounts.some((a) => a.id === lastUsed)) {
            preferredAccId = lastUsed;
          }
        } catch {
          // ignore
        }
      }
      setAccountId(preferredAccId);
      const otherAcc = accounts.find((a) => a.id !== preferredAccId);
      setToAccountId(otherAcc ? otherAcc.id : '');
    }
    if (assets.length > 0) {
      setSelectedAssetId(assets[0].id);
    }
    if (liabilities.length > 0) {
      setSelectedLiabilityId(liabilities[0].id);
    }
  }, [isOpen, initialType, initialAccountId, accounts, assets, liabilities]);

  const [categorySearch, setCategorySearch] = useState('');

  const cats = useMemo(() => {
    return categories.filter((c) => c.type === (entryMode === 'income' ? 'income' : 'expense') && !c.parentId && !c.hidden);
  }, [categories, entryMode]);

  const visibleCats = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return cats;
    return cats.filter((c) => c.name.toLowerCase().includes(q));
  }, [cats, categorySearch]);

  // Top 4 most frequently used categories for clean non-overwhelming quick chips
  const frequentCats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.categoryId) {
        counts.set(tx.categoryId, (counts.get(tx.categoryId) || 0) + 1);
      }
    }
    const sorted = [...cats].sort((a, b) => (counts.get(b.id) || 0) - (counts.get(a.id) || 0));
    const top4 = sorted.slice(0, 4);
    if (categoryId && !top4.some((c) => c.id === categoryId)) {
      const selected = cats.find((c) => c.id === categoryId);
      if (selected) return [selected, ...top4.slice(0, 3)];
    }
    return top4;
  }, [cats, transactions, categoryId]);

  const handleCreateCategory = async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      const catType = entryMode === 'income' ? 'income' : 'expense';
      const newCat = await addCategory({
        name: trimmed,
        type: catType,
        icon: suggestCategoryIcon(trimmed, catType),
        color: catType === 'income' ? '#10b981' : '#f43f5e',
        isEssential: false,
      });
      setCategoryId(newCat.id);
      setCategorySearch('');
    } catch (err) {
      console.error('Failed to create category:', err);
    }
  };

  useEffect(() => {
    if ((entryMode === 'expense' || entryMode === 'income') && cats.length > 0) {
      if (!categoryId || !cats.some((c) => c.id === categoryId)) {
        setCategoryId(cats[0].id);
      }
    } else {
      setCategoryId('');
    }
  }, [cats, entryMode, categoryId]);

  const parseSmartAmount = (val: string): number => {
    const clean = val.trim().toLowerCase().replace(/,/g, '');
    if (!clean) return NaN;
    if (clean.endsWith('cr')) {
      const num = parseFloat(clean.replace('cr', '').trim());
      return isNaN(num) ? NaN : num * 10000000;
    }
    if (clean.endsWith('l') || clean.endsWith('lac') || clean.endsWith('lakh')) {
      const num = parseFloat(clean.replace(/l(ac|akh)?/, '').trim());
      return isNaN(num) ? NaN : num * 100000;
    }
    if (clean.endsWith('k')) {
      const num = parseFloat(clean.replace('k', '').trim());
      return isNaN(num) ? NaN : num * 1000;
    }
    if (/[+\-*/×÷%()]/.test(clean)) {
      const mathRes = evaluateBasicMath(clean);
      if (mathRes !== null && Number.isFinite(mathRes)) return mathRes;
    }
    return parseFloat(clean);
  };

  const parsedNum = parseSmartAmount(amount);
  const parsedAmountFormatted =
    !isNaN(parsedNum) && parsedNum > 0
      ? parsedNum.toLocaleString('en-IN', { maximumFractionDigits: 2 })
      : null;

  // Toggle Split Transaction Mode
  const handleToggleSplit = () => {
    if (!isSplitMode) {
      const numTotal = parseSmartAmount(amount);
      const half = !isNaN(numTotal) && numTotal > 0 ? (numTotal / 2).toFixed(2) : '';
      const rem = !isNaN(numTotal) && numTotal > 0 ? (numTotal - parseFloat(half)).toFixed(2) : '';
      setIsSplitMode(true);
      setSplits([
        {
          id: 'sp_1',
          amount: half,
          categoryId: categoryId || (cats[0]?.id || ''),
          note: 'Portion 1',
        },
        {
          id: 'sp_2',
          amount: rem,
          categoryId: cats[1]?.id || (cats[0]?.id || ''),
          note: 'Portion 2',
        },
      ]);
    } else {
      setIsSplitMode(false);
    }
  };

  const handleAddSplitRow = () => {
    const numTotal = parseSmartAmount(amount) || 0;
    const currentSum = splits.reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0);
    const rem = Math.max(0, Math.round((numTotal - currentSum) * 100) / 100);

    setSplits((prev) => [
      ...prev,
      {
        id: `sp_${Date.now()}`,
        amount: rem > 0 ? String(rem) : '',
        categoryId: cats[0]?.id || '',
        note: `Split #${prev.length + 1}`,
      },
    ]);
  };

  const handleRemoveSplitRow = (id: string) => {
    if (splits.length <= 2) {
      setError('A split transaction requires at least 2 portions.');
      return;
    }
    setSplits((prev) => prev.filter((s) => s.id !== id));
  };

  const handleUpdateSplit = (
    id: string,
    field: 'amount' | 'categoryId' | 'note' | 'linkedLiabilityId' | 'linkedAssetId',
    val: string
  ) => {
    setSplits((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [field]: val } : s))
    );
  };

  const handleQuickAddAmount = (addVal: number) => {
    const current = parseSmartAmount(amount);
    const nextVal = isNaN(current) || current <= 0 ? addVal : current + addVal;
    setAmount(String(nextVal));
  };

  const handleKeypadPress = (key: string) => {
    if (key === 'C') {
      setAmount('');
      return;
    }
    if (key === '⌫') {
      setAmount((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '.' && amount.includes('.')) return;
    setAmount((prev) => (prev === '0' && key !== '.' ? key : prev + key));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseSmartAmount(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Please enter a valid amount (e.g. 500, 10k, 2.5L)');
      return;
    }

    if (!accountId) {
      setError('Please select an account');
      return;
    }

    if (entryMode === 'people') {
      if (!contactName.trim()) {
        setError('Please enter contact / person name');
        return;
      }
      setIsSubmitting(true);
      setError('');
      try {
        const cName = contactName.trim();
        const cNameLower = cName.toLowerCase();
        const isSettlement = ['holding_returned', 'lent_repaid', 'borrowed_repaid'].includes(peopleType);

        if (isSettlement) {
          const targetType = peopleType === 'holding_returned' ? 'holding' : peopleType === 'lent_repaid' ? 'lent' : 'borrowed';
          // Find open entry of this contact and type
          const openEntry = peopleLedger.find(
            (p) =>
              p.contactName.trim().toLowerCase() === cNameLower &&
              (p.type === targetType || (targetType === 'holding' && p.type === 'lent') || (targetType === 'lent' && p.type === 'holding')) &&
              p.status !== 'closed'
          );

          if (openEntry) {
            await addSettlement(openEntry.id, {
              amount: numAmount,
              date,
              accountId: accountId || undefined,
              note: note.trim() || undefined,
            });
          } else {
            // No existing open entry: record as new closed entry
            const created = await addPeopleEntry({
              contactName: cName,
              type: targetType,
              amount: numAmount,
              currency: activeVault?.currency || 'INR',
              date,
              notes: note.trim() || undefined,
            });
            await addSettlement(created.id, {
              amount: numAmount,
              date,
              accountId: accountId || undefined,
              note: note.trim() || undefined,
            });
          }
        } else {
          await addPeopleEntry({
            contactName: cName,
            type: peopleType as 'lent' | 'borrowed' | 'holding',
            amount: numAmount,
            currency: activeVault?.currency || 'INR',
            date,
            accountId: accountId || undefined,
            dueDate: dueDate || undefined,
            notes: note.trim() || undefined,
          });
        }
        onClose();
        return;
      } catch (err: any) {
        setError(err?.message || 'Failed to record people entry');
        setIsSubmitting(false);
        return;
      }
    }

    if (entryMode === 'transfer' && (!toAccountId || toAccountId === accountId)) {
      setError('Please select a different destination account');
      return;
    }

    if (entryMode === 'invest') {
      if (investSubMode === 'buy' && !selectedAssetId) {
        setError('Please select an asset to invest into');
        return;
      }
      if (investSubMode === 'sell' && !selectedAssetId) {
        setError('Please select an asset to sell/redeem');
        return;
      }
    }

    if (entryMode === 'redeem') {
      if (!selectedAssetId) {
        setError('Please select an asset to redeem/sell');
        return;
      }
    }

    if (entryMode === 'debt_payment' && !selectedLiabilityId) {
      setError('Please select a loan/liability');
      return;
    }

    if (entryMode === 'expense' && isGroupSplitMode) {
      const myShare = parseFloat(myShareAmount) || 0;
      const validMembers = groupMembers.filter((m) => m.contactName.trim() && (parseFloat(m.amount) || 0) > 0);
      if (validMembers.length === 0) {
        setError('Please add at least one group member / friend with a share amount.');
        return;
      }
      const friendsSum = validMembers.reduce((s, m) => s + (parseFloat(m.amount) || 0), 0);
      const totalSplit = Math.round((myShare + friendsSum) * 100) / 100;
      if (Math.abs(totalSplit - numAmount) > 0.05) {
        setError(`Group split total (₹${totalSplit.toFixed(2)}) must equal total bill amount (₹${numAmount.toFixed(2)}). Difference: ₹${(numAmount - totalSplit).toFixed(2)}`);
        return;
      }
    }

    if (entryMode === 'expense' && isPaidByContact) {
      if (!paidByContactName.trim()) {
        setError('Please select who paid for this expense.');
        return;
      }
    }

    let parsedSplitsList: TransactionSplit[] | undefined = undefined;
    if (isSplitMode) {
      const splitSum = splits.reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0);
      if (Math.abs(splitSum - numAmount) > 0.05) {
        setError(`Split items sum (₹${splitSum.toLocaleString('en-IN')}) must equal the total amount (₹${numAmount.toLocaleString('en-IN')}). Difference: ₹${(numAmount - splitSum).toFixed(2)}`);
        return;
      }
      parsedSplitsList = splits.map((s) => ({
        id: s.id,
        amount: Math.round((parseFloat(s.amount) || 0) * 100) / 100,
        categoryId: s.categoryId || undefined,
        linkedAssetId: s.linkedAssetId || undefined,
        linkedLiabilityId: s.linkedLiabilityId || undefined,
        note: s.note.trim() || undefined,
      }));
    }

    setIsSubmitting(true);
    setError('');

    try {
      const parsedTags = tagInput
        .split(/[,#\s]+/)
        .map((t) => t.trim())
        .filter((t) => t.length > 0);

      const parsedUnits = units ? parseFloat(units) : undefined;
      const parsedUnitPrice = unitPrice ? parseFloat(unitPrice) : undefined;

      // --- EXPENSE: GROUP / TRIP SPLIT ---
      if (entryMode === 'expense' && isGroupSplitMode) {
        const myShare = parseFloat(myShareAmount) || 0;
        const validMembers = groupMembers.filter((m) => m.contactName.trim() && (parseFloat(m.amount) || 0) > 0);
        const others = validMembers.map((m) => ({
          contactName: m.contactName.trim(),
          amount: Math.round((parseFloat(m.amount) || 0) * 100) / 100,
        }));

        // 1. Record total bill expense transaction debited from account
        await addTransaction({
          date,
          amount: numAmount,
          type: 'expense',
          currency: activeVault?.currency || 'INR',
          accountId,
          categoryId: categoryId || undefined,
          note: `[Group Split] ${note.trim() || 'Trip / Group Bill'} (My Share: ₹${myShare})`.trim(),
          tags: [...(parsedTags.length > 0 ? parsedTags : []), 'group-split'],
          groupSplit: {
            totalBill: numAmount,
            yourShare: myShare,
            splits: others,
          },
        });

        // 2. Automatically record lent receivable in peopleLedger for each friend
        for (const member of others) {
          await addPeopleEntry({
            contactName: member.contactName,
            type: 'lent',
            amount: member.amount,
            currency: activeVault?.currency || 'INR',
            date,
            accountId,
            notes: `Group split share for ${note.trim() || 'Group Bill'} (Total Bill: ₹${numAmount})`,
          });
        }
        onClose();
        return;
      }

      // --- EXPENSE: DIRECTLY PAID BY SOMEONE ELSE ---
      if (entryMode === 'expense' && isPaidByContact) {
        const payerName = paidByContactName.trim();
        // 1. Record expense transaction without bank debit
        await addTransaction({
          date,
          amount: numAmount,
          type: 'expense',
          currency: activeVault?.currency || 'INR',
          accountId,
          categoryId: categoryId || undefined,
          paidByContactName: payerName,
          note: `[Paid by ${payerName}] ${note.trim() || ''}`.trim(),
          tags: [...(parsedTags.length > 0 ? parsedTags : []), 'paid-by-contact'],
        });

        // 2. Automatically record borrowed liability in peopleLedger
        await addPeopleEntry({
          contactName: payerName,
          type: 'borrowed',
          amount: numAmount,
          currency: activeVault?.currency || 'INR',
          date,
          notes: `Directly paid for my expense (${categories.find((c) => c.id === categoryId)?.name || 'Expense'}): ${note.trim() || ''}`.trim(),
        });
        onClose();
        return;
      }

      // --- ASSET SELL / REDEEM ---
      if (entryMode === 'redeem' || (entryMode === 'invest' && investSubMode === 'sell')) {
        const unitsSold = saleUnits ? parseFloat(saleUnits) : 0;
        const salePPU = salePricePerUnit ? parseFloat(salePricePerUnit) : undefined;
        await sellAsset(selectedAssetId, {
          unitsSold,
          salePricePerUnit: salePPU,
          totalProceeds: numAmount,
          accountId,
          date,
          note: note.trim() || `Asset redemption / sale`,
        });
        onClose();
        return;
      }

      // --- LOAN RECEIVED (DISBURSEMENT CREDIT) ---
      if (entryMode === 'debt_payment' && debtSubMode === 'received') {
        // Credit the bank account
        await addTransaction({
          date,
          amount: numAmount,
          type: 'income',
          currency: activeVault?.currency || 'INR',
          accountId,
          note: note.trim() || 'Loan Disbursement Received',
          tags: [...(parsedTags.length > 0 ? parsedTags : []), 'loan-disbursement'],
          linkedLiabilityId: selectedLiabilityId || undefined,
          subType: 'regular',
        } as any);
        onClose();
        return;
      }

      const txType: TransactionType =
        entryMode === 'income' ? 'income' : entryMode === 'transfer' ? 'transfer' : 'expense';

      const isRepayment = entryMode === 'debt_payment' && debtSubMode === 'repayment';

      const createdTx = await addTransaction({
        date,
        amount: numAmount,
        type: txType,
        currency: activeVault?.currency || 'INR',
        accountId,
        toAccountId: entryMode === 'transfer' ? toAccountId : undefined,
        categoryId: (entryMode === 'expense' || entryMode === 'income') ? (categoryId || undefined) : undefined,
        note:
          note.trim() ||
          (entryMode === 'invest'
            ? 'Asset Investment / SIP'
            : isRepayment
            ? 'Debt / Loan Repayment (Principal Paydown)'
            : entryMode === 'debt_payment'
            ? 'Debt / Loan EMI Payment'
            : undefined),
        tags: [
          ...(parsedTags.length > 0 ? parsedTags : []),
          ...(isRepayment ? ['debt-repayment', 'loan-repaid'] : []),
        ],
        isRecurring,
        recurringFrequency: isRecurring ? recurringFrequency : undefined,
        linkedAssetId: entryMode === 'invest' ? selectedAssetId : undefined,
        linkedLiabilityId: entryMode === 'debt_payment' ? selectedLiabilityId : undefined,
        subType:
          entryMode === 'invest'
            ? 'investment'
            : isRepayment
            ? 'debt_repayment'
            : entryMode === 'debt_payment'
            ? 'debt_payment'
            : 'regular',
        ...(parsedSplitsList && parsedSplitsList.length > 0 ? { splits: parsedSplitsList } : {}),
        ...(parsedUnits ? { units: parsedUnits } : {}),
        ...(parsedUnitPrice ? { unitPrice: parsedUnitPrice } : {}),
      } as any);

      // Save and link attachments to created transaction in Document Hub
      if (createdTx && attachments.length > 0) {
        for (const item of attachments) {
          if (item.isExistingHubDoc && item.id) {
            await linkDocumentToEntity(
              item.id,
              'transaction',
              createdTx.id,
              `${createdTx.currency} ${createdTx.amount} (${createdTx.date})`
            );
          } else if (item.dataUrl) {
            await addDocument(
              {
                name: item.name,
                fileType: item.fileType,
                fileSize: item.fileSize,
                folderId: 'receipts',
                thumbnailUrl: item.thumbnailUrl,
                isUncompressed: item.isUncompressed,
                linkedType: 'transaction',
                linkedId: createdTx.id,
                links: [
                  {
                    entityType: 'transaction',
                    entityId: createdTx.id,
                    entityName: `${createdTx.currency} ${createdTx.amount} (${createdTx.date})`,
                    linkedAt: new Date().toISOString(),
                  },
                ],
              },
              item.dataUrl,
              { isUncompressed: item.isUncompressed }
            );
          }
        }
      }

      if (accountId) {
        try {
          localStorage.setItem('growledger_last_account_id', accountId);
        } catch {
          // ignore
        }
      }
      setAttachments([]);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save transaction');
    } finally {
      setIsSubmitting(false);
    }
  };

  const curSymbol = activeVault?.currency === 'USD' ? '$' : activeVault?.currency === 'EUR' ? '€' : '₹';

  // Mode badge metadata
  const modeDetails = {
    expense: {
      title: 'Record Expense',
      desc: 'Track everyday outflows, bills, or family shopping',
      icon: <ArrowUpRight className="w-4 h-4 text-rose-500" />,
      activeTab: 'bg-rose-500 text-white shadow-sm shadow-rose-900/20',
      btnBg: 'bg-rose-600 hover:bg-rose-500 shadow-rose-900/20',
      btnText: 'Add Expense',
    },
    income: {
      title: 'Record Income',
      desc: 'Record salary credits, dividends, freelance, or business revenue',
      icon: <ArrowDownLeft className="w-4 h-4 text-pine-600" />,
      activeTab: 'bg-pine-600 text-white shadow-sm shadow-pine-900/20',
      btnBg: 'bg-pine-700 hover:bg-pine-600 shadow-pine-900/25',
      btnText: 'Add Income',
    },
    transfer: {
      title: 'Transfer Money',
      desc: 'Move funds between your own bank, cash, and wallet accounts',
      icon: <ArrowLeftRight className="w-4 h-4 text-sky-600" />,
      activeTab: 'bg-sky-600 text-white shadow-sm shadow-sky-900/20',
      btnBg: 'bg-sky-600 hover:bg-sky-500 shadow-sky-900/20',
      btnText: 'Record Transfer',
    },
    invest: {
      title: investSubMode === 'sell' ? 'Sell / Redeem Asset' : 'Invest into Asset / SIP',
      desc: investSubMode === 'sell'
        ? 'Credits bank with sale proceeds and reduces asset value'
        : 'Debits bank and credits holding without fake expense loss',
      icon: investSubMode === 'sell'
        ? <TrendingDown className="w-4 h-4 text-flare-600" />
        : <TrendingUp className="w-4 h-4 text-emerald-600" />,
      activeTab: investSubMode === 'sell'
        ? 'bg-flare-600 text-white shadow-sm shadow-flare-900/20'
        : 'bg-emerald-600 text-white shadow-sm shadow-emerald-900/20',
      btnBg: investSubMode === 'sell'
        ? 'bg-flare-600 hover:bg-flare-500 shadow-flare-900/25'
        : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/25',
      btnText: investSubMode === 'sell' ? 'Record Asset Sale' : 'Record Investment',
    },
    redeem: {
      title: 'Redeem / Sell Asset',
      desc: 'Liquidate stocks, mutual funds, gold, or crypto and credit proceeds to bank/cash',
      icon: <TrendingDown className="w-4 h-4 text-amber-500" />,
      activeTab: 'bg-amber-600 text-white shadow-sm shadow-amber-900/20',
      btnBg: 'bg-amber-600 hover:bg-amber-500 shadow-amber-900/25',
      btnText: 'Record Asset Redemption',
    },
    debt_payment: {
      title:
        debtSubMode === 'received'
          ? 'Record Loan Disbursement'
          : debtSubMode === 'repayment'
          ? 'Loan / Debt Repayment'
          : 'Pay Monthly EMI',
      desc:
        debtSubMode === 'received'
          ? 'Credits bank account with loan amount received and increases liability'
          : debtSubMode === 'repayment'
          ? 'Debits bank and makes principal prepayment or full loan payoff'
          : 'Debits bank and fulfills scheduled monthly EMI installment',
      icon: <Landmark className="w-4 h-4 text-amber-600" />,
      activeTab: 'bg-amber-600 text-white shadow-sm shadow-amber-900/20',
      btnBg: 'bg-amber-600 hover:bg-amber-500 shadow-amber-900/20',
      btnText:
        debtSubMode === 'received'
          ? 'Record Loan Received'
          : debtSubMode === 'repayment'
          ? 'Record Debt Repayment'
          : 'Pay Monthly EMI',
    },
    people: {
      title: 'People Ledger (Udhar / Holding)',
      desc: 'Track lent loans, borrowed funds, or custodial holdings',
      icon: <Users className="w-4 h-4 text-violet-600" />,
      activeTab: 'bg-violet-600 text-white shadow-sm shadow-violet-900/20',
      btnBg: 'bg-violet-600 hover:bg-violet-500 shadow-violet-900/20',
      btnText: 'Save People Entry',
    },
  }[entryMode];

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="xl"
        title={
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-moss border border-line grid place-items-center">
            {modeDetails.icon}
          </div>
          <div>
            <h3 className="font-display font-bold text-base text-ink leading-tight">
              {modeDetails.title}
            </h3>
            <p className="text-sm text-muted font-normal mt-0.5">
              {modeDetails.desc}
            </p>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col max-h-[78vh]">
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4 no-scrollbar">
        {error && (
          <div className="p-3 rounded-xl bg-flare-100/70 dark:bg-flare-950/40 border border-flare-500/30 text-flare-700 dark:text-flare-300 text-xs font-semibold">
            {error}
          </div>
        )}

        {/* 1. Mode Tabs */}
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-1 p-1 bg-moss rounded-2xl border border-line">
          {[
            { id: 'expense', label: 'Spend', icon: <ArrowUpRight className="w-3.5 h-3.5" /> },
            { id: 'income', label: 'Income', icon: <ArrowDownLeft className="w-3.5 h-3.5" /> },
            { id: 'transfer', label: 'Transfer', icon: <ArrowLeftRight className="w-3.5 h-3.5" /> },
            { id: 'invest', label: 'Invest', icon: <TrendingUp className="w-3.5 h-3.5" /> },
            { id: 'redeem', label: 'Redeem', icon: <TrendingDown className="w-3.5 h-3.5" /> },
            { id: 'debt_payment', label: 'Debt', icon: <Landmark className="w-3.5 h-3.5" /> },
            { id: 'people', label: 'People', icon: <Users className="w-3.5 h-3.5" /> },
          ].map((tab) => {
            const isActive = entryMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setEntryMode(tab.id as TransactionEntryMode)}
                className={`flex items-center justify-center gap-1.5 py-2 px-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isActive
                    ? `${modeDetails.activeTab} ring-2 ring-offset-1 ring-offset-card scale-[1.02] shadow-sm`
                    : 'text-muted hover:text-ink hover:bg-card/50'
                }`}
              >
                {tab.icon}
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 2. Amount Input Hero Box */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-muted font-bold uppercase tracking-wider">
            <span>Amount</span>
            <span className="text-xs font-medium text-pine-600 dark:text-pine-400 lowercase">
              smart format: e.g. 500, 10k, 2.5L
            </span>
          </div>

          <div className="relative flex items-center rounded-2xl border border-line bg-card focus-within:border-pine-500 focus-within:ring-2 focus-within:ring-pine-500/20 px-4 py-2.5 transition-all shadow-xs">
            <span className="text-2xl sm:text-3xl font-display font-extrabold text-ink/30 mr-2 select-none">
              {curSymbol}
            </span>
            <input
              type="text"
              autoFocus
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full bg-transparent font-display font-extrabold text-2xl sm:text-3xl num text-ink placeholder:text-ink/20 outline-none"
              required
            />
            {parsedAmountFormatted && (
              <span className="ml-2 px-2.5 py-1 rounded-lg bg-pine-50 dark:bg-pine-950/60 text-pine-700 dark:text-pine-300 border border-pine-200/60 dark:border-pine-800/60 text-xs font-mono font-bold whitespace-nowrap shadow-xs">
                = {curSymbol}{parsedAmountFormatted}
              </span>
            )}
          </div>

          {/* Quick Increment Chips */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {[
              { label: '+500', val: 500 },
              { label: '+1K', val: 1000 },
              { label: '+2K', val: 2000 },
              { label: '+5K', val: 5000 },
              { label: '+10K', val: 10000 },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => handleQuickAddAmount(chip.val)}
                className="px-2.5 py-1 rounded-lg border border-line bg-moss hover:bg-card text-xs font-mono font-bold text-muted hover:text-ink transition-all cursor-pointer active:scale-95"
              >
                {chip.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowKeypad((prev) => !prev)}
              className={`ml-auto px-2.5 py-1 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                showKeypad
                  ? 'border-pine-500/40 bg-pine-500/10 text-pine-700 dark:text-pine-300'
                  : 'border-line bg-moss text-muted hover:text-ink'
              }`}
            >
              {showKeypad ? 'Hide Keypad' : 'Keypad'}
            </button>
          </div>

          {/* Numeric Keypad (E1 Amount-First Fast Add) */}
          {showKeypad && (
            <div className="grid grid-cols-4 gap-1.5 pt-1" role="group" aria-label="Amount numeric keypad">
              {['1', '2', '3', '⌫', '4', '5', '6', 'C', '7', '8', '9', '.', '0', '00'].map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleKeypadPress(key)}
                  className={`py-2 rounded-xl border border-line text-sm font-mono font-bold transition-all cursor-pointer active:scale-95 ${
                    key === '⌫' || key === 'C'
                      ? 'bg-moss text-muted hover:text-ink hover:bg-card'
                      : 'bg-card text-ink hover:border-pine-500/50 hover:bg-moss/60'
                  } ${key === '0' ? 'col-span-2' : ''}`}
                >
                  {key}
                </button>
              ))}
            </div>
          )}

          {/* Dynamic Frequent & Custom Expense Presets */}
          {entryMode === 'expense' && activeVault && (
            <div className="pt-1.5 border-t border-line/60">
              <ExpensePresetChips
                vaultId={activeVault.id}
                transactions={transactions}
                categories={categories}
                currency={activeVault.currency || 'INR'}
                numberFormat={activeVault.numberFormat || 'indian'}
                onSelectPreset={(preset) => {
                  setAmount(String(preset.amount));
                  setNote(preset.label);
                  setShowNoteTag(true);
                  if (preset.categoryId && cats.some((c) => c.id === preset.categoryId)) {
                    setCategoryId(preset.categoryId);
                  }
                  if (preset.accountId && accounts.some((a) => a.id === preset.accountId)) {
                    setAccountId(preset.accountId);
                  }
                }}
              />
            </div>
          )}
        </div>

        {/* 3. Dynamic Section based on Entry Mode */}
        {entryMode === 'transfer' ? (
          /* Transfer Grid: From -> To */
          <div className="p-3.5 rounded-2xl bg-moss border border-line space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted mb-1">
                  <label>From Account</label>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountModalTarget('from');
                      setIsAccountModalOpen(true);
                    }}
                    className="text-pine-600 hover:text-pine-700 flex items-center gap-1 font-semibold cursor-pointer lowercase"
                  >
                    <Plus className="w-3 h-3" />
                    <span>+ new account</span>
                  </button>
                </div>
                <StyledSelect
                  value={accountId}
                  onChange={(val) => {
                    if (val === '__new_account__') {
                      setAccountModalTarget('from');
                      setIsAccountModalOpen(true);
                    } else {
                      setAccountId(val);
                    }
                  }}
                  options={[
                    ...accounts.map((a) => ({
                      value: a.id,
                      label: a.name,
                      sublabel: `${a.currency} ${a.balance.toLocaleString('en-IN')}`,
                    })),
                    { value: '__new_account__', label: '+ Add New Account…', isAction: true },
                  ]}
                  placeholder="Select source account…"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted mb-1">
                  <label>To Destination Account</label>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountModalTarget('to');
                      setIsAccountModalOpen(true);
                    }}
                    className="text-pine-600 hover:text-pine-700 flex items-center gap-1 font-semibold cursor-pointer lowercase"
                  >
                    <Plus className="w-3 h-3" />
                    <span>+ new account</span>
                  </button>
                </div>
                <StyledSelect
                  value={toAccountId}
                  onChange={(val) => {
                    if (val === '__new_account__') {
                      setAccountModalTarget('to');
                      setIsAccountModalOpen(true);
                    } else {
                      setToAccountId(val);
                    }
                  }}
                  options={[
                    ...accounts
                      .filter((a) => a.id !== accountId)
                      .map((a) => ({
                        value: a.id,
                        label: a.name,
                        sublabel: `${a.currency} ${a.balance.toLocaleString('en-IN')}`,
                      })),
                    { value: '__new_account__', label: '+ Add New Account…', isAction: true },
                  ]}
                  placeholder="Select destination…"
                />
              </div>
            </div>
          </div>
        ) : (entryMode === 'invest' || entryMode === 'redeem') ? (
          /* Invest / Redeem Section */
          <div className={`p-3.5 rounded-2xl border space-y-3 ${entryMode === 'redeem' || investSubMode === 'sell' ? 'bg-flare-50/40 dark:bg-flare-950/20 border-flare-200/60 dark:border-flare-800/50' : 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-800/50'}`}>
            {/* Sub-mode toggle: Buy vs Sell (only in invest mode) */}
            {entryMode === 'invest' && (
              <div className="flex items-center gap-1.5 p-1 bg-card/70 rounded-xl border border-line">
                {[
                  { id: 'buy', label: '📈 Buy / Invest', color: 'bg-emerald-600 text-white' },
                  { id: 'sell', label: '📤 Sell / Redeem', color: 'bg-flare-600 text-white' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setInvestSubMode(m.id as 'buy' | 'sell')}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${
                      investSubMode === m.id
                        ? `${m.color} ring-2 ring-emerald-400 ring-offset-1 ring-offset-card shadow-sm scale-[1.02]`
                        : 'text-muted hover:text-ink hover:bg-moss'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}

            {/* Asset Selector */}
            <div>
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider mb-1">
                <label className={entryMode === 'redeem' || investSubMode === 'sell' ? 'text-flare-700 dark:text-flare-300' : 'text-emerald-800 dark:text-emerald-300'}>
                  {entryMode === 'redeem' || investSubMode === 'sell' ? 'Asset to Redeem / Sell' : 'Target Asset / Mutual Fund / Gold'}
                </label>
                <button
                  type="button"
                  onClick={() => setIsAssetModalOpen(true)}
                  className="text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 flex items-center gap-1 font-semibold cursor-pointer lowercase"
                >
                  <Plus className="w-3 h-3" />
                  <span>+ new asset</span>
                </button>
              </div>
              {assets.length === 0 ? (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-200">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="flex-1">No assets added yet. Add an asset to track holdings.</span>
                  <button
                    type="button"
                    onClick={() => setIsAssetModalOpen(true)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all cursor-pointer shrink-0"
                  >
                    <Plus className="w-3 h-3" />
                    Add Asset
                  </button>
                </div>
              ) : (
                <StyledSelect
                  value={selectedAssetId}
                  onChange={(val) => {
                    if (val === '__new_asset__') {
                      setIsAssetModalOpen(true);
                    } else {
                      setSelectedAssetId(val);
                    }
                  }}
                  options={[
                    ...assets.map((a) => ({
                      value: a.id,
                      label: a.name,
                      sublabel: `${a.type.replace(/_/g, ' ')} · Val: ₹${a.currentValue.toLocaleString('en-IN')}`,
                    })),
                    { value: '__new_asset__', label: '+ Add New Asset…', isAction: true },
                  ]}
                  placeholder="Select asset…"
                />
              )}
            </div>

            {/* Buy: Units + NAV | Sell: Units Sold + Sale Price */}
            {assets.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold uppercase text-muted mb-1">
                    {entryMode === 'redeem' || investSubMode === 'sell' ? 'Units Sold / Redeemed (Optional)' : 'Units / Shares (Optional)'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 35.2"
                    value={entryMode === 'redeem' || investSubMode === 'sell' ? saleUnits : units}
                    onChange={(e) => entryMode === 'redeem' || investSubMode === 'sell' ? setSaleUnits(e.target.value) : setUnits(e.target.value)}
                    className="w-full rounded-xl border border-line bg-card px-3 py-1.5 text-xs font-mono text-ink outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-muted mb-1">
                    {entryMode === 'redeem' || investSubMode === 'sell' ? 'Sale Price / NAV (Optional)' : 'NAV / Unit Price (Optional)'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 142.04"
                    value={entryMode === 'redeem' || investSubMode === 'sell' ? salePricePerUnit : unitPrice}
                    onChange={(e) => entryMode === 'redeem' || investSubMode === 'sell' ? setSalePricePerUnit(e.target.value) : setUnitPrice(e.target.value)}
                    className="w-full rounded-xl border border-line bg-card px-3 py-1.5 text-xs font-mono text-ink outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}

            {(entryMode === 'redeem' || investSubMode === 'sell') && (
              <p className="text-xs text-flare-700 dark:text-flare-300 font-semibold">
                ⚠️ Total proceeds will be credited to your account. Asset holdings, valuation, and capital gains are auto-updated.
              </p>
            )}
          </div>
        ) : entryMode === 'debt_payment' ? (
          /* Debt Payment Section: EMI / Repayment / Loan Received Toggle */
          <div className="p-3.5 rounded-2xl bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/50 space-y-3">
            {/* Sub-mode toggle */}
            <div className="flex items-center gap-1.5 p-1 bg-card/70 rounded-xl border border-line">
              {[
                { id: 'emi', label: '💳 Pay Monthly EMI' },
                { id: 'repayment', label: '💸 Loan / Debt Repaid' },
                { id: 'received', label: '🏦 Loan Received' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDebtSubMode(m.id as 'emi' | 'repayment' | 'received')}
                  className={`flex-1 py-1.5 px-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${
                    debtSubMode === m.id
                      ? 'bg-amber-600 text-white ring-2 ring-amber-400 ring-offset-1 ring-offset-card shadow-sm scale-[1.02]'
                      : 'text-muted hover:text-ink hover:bg-moss'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 mb-1">
              <label>
                {debtSubMode === 'received'
                  ? 'Loan / Liability Record'
                  : debtSubMode === 'repayment'
                  ? 'Target Loan / Debt to Repay'
                  : 'Target Loan for EMI'}
              </label>
              <button
                type="button"
                onClick={() => setIsLiabilityModalOpen(true)}
                className="text-amber-600 hover:text-amber-700 dark:text-amber-400 flex items-center gap-1 font-semibold cursor-pointer lowercase"
              >
                <Plus className="w-3 h-3" />
                <span>+ new loan</span>
              </button>
            </div>
            {liabilities.length === 0 ? (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-200">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="flex-1">No liabilities added yet. Add a loan to track debt repayment.</span>
                <button
                  type="button"
                  onClick={() => setIsLiabilityModalOpen(true)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-all cursor-pointer shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  Add Loan
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <StyledSelect
                  value={selectedLiabilityId}
                  onChange={(val) => {
                    if (val === '__new_liability__') {
                      setIsLiabilityModalOpen(true);
                    } else {
                      setSelectedLiabilityId(val);
                    }
                  }}
                  options={[
                    ...liabilities.map((l) => ({
                      value: l.id,
                      label: l.name,
                      sublabel: `${l.lender} · Bal: ₹${l.outstandingBalance.toLocaleString('en-IN')}${l.emiAmount ? ` · EMI: ₹${l.emiAmount.toLocaleString('en-IN')}` : ''}`,
                    })),
                    { value: '__new_liability__', label: '+ Add New Loan…', isAction: true },
                  ]}
                  placeholder="Select loan / liability…"
                />

                {selectedLiability && debtSubMode === 'repayment' && (
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-card border border-line text-xs">
                    <div>
                      <span className="text-muted">Outstanding: </span>
                      <span className="font-bold text-ink num">₹{selectedLiability.outstandingBalance.toLocaleString('en-IN')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAmount(String(selectedLiability.outstandingBalance))}
                      className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer transition active:scale-95"
                    >
                      Pay Full Balance
                    </button>
                  </div>
                )}

                {selectedLiability && debtSubMode === 'emi' && selectedLiability.emiAmount && selectedLiability.emiAmount > 0 && (
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-card border border-line text-xs">
                    <div>
                      <span className="text-muted">Monthly EMI Due: </span>
                      <span className="font-bold text-ink num">₹{selectedLiability.emiAmount.toLocaleString('en-IN')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAmount(String(selectedLiability.emiAmount))}
                      className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer transition active:scale-95"
                    >
                      Fill EMI Amount
                    </button>
                  </div>
                )}

                {selectedLiability && debtSubMode === 'repayment' && parseFloat(amount) > 0 && parseFloat(amount) >= selectedLiability.outstandingBalance && (
                  <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>This repayment will fully settle and payoff this loan!</span>
                  </div>
                )}
              </div>
            )}

            {debtSubMode === 'received' && (
              <p className="text-xs text-amber-700 dark:text-amber-300 font-semibold">
                🏦 This will CREDIT your selected account and INCREASE the loan outstanding balance.
              </p>
            )}
            {debtSubMode === 'repayment' && (
              <p className="text-xs text-amber-700 dark:text-amber-300 font-semibold">
                💸 This will DEBIT your selected account and REDUCE the outstanding loan principal immediately.
              </p>
            )}
          </div>
        ) : entryMode === 'people' ? (
          /* People Ledger Section: Lent / Borrowed / Holding */
          <div className="p-3.5 rounded-2xl bg-violet-50/40 dark:bg-violet-950/20 border border-violet-200/60 dark:border-violet-800/50 space-y-3">
            {/* People Type Selector */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-violet-800 dark:text-violet-300 mb-1.5">
                People Record Type
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-card rounded-xl border border-line">
                {[
                  { id: 'lent', label: '🤝 Lent (Out)' },
                  { id: 'borrowed', label: '📥 Borrowed (In)' },
                  { id: 'holding', label: '🛡️ Holding (In)' },
                  { id: 'lent_repaid', label: '📥 Lent Repaid (In)' },
                  { id: 'borrowed_repaid', label: '📤 Repaid (Out)' },
                  { id: 'holding_returned', label: '📤 Returned (Out)' },
                ].map((pt) => {
                  const isSel = peopleType === pt.id;
                  return (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() => setPeopleType(pt.id as any)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${
                        isSel
                          ? 'bg-violet-600 text-white shadow-sm ring-2 ring-violet-400 ring-offset-1 ring-offset-card scale-[1.02]'
                          : 'text-muted hover:text-ink hover:bg-moss'
                      }`}
                    >
                      <div>{pt.label}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Person Name with ContactSelect */}
            <div>
              <ContactSelect
                label="Person / Contact Name"
                value={contactName}
                onChange={setContactName}
                placeholder="Type or select contact name..."
                required
              />
            </div>

            {/* Due Date (Optional) */}
            <StyledDatePicker
              label="Expected Return Date (Optional)"
              value={dueDate}
              onChange={setDueDate}
              allowClear
              placeholder="No due date"
            />
          </div>
        ) : (
          /* Category / Split Selector */
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold uppercase tracking-wider text-muted">
                {isGroupSplitMode ? 'Group / Trip Split (Who Owes What)' : isSplitMode ? 'Category Split Allocations' : 'Category'}
              </label>

              {/* Split Mode Toggles */}
              <div className="flex items-center gap-1.5">
                {entryMode === 'expense' && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = !isGroupSplitMode;
                      setIsGroupSplitMode(next);
                      if (next) {
                        setIsSplitMode(false);
                        const totalNum = parseSmartAmount(amount) || 0;
                        const half = Math.round((totalNum / 2) * 100) / 100;
                        setMyShareAmount(String(half));
                        setGroupMembers([{ id: 'gm_1', contactName: '', amount: String(Math.round((totalNum - half) * 100) / 100) }]);
                      }
                    }}
                    className={`text-xs font-semibold flex items-center gap-1.5 px-2.5 py-1 rounded-xl border transition-all cursor-pointer ${
                      isGroupSplitMode
                        ? 'bg-mari-100 dark:bg-mari-950/60 border-mari-300 dark:border-mari-800 text-mari-800 dark:text-mari-300 shadow-xs'
                        : 'bg-card border-line text-muted hover:text-ink hover:bg-moss'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5 text-mari-600" />
                    <span>{isGroupSplitMode ? 'Cancel Group Split' : 'Group Split'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    handleToggleSplit();
                    if (!isSplitMode) setIsGroupSplitMode(false);
                  }}
                  className={`text-xs font-semibold flex items-center gap-1.5 px-2.5 py-1 rounded-xl border transition-all cursor-pointer ${
                    isSplitMode
                      ? 'bg-pine-100 dark:bg-pine-950/60 border-pine-300 dark:border-pine-800 text-pine-800 dark:text-pine-300 shadow-xs'
                      : 'bg-card border-line text-muted hover:text-ink hover:bg-moss'
                  }`}
                >
                  <Split className="w-3.5 h-3.5 text-pine-600" />
                  <span>{isSplitMode ? 'Cancel Split' : 'Category Split'}</span>
                </button>
              </div>
            </div>

            {isGroupSplitMode ? (
              /* Group / Trip Split Builder */
              <div className="p-3.5 rounded-2xl bg-mari-50/50 dark:bg-mari-950/30 border border-mari-300/40 space-y-3">
                <div className="flex items-center justify-between text-xs pb-2 border-b border-mari-200/50 dark:border-mari-800/40">
                  <span className="font-semibold text-muted">
                    Total Bill: <b className="text-ink">₹{parseSmartAmount(amount) || 0}</b>
                  </span>
                  {(() => {
                    const totalNum = parseSmartAmount(amount) || 0;
                    const myShare = parseFloat(myShareAmount) || 0;
                    const friendsTotal = groupMembers.reduce((s, m) => s + (parseFloat(m.amount) || 0), 0);
                    const diff = Math.round((totalNum - (myShare + friendsTotal)) * 100) / 100;
                    return (
                      <span className={`font-mono font-bold ${Math.abs(diff) < 0.01 ? 'text-pine-600' : 'text-flare-600'}`}>
                        {Math.abs(diff) < 0.01 ? '✓ Balanced' : `Remaining: ₹${diff}`}
                      </span>
                    );
                  })()}
                </div>

                {/* My Personal Share */}
                <div className="p-2.5 rounded-xl bg-card border border-line flex flex-col sm:flex-row gap-2 items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-pine-100 dark:bg-pine-950/60 text-pine-700 dark:text-pine-300 font-bold text-xs grid place-items-center">
                      ME
                    </div>
                    <div>
                      <span className="text-xs font-bold text-ink block">My Personal Share</span>
                      <span className="text-xs text-muted">Debited under category</span>
                    </div>
                  </div>
                  <div className="w-full sm:w-36">
                    <input
                      type="number"
                      step="any"
                      placeholder="My Share"
                      value={myShareAmount}
                      onChange={(e) => setMyShareAmount(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-line bg-card text-xs font-mono font-bold text-ink outline-none focus:border-pine-500"
                    />
                  </div>
                </div>

                {/* Friends / Others List */}
                <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                  {groupMembers.map((member, idx) => (
                    <div key={member.id} className="p-2 rounded-xl bg-card border border-line flex flex-col sm:flex-row gap-2 items-center">
                      <div className="flex-1 w-full">
                        <ContactSelect
                          value={member.contactName}
                          onChange={(name) => {
                            setGroupMembers((prev) =>
                              prev.map((m) => (m.id === member.id ? { ...m, contactName: name } : m))
                            );
                          }}
                          placeholder={`Friend #${idx + 1} name...`}
                        />
                      </div>
                      <div className="w-full sm:w-32 shrink-0">
                        <input
                          type="number"
                          step="any"
                          placeholder="Their Share"
                          value={member.amount}
                          onChange={(e) => {
                            const val = e.target.value;
                            setGroupMembers((prev) =>
                              prev.map((m) => (m.id === member.id ? { ...m, amount: val } : m))
                            );
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-line bg-card text-xs font-mono font-bold text-ink outline-none focus:border-pine-500"
                        />
                      </div>
                      {groupMembers.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setGroupMembers((prev) => prev.filter((m) => m.id !== member.id))}
                          className="p-1.5 text-muted hover:text-flare-600 rounded-lg transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Actions: Add Member & Split Equally */}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setGroupMembers((prev) => [
                        ...prev,
                        { id: `gm_${Date.now()}`, contactName: '', amount: '' },
                      ]);
                    }}
                    className="text-xs font-bold text-mari-700 dark:text-mari-300 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Another Friend</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const totalNum = parseSmartAmount(amount) || 0;
                      if (totalNum <= 0) return;
                      const count = 1 + groupMembers.length;
                      const equalShare = Math.round((totalNum / count) * 100) / 100;
                      const myFinalShare = Math.round((totalNum - equalShare * groupMembers.length) * 100) / 100;
                      setMyShareAmount(String(myFinalShare));
                      setGroupMembers((prev) =>
                        prev.map((m) => ({ ...m, amount: String(equalShare) }))
                      );
                    }}
                    className="px-2.5 py-1 rounded-lg bg-mari-100 hover:bg-mari-200 dark:bg-mari-950/80 text-mari-800 dark:text-mari-200 text-xs font-bold border border-mari-300 dark:border-mari-800 transition-all cursor-pointer shadow-2xs active:scale-95"
                  >
                    Split Equally ({1 + groupMembers.length} People)
                  </button>
                </div>
              </div>
            ) : isSplitMode ? (
              /* Split Rows Builder */
              <div className="p-3.5 rounded-2xl bg-moss/60 border border-line space-y-3">
                <div className="flex items-center justify-between text-xs pb-1 border-b border-line">
                  <span className="font-semibold text-muted">
                    Total: <b className="text-ink">₹{parseSmartAmount(amount) || 0}</b>
                  </span>
                  {(() => {
                    const totalNum = parseSmartAmount(amount) || 0;
                    const sum = splits.reduce((acc, s) => acc + (parseFloat(s.amount) || 0), 0);
                    const diff = Math.round((totalNum - sum) * 100) / 100;
                    return (
                      <span className={`font-mono font-bold ${Math.abs(diff) < 0.01 ? 'text-pine-600' : 'text-flare-600'}`}>
                        {Math.abs(diff) < 0.01 ? '✓ Balanced' : `Remaining: ₹${diff}`}
                      </span>
                    );
                  })()}
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                  {splits.map((s, idx) => (
                    <div key={s.id} className="p-2.5 rounded-xl bg-card border border-line flex flex-col sm:flex-row gap-2 items-center">
                      <div className="w-full sm:w-28 shrink-0">
                        <input
                          type="number"
                          step="any"
                          placeholder="Amount"
                          value={s.amount}
                          onChange={(e) => handleUpdateSplit(s.id, 'amount', e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-line bg-card text-xs font-mono font-bold text-ink outline-none focus:border-pine-500"
                        />
                      </div>

                      <div className="w-full sm:w-44 shrink-0">
                        <select
                          value={s.categoryId}
                          onChange={(e) => handleUpdateSplit(s.id, 'categoryId', e.target.value)}
                          className="w-full px-2 py-1.5 rounded-lg border border-line bg-card text-xs font-medium text-ink outline-none focus:border-pine-500"
                        >
                          <option value="" disabled>Select Category...</option>
                          {cats.map((c) => (
                            <option key={c.id} value={c.id}>
                              {getCategoryEmoji(c.icon, c.type)} {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="w-full flex-1">
                        <input
                          type="text"
                          placeholder="Note / Line Item"
                          value={s.note}
                          onChange={(e) => handleUpdateSplit(s.id, 'note', e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-line bg-card text-xs text-ink outline-none focus:border-pine-500"
                        />
                      </div>

                      {splits.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveSplitRow(s.id)}
                          className="p-1 rounded-lg text-muted hover:text-flare-600 hover:bg-flare-50 transition-colors shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex justify-between items-center pt-1">
                  <button
                    type="button"
                    onClick={handleAddSplitRow}
                    className="text-xs font-bold text-pine-700 dark:text-pine-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Another Line Item</span>
                  </button>

                  {(() => {
                    const totalNum = parseSmartAmount(amount) || 0;
                    const sum = splits.reduce((acc, s) => acc + (parseFloat(s.amount) || 0), 0);
                    const diff = Math.round((totalNum - sum) * 100) / 100;
                    if (diff > 0.01) {
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            setSplits((prev) => {
                              const last = prev[prev.length - 1];
                              const newLastAmt = ((parseFloat(last.amount) || 0) + diff).toFixed(2);
                              return prev.map((item, i) =>
                                i === prev.length - 1 ? { ...item, amount: newLastAmt } : item
                              );
                            });
                          }}
                          className="text-xs font-semibold text-muted hover:text-pine-600 underline cursor-pointer"
                        >
                          Auto-fill remaining (₹{diff})
                        </button>
                      );
                    }
                    return null;
                  })()}
                </div>
              </div>
            ) : (
              /* Clean 4 Frequent Categories + Searchable Dropdown */
              <div className="space-y-2 relative">
                <div className="flex flex-wrap items-center gap-2">
                  {frequentCats.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setCategoryId(categoryId === c.id ? '' : c.id);
                        setShowCategoryDropdown(false);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 cursor-pointer ${
                        categoryId === c.id
                          ? 'bg-pine-700 border-pine-700 text-white font-bold shadow-sm'
                          : 'bg-card border-line text-ink hover:border-pine-300 hover:bg-moss'
                      }`}
                    >
                      <IconRenderer name={c.icon} className="w-3.5 h-3.5 shrink-0" />
                      <span>{c.name}</span>
                      {categoryId === c.id && <Check className="w-3 h-3 ml-0.5" />}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => setShowCategoryDropdown((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                      showCategoryDropdown
                        ? 'border-pine-500 bg-pine-soft text-pine-text'
                        : 'border-line bg-card2 text-muted hover:text-ink'
                    }`}
                  >
                    <span>More ({cats.length})</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showCategoryDropdown ? 'rotate-180' : ''}`} />
                  </button>
                </div>

                {showCategoryDropdown && (
                  <div className="p-3 rounded-2xl border border-line bg-card shadow-lg space-y-2.5 anim-pop">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                        <input
                          type="text"
                          autoFocus
                          placeholder="Search or type new category..."
                          value={categorySearch}
                          onChange={(e) => setCategorySearch(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && categorySearch.trim()) {
                              e.preventDefault();
                              const existing = cats.find((c) => c.name.toLowerCase() === categorySearch.trim().toLowerCase());
                              if (existing) {
                                setCategoryId(existing.id);
                                setCategorySearch('');
                                setShowCategoryDropdown(false);
                              } else {
                                handleCreateCategory(categorySearch);
                                setShowCategoryDropdown(false);
                              }
                            }
                          }}
                          className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-line bg-card2 text-xs text-ink placeholder:text-muted outline-none focus:border-pine-500"
                        />
                      </div>

                      {categorySearch.trim() && !cats.some((c) => c.name.toLowerCase() === categorySearch.trim().toLowerCase()) && (
                        <button
                          type="button"
                          onClick={() => {
                            handleCreateCategory(categorySearch);
                            setShowCategoryDropdown(false);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-pine-700 hover:bg-pine-600 text-white text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setIsCategoryModalOpen(true)}
                        className="p-1.5 px-2.5 rounded-xl border border-line bg-card2 hover:bg-moss text-pine-text flex items-center gap-1 text-xs font-bold shrink-0 cursor-pointer"
                        title="Design custom category"
                      >
                        <Palette className="w-3.5 h-3.5" />
                        <span>Custom</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto custom-scrollbar">
                      {visibleCats.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setCategoryId(c.id);
                            setShowCategoryDropdown(false);
                            setCategorySearch('');
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                            categoryId === c.id
                              ? 'bg-pine-700 border-pine-700 text-white font-bold'
                              : 'bg-card2 border-line text-ink hover:border-pine/50'
                          }`}
                        >
                          <IconRenderer name={c.icon} className="w-3.5 h-3.5 shrink-0" />
                          <span>{c.name}</span>
                        </button>
                      ))}
                      {visibleCats.length === 0 && (
                        <div className="text-xs text-muted py-1.5">
                          No match. Press Add or Enter to create &quot;{categorySearch}&quot;.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 4. Directly Paid by Someone Else (Progressive Expand) */}
        {entryMode === 'expense' && !isGroupSplitMode && (showPaidByOther || isPaidByContact) && (
          <div className="p-3.5 rounded-2xl bg-moss/50 border border-line space-y-2.5 anim-pop">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isPaidByContact}
                  onChange={(e) => setIsPaidByContact(e.target.checked)}
                  className="rounded border-line text-mari-600 focus:ring-mari-500 cursor-pointer"
                />
                <span className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-mari-600" />
                  <span>Directly Paid by Someone Else?</span>
                </span>
              </label>
              {isPaidByContact && (
                <span className="text-xs font-bold uppercase tracking-wider text-mari-700 dark:text-mari-300 bg-mari-100 dark:bg-mari-950/70 px-2 py-0.5 rounded-md">
                  Zero Bank Debit
                </span>
              )}
            </div>

            {isPaidByContact && (
              <div className="pt-2 border-t border-line space-y-2 animate-in fade-in duration-150">
                <ContactSelect
                  label="Who paid this for you?"
                  value={paidByContactName}
                  onChange={setPaidByContactName}
                  placeholder="Pick or type friend / contact..."
                  required
                />
                <p className="text-sm text-muted leading-snug">
                  💡 Logs the expense without debiting your bank, and records a payable in People Ledger for {paidByContactName || 'this contact'}.
                </p>
              </div>
            )}
          </div>
        )}

        {/* 5. Account & Styled Date Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted mb-1">
              <label className="flex items-center gap-1">
                <Wallet className="w-3 h-3 text-pine-600" />
                <span>
                  {isPaidByContact
                    ? 'Reference Account (Untouched)'
                    : entryMode === 'income' || entryMode === 'redeem' || (entryMode === 'invest' && investSubMode === 'sell') || (entryMode === 'people' && (peopleType === 'borrowed' || peopleType === 'holding' || peopleType === 'lent_repaid'))
                    ? 'Received / Deposited Into'
                    : 'Paid From Account'}
                </span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setAccountModalTarget('from');
                  setIsAccountModalOpen(true);
                }}
                className="text-pine-600 hover:text-pine-700 flex items-center gap-1 font-semibold cursor-pointer lowercase"
              >
                <Plus className="w-3 h-3" />
                <span>+ new account</span>
              </button>
            </div>
            <StyledSelect
              value={accountId}
              onChange={(val) => {
                if (val === '__new_account__') {
                  setAccountModalTarget('from');
                  setIsAccountModalOpen(true);
                } else {
                  setAccountId(val);
                }
              }}
              options={[
                ...accounts.map((a) => ({
                  value: a.id,
                  label: a.name,
                  sublabel: `${a.currency} ${a.balance.toLocaleString('en-IN')}`,
                })),
                { value: '__new_account__', label: '+ Add New Account…', isAction: true },
              ]}
              placeholder="Select account…"
            />
          </div>

          <StyledDatePicker
            label="Date"
            value={date}
            onChange={setDate}
          />
        </div>

        {/* Progressive Optional Toggle Pills (keeps QuickAdd simple & uncluttered) */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setShowNoteTag((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              showNoteTag || note || tagInput
                ? 'border-pine/50 bg-pine-soft text-pine-text'
                : 'border-line bg-card2 text-muted hover:text-ink'
            }`}
          >
            <StickyNote className="w-3.5 h-3.5" />
            <span>{showNoteTag ? 'Hide Note & Tag' : '+ Note / Tag'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAttachment((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              showAttachment || attachments.length > 0
                ? 'border-pine/50 bg-pine-soft text-pine-text'
                : 'border-line bg-card2 text-muted hover:text-ink'
            }`}
          >
            <Paperclip className="w-3.5 h-3.5" />
            <span>{attachments.length > 0 ? `Receipts (${attachments.length})` : '+ Attachment'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowRecurring((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              showRecurring || isRecurring
                ? 'border-pine/50 bg-pine-soft text-pine-text'
                : 'border-line bg-card2 text-muted hover:text-ink'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            <span>{isRecurring ? 'Recurring On' : '+ Repeat'}</span>
          </button>

          {entryMode === 'expense' && !isGroupSplitMode && (
            <button
              type="button"
              onClick={() => {
                setShowPaidByOther((v) => !v);
                if (!showPaidByOther && !isPaidByContact) setIsPaidByContact(true);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                showPaidByOther || isPaidByContact
                  ? 'border-mari/50 bg-mari-soft text-mari-text'
                  : 'border-line bg-card2 text-muted hover:text-ink'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>+ Paid by someone else</span>
            </button>
          )}
        </div>

        {/* Collapsible Note & Tags Row */}
        {(showNoteTag || note || tagInput) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-2xl bg-card2/60 border border-line anim-pop">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-muted mb-1">
                Note (Optional)
              </label>
              <input
                type="text"
                placeholder={
                  entryMode === 'invest'
                    ? 'e.g. Monthly SIP installment, Stock purchase…'
                    : entryMode === 'debt_payment'
                    ? 'e.g. Monthly Home Loan EMI, Principal prepayment…'
                    : entryMode === 'expense'
                    ? 'e.g. Swiggy dinner, Metro recharge, Groceries…'
                    : entryMode === 'income'
                    ? 'e.g. Salary, Freelance project…'
                    : 'e.g. Wallet top-up via UPI…'
                }
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-xl border border-line bg-card px-3.5 py-2 text-xs text-ink placeholder:text-muted outline-none focus:border-pine-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-muted mb-1 flex items-center gap-1">
                <Tag className="w-3 h-3 text-pine-600" />
                <span>Tags (optional)</span>
              </label>
              <input
                type="text"
                placeholder="#personal, #tax, #travel…"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                className="w-full rounded-xl border border-line bg-card px-3.5 py-2 text-xs text-ink placeholder:text-muted outline-none focus:border-pine-500"
              />
            </div>
          </div>
        )}

        {/* Collapsible Receipts & Document Attachments */}
        {(showAttachment || attachments.length > 0) && (
          <div className="p-3 rounded-2xl bg-card2/60 border border-line anim-pop">
            <AttachmentField
              attachments={attachments}
              onChange={setAttachments}
              entityType="transaction"
            />
          </div>
        )}

        {/* Collapsible Recurring Options */}
        {(showRecurring || isRecurring) && (
          <div className="flex items-center justify-between p-3 rounded-2xl bg-card2/60 border border-line anim-pop">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="rounded border-line text-pine-600 focus:ring-pine-500 cursor-pointer"
              />
              <span className="text-xs font-semibold text-ink flex items-center gap-1.5">
                <Repeat className="w-3.5 h-3.5 text-pine-600" />
                <span>Recurring Entry (Auto SIP / EMI)</span>
              </span>
            </label>

            {isRecurring && (
              <select
                value={recurringFrequency}
                onChange={(e) => setRecurringFrequency(e.target.value as RecurringFrequency)}
                className="rounded-lg border border-line bg-card px-2 py-1 text-xs font-medium text-ink outline-none"
              >
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            )}
          </div>
        )}

        </div>

        {/* Sticky Footer Actions (Always Visible) */}
        <div className="shrink-0 pt-3 mt-3 border-t border-line bg-card flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-line bg-card hover:bg-moss text-xs font-semibold text-ink transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !amount}
            className={`px-5 py-2.5 rounded-xl text-white text-xs font-bold shadow-md flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer active:scale-95 ${modeDetails.btnBg}`}
          >
            <Check className="w-4 h-4" />
            <span>{isSubmitting ? 'Recording…' : modeDetails.btnText}</span>
          </button>
        </div>
      </form>
    </Modal>

    {/* Inline Asset Modal — opens without leaving QuickAdd */}
    <AssetModal
      isOpen={isAssetModalOpen}
      onClose={() => setIsAssetModalOpen(false)}
      onAssetCreated={(newAsset) => {
        setSelectedAssetId(newAsset.id);
        setIsAssetModalOpen(false);
      }}
    />

    {/* Inline Liability Modal — opens without leaving QuickAdd */}
    <LiabilityModal
      isOpen={isLiabilityModalOpen}
      onClose={() => setIsLiabilityModalOpen(false)}
      onLiabilityCreated={(newLiability) => {
        setSelectedLiabilityId(newLiability.id);
        setIsLiabilityModalOpen(false);
      }}
    />

    {/* Inline Account Modal — opens without leaving QuickAdd */}
    <AccountModal
      isOpen={isAccountModalOpen}
      onClose={() => setIsAccountModalOpen(false)}
      onAccountCreated={(newAcc) => {
        if (entryMode === 'transfer' && accountModalTarget === 'to') {
          setToAccountId(newAcc.id);
        } else {
          setAccountId(newAcc.id);
        }
        setIsAccountModalOpen(false);
      }}
    />

    {/* Inline Category Modal — opens without leaving QuickAdd */}
    <CategoryModal
      isOpen={isCategoryModalOpen}
      onClose={() => setIsCategoryModalOpen(false)}
      defaultType={entryMode === 'income' ? 'income' : 'expense'}
      onCategoryCreated={(newCat) => {
        setCategoryId(newCat.id);
        setIsCategoryModalOpen(false);
      }}
    />
    </>
  );
};
