import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Input } from '../common/Input';
import { Select } from '../common/Select';
import { Button } from '../common/Button';
import { useVault } from '../../context/VaultContext';
import type { Liability, LiabilityType, CurrencyCode } from '../../types';
import { CreditCard } from 'lucide-react';
import { AttachmentField, type AttachmentItem } from '../documents/AttachmentField';
import { StyledDatePicker } from '../common/StyledDatePicker';
import { Paperclip, StickyNote } from 'lucide-react';

interface LiabilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  liabilityToEdit?: Liability;
  onLiabilityCreated?: (newLiability: Liability) => void;
}

export const LiabilityModal: React.FC<LiabilityModalProps> = ({
  isOpen,
  onClose,
  liabilityToEdit,
  onLiabilityCreated,
}) => {
  const {
    addLiability,
    updateLiability,
    activeVault,
    accounts,
    addTransaction,
    documents,
    addDocument,
    linkDocumentToEntity,
    unlinkDocumentFromEntity,
  } = useVault();

  const [name, setName] = useState(liabilityToEdit?.name || '');
  const [type, setType] = useState<LiabilityType>(liabilityToEdit?.type || 'home_loan');
  const [category, setCategory] = useState(
    liabilityToEdit?.category || (liabilityToEdit?.type === 'family_peer' ? 'Sister Loan' : '')
  );
  const [lender, setLender] = useState(liabilityToEdit?.lender || '');
  const [principalAmount, setPrincipalAmount] = useState(
    liabilityToEdit ? String(liabilityToEdit.principalAmount) : ''
  );
  const [outstandingBalance, setOutstandingBalance] = useState(
    liabilityToEdit ? String(liabilityToEdit.outstandingBalance) : ''
  );
  const [interestRate, setInterestRate] = useState(
    liabilityToEdit ? String(liabilityToEdit.interestRate) : '8.5'
  );
  const [interestType, setInterestType] = useState<'fixed' | 'floating'>(
    liabilityToEdit?.interestType || 'fixed'
  );
  const [benchmarkName, setBenchmarkName] = useState(
    liabilityToEdit?.benchmarkName || 'RBI Repo Rate'
  );
  const [benchmarkRate, setBenchmarkRate] = useState(
    liabilityToEdit?.benchmarkRate ? String(liabilityToEdit.benchmarkRate) : '6.50'
  );
  const [spread, setSpread] = useState(
    liabilityToEdit?.spread ? String(liabilityToEdit.spread) : '2.05'
  );
  const [emiAmount, setEmiAmount] = useState(
    liabilityToEdit ? String(liabilityToEdit.emiAmount) : ''
  );
  const [nextDueDate, setNextDueDate] = useState(liabilityToEdit?.nextDueDate || '');
  const [tenureRemainingMonths, setTenureRemainingMonths] = useState(
    liabilityToEdit?.tenureRemainingMonths ? String(liabilityToEdit.tenureRemainingMonths) : ''
  );
  const [currency, setCurrency] = useState<CurrencyCode>(
    liabilityToEdit?.currency || activeVault?.currency || 'INR'
  );
  const [notes, setNotes] = useState(liabilityToEdit?.notes || '');
  const [showNotes, setShowNotes] = useState(Boolean(liabilityToEdit?.notes));
  const [showAttachments, setShowAttachments] = useState(false);
  const [linkToBank, setLinkToBank] = useState(false);
  const [bankAccountId, setBankAccountId] = useState(accounts[0]?.id || '');
  const [attachments, setAttachments] = useState<AttachmentItem[]>(() => {
    if (!liabilityToEdit) return [];
    return documents
      .filter((d) => d.linkedId === liabilityToEdit.id || d.links?.some((l) => l.entityId === liabilityToEdit.id))
      .map((d) => ({
        id: d.id,
        name: d.name,
        dataUrl: d.dataUrl || '',
        thumbnailUrl: d.thumbnailUrl,
        fileSize: d.fileSize,
        fileType: d.fileType,
        isUncompressed: d.isUncompressed,
        isExistingHubDoc: true,
      }));
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please provide a loan or liability name');
      return;
    }

    const numPrincipal = parseFloat(principalAmount);
    const numOutstanding = parseFloat(outstandingBalance);
    const computedFloatingRate = Math.round(((parseFloat(benchmarkRate) || 0) + (parseFloat(spread) || 0)) * 100) / 100;
    const numRate = interestType === 'floating' ? computedFloatingRate : (parseFloat(interestRate) || 0);
    const numEmi = parseFloat(emiAmount) || 0;

    if (isNaN(numOutstanding) || numOutstanding < 0) {
      setError('Please enter a valid outstanding balance');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      let targetLiabId = liabilityToEdit ? liabilityToEdit.id : '';
      if (liabilityToEdit) {
        await updateLiability({
          ...liabilityToEdit,
          name: name.trim(),
          type,
          category: category.trim() || undefined,
          lender: lender.trim(),
          principalAmount: isNaN(numPrincipal) ? numOutstanding : numPrincipal,
          outstandingBalance: numOutstanding,
          interestRate: numRate,
          emiAmount: numEmi,
          interestType,
          benchmarkName: interestType === 'floating' ? benchmarkName : undefined,
          benchmarkRate: interestType === 'floating' ? parseFloat(benchmarkRate) || 0 : undefined,
          spread: interestType === 'floating' ? parseFloat(spread) || 0 : undefined,
          nextDueDate: nextDueDate || undefined,
          tenureRemainingMonths: tenureRemainingMonths ? parseInt(tenureRemainingMonths, 10) : undefined,
          currency,
          notes: notes.trim() || undefined,
        });
      } else {
        const newLiability = await addLiability({
          name: name.trim(),
          type,
          category: category.trim() || undefined,
          lender: lender.trim(),
          principalAmount: isNaN(numPrincipal) ? numOutstanding : numPrincipal,
          outstandingBalance: numOutstanding,
          interestRate: numRate,
          emiAmount: numEmi,
          interestType,
          benchmarkName: interestType === 'floating' ? benchmarkName : undefined,
          benchmarkRate: interestType === 'floating' ? parseFloat(benchmarkRate) || 0 : undefined,
          spread: interestType === 'floating' ? parseFloat(spread) || 0 : undefined,
          nextDueDate: nextDueDate || undefined,
          tenureRemainingMonths: tenureRemainingMonths ? parseInt(tenureRemainingMonths, 10) : undefined,
          currency,
          notes: notes.trim() || undefined,
        });
        targetLiabId = newLiability.id;

        if (linkToBank && bankAccountId && numOutstanding > 0) {
          await addTransaction({
            date: new Date().toISOString().split('T')[0],
            amount: numOutstanding,
            type: 'income',
            currency,
            accountId: bankAccountId,
            note: `Loan disbursement: ${name.trim()} (${lender.trim()})`,
            linkedLiabilityId: newLiability.id,
            subType: 'regular',
          } as any);
        }
        if (onLiabilityCreated) {
          onLiabilityCreated(newLiability);
        }
      }

      const targetLiabName = name.trim();

      // Sync attachments in Document Hub:
      const existingAttachedDocs = documents.filter(
        (d) => d.linkedId === targetLiabId || d.links?.some((l) => l.entityId === targetLiabId)
      );
      const currentAttachedIds = new Set(attachments.map((a) => a.id).filter(Boolean));

      for (const oldDoc of existingAttachedDocs) {
        if (!currentAttachedIds.has(oldDoc.id)) {
          await unlinkDocumentFromEntity(oldDoc.id, 'liability', targetLiabId);
        }
      }

      for (const item of attachments) {
        if (item.isExistingHubDoc && item.id) {
          await linkDocumentToEntity(item.id, 'liability', targetLiabId, targetLiabName);
        } else if (!item.id && item.dataUrl) {
          await addDocument(
            {
              name: item.name,
              fileType: item.fileType,
              fileSize: item.fileSize,
              folderId: 'loans',
              thumbnailUrl: item.thumbnailUrl,
              isUncompressed: item.isUncompressed,
              linkedType: 'liability',
              linkedId: targetLiabId,
              links: [
                {
                  entityType: 'liability',
                  entityId: targetLiabId,
                  entityName: targetLiabName,
                  linkedAt: new Date().toISOString(),
                },
              ],
            },
            item.dataUrl,
            { isUncompressed: item.isUncompressed }
          );
        }
      }

      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save liability');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-rose-500" />
          <span>{liabilityToEdit ? 'Edit Liability / Loan' : 'Add Formal Debt / Loan'}</span>
        </div>
      }
      description="Track institutional mortgages, vehicle loans, education loans, and credit card debts"
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="flex flex-col max-h-[80vh]">
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4 no-scrollbar">
        {error && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs rounded-xl">
            {error}
          </div>
        )}

        <Input
          label="Loan / Liability Name"
          placeholder="e.g. HDFC Home Loan, Car Loan SBI, ICICI Amazon Pay Card"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
        />

        <div className="grid grid-cols-2 gap-3">
          <Select
            label="Liability Type"
            value={type}
            onChange={(e) => {
              const newType = e.target.value as LiabilityType;
              setType(newType);
              if (newType === 'family_peer') {
                setInterestRate('0');
                setInterestType('fixed');
                if (!category) setCategory('Sister Loan');
              }
            }}
            options={[
              { value: 'home_loan', label: 'Home Loan / Mortgage' },
              { value: 'car_loan', label: 'Car / Auto Loan' },
              { value: 'personal_loan', label: 'Personal Loan' },
              { value: 'education_loan', label: 'Education Loan' },
              { value: 'family_peer', label: 'Family / Relative / Personal Debt' },
              { value: 'credit_card', label: 'Credit Card Outstanding' },
              { value: 'gold_loan', label: 'Gold Loan' },
              { value: 'other', label: 'Other Debt' },
            ]}
          />

          <Input
            label={type === 'family_peer' ? 'Person / Lender (e.g. Sister)' : 'Lender / Financial Institution'}
            placeholder={type === 'family_peer' ? 'e.g. Sister, Father, Friend' : 'e.g. HDFC Bank, SBI, Tata Capital'}
            value={lender}
            onChange={(e) => setLender(e.target.value)}
          />
        </div>

        {/* Custom Category Input & Quick Presets */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-ink">Category / Tag</label>
            <div className="flex items-center gap-1.5 flex-wrap">
              {['Sister Loan', 'Family Debt', 'Hand Loan', 'Personal Borrowing'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setCategory(preset);
                    if (preset === 'Sister Loan' || preset === 'Family Debt' || preset === 'Hand Loan') {
                      setType('family_peer');
                      setInterestRate('0');
                      setInterestType('fixed');
                    }
                  }}
                  className={`text-xs px-2 py-0.5 rounded-md border font-semibold cursor-pointer transition-all ${
                    category === preset
                      ? 'bg-pine-100 border-pine-300 text-pine-700 dark:bg-pine-900/40 dark:border-pine-800 dark:text-pine-300'
                      : 'bg-moss border-line text-muted hover:text-ink'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
          <Input
            placeholder="e.g. Sister Loan, Brother Debt, Hand Loan, Business Loan"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input
            type="number"
            step="any"
            label="Current Outstanding Balance"
            placeholder="0.00"
            value={outstandingBalance}
            onChange={(e) => setOutstandingBalance(e.target.value)}
            tabularNums
            required
          />

          <Input
            type="number"
            step="any"
            label="Original Principal Amount"
            placeholder="0.00"
            value={principalAmount}
            onChange={(e) => setPrincipalAmount(e.target.value)}
            tabularNums
          />
        </div>

        {/* Interest Type & Rate Configuration */}
        <div className="p-3.5 rounded-2xl bg-moss/60 border border-line space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-muted">
              Interest Structure
            </label>
            <div className="flex items-center gap-1 p-0.5 bg-card border border-line rounded-xl text-xs">
              <button
                type="button"
                onClick={() => setInterestType('fixed')}
                className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                  interestType === 'fixed'
                    ? 'bg-pine-700 text-white shadow-xs'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Fixed Rate
              </button>
              <button
                type="button"
                onClick={() => setInterestType('floating')}
                className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                  interestType === 'floating'
                    ? 'bg-pine-700 text-white shadow-xs'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Floating (RBI Repo)
              </button>
            </div>
          </div>

          {interestType === 'floating' ? (
            <div className="space-y-2.5 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold uppercase text-muted mb-1">
                    Benchmark
                  </label>
                  <select
                    value={benchmarkName}
                    onChange={(e) => setBenchmarkName(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-line bg-card text-xs font-semibold text-ink outline-none focus:border-pine-500"
                  >
                    <option value="RBI Repo Rate">RBI Repo Rate</option>
                    <option value="MCLR 1-Year">1-Yr MCLR</option>
                    <option value="Treasury Bill">3-Mo T-Bill</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-muted mb-1">
                    Benchmark Rate (%)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={benchmarkRate}
                    onChange={(e) => setBenchmarkRate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-line bg-card text-xs font-mono font-bold text-ink outline-none focus:border-pine-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-muted mb-1">
                    Lender Spread (%)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={spread}
                    onChange={(e) => setSpread(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-line bg-card text-xs font-mono font-bold text-ink outline-none focus:border-pine-500"
                  />
                </div>
              </div>

              {/* Effective APR Dynamic Callout */}
              <div className="p-2.5 rounded-xl bg-card border border-pine-200 dark:border-pine-800 flex items-center justify-between text-xs">
                <span className="text-muted font-medium">Effective Floating APR:</span>
                <span className="font-mono font-extrabold text-pine-700 dark:text-pine-400">
                  {benchmarkRate}% (Repo) + {spread}% (Spread) = {((parseFloat(benchmarkRate) || 0) + (parseFloat(spread) || 0)).toFixed(2)}% p.a.
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Input
                type="number"
                step="any"
                label="Fixed Annual Interest Rate (%)"
                placeholder="e.g. 0 for family loans, 8.75 for banks"
                value={interestRate}
                onChange={(e) => setInterestRate(e.target.value)}
                tabularNums
              />
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-muted uppercase">Presets:</span>
                <button
                  type="button"
                  onClick={() => setInterestRate('0')}
                  className={`text-xs px-2 py-0.5 rounded-lg border font-bold cursor-pointer transition-all ${
                    interestRate === '0'
                      ? 'bg-pine-100 border-pine-400 text-pine-800 dark:bg-pine-900/50 dark:text-pine-200'
                      : 'bg-card border-line text-muted hover:text-ink'
                  }`}
                >
                  0% (Sister / Family Loan)
                </button>
                <button
                  type="button"
                  onClick={() => setInterestRate('8.5')}
                  className={`text-xs px-2 py-0.5 rounded-lg border font-bold cursor-pointer transition-all ${
                    interestRate === '8.5'
                      ? 'bg-pine-100 border-pine-400 text-pine-800 dark:bg-pine-900/50 dark:text-pine-200'
                      : 'bg-card border-line text-muted hover:text-ink'
                  }`}
                >
                  8.5% (Bank Standard)
                </button>
                <button
                  type="button"
                  onClick={() => setInterestRate('12.0')}
                  className={`text-xs px-2 py-0.5 rounded-lg border font-bold cursor-pointer transition-all ${
                    interestRate === '12.0'
                      ? 'bg-pine-100 border-pine-400 text-pine-800 dark:bg-pine-900/50 dark:text-pine-200'
                      : 'bg-card border-line text-muted hover:text-ink'
                  }`}
                >
                  12% (Personal)
                </button>
                <button
                  type="button"
                  onClick={() => setInterestRate('36.0')}
                  className={`text-xs px-2 py-0.5 rounded-lg border font-bold cursor-pointer transition-all ${
                    interestRate === '36.0'
                      ? 'bg-flare-100 border-flare-400 text-flare-800 dark:bg-flare-900/50 dark:text-flare-200'
                      : 'bg-card border-line text-muted hover:text-ink'
                  }`}
                >
                  36% (Card)
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input
            type="number"
            step="any"
            label={type === 'family_peer' ? 'Monthly Repayment (Optional)' : 'Monthly EMI Amount'}
            placeholder={type === 'family_peer' ? '0.00 (Flexible / On-Demand)' : '0.00'}
            value={emiAmount}
            onChange={(e) => setEmiAmount(e.target.value)}
            tabularNums
          />

          <Input
            type="number"
            label="Remaining Tenure (Months)"
            placeholder="e.g. 180"
            value={tenureRemainingMonths}
            onChange={(e) => setTenureRemainingMonths(e.target.value)}
            tabularNums
          />
        </div>

        <div>
          <StyledDatePicker
            label="Next EMI Due Date"
            value={nextDueDate}
            onChange={setNextDueDate}
            allowClear
            placeholder="Select due date"
          />
        </div>

        {/* Progressive Optional Pills (Notes & Loan Documents) */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              showNotes || notes
                ? 'border-pine/50 bg-pine-soft text-pine-text'
                : 'border-line bg-card2 text-muted hover:text-ink'
            }`}
          >
            <StickyNote className="w-3.5 h-3.5" />
            <span>{showNotes ? 'Hide Notes' : '+ Add Notes / A/C #'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAttachments((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              showAttachments || attachments.length > 0
                ? 'border-pine/50 bg-pine-soft text-pine-text'
                : 'border-line bg-card2 text-muted hover:text-ink'
            }`}
          >
            <Paperclip className="w-3.5 h-3.5" />
            <span>{attachments.length > 0 ? `Documents (${attachments.length})` : '+ Attach Sanction / NOC'}</span>
          </button>
        </div>

        {(showNotes || notes) && (
          <div className="anim-pop">
            <Input
              label="Notes / Loan Account Number"
              placeholder="e.g. Loan A/C # 981240124"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        )}

        {/* Bank Credit Toggle for New Liabilities */}
        {!liabilityToEdit && (
          <div className="p-3.5 rounded-2xl border border-line bg-moss/60 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="block text-xs font-bold text-ink">
                  Bank Balance Credit
                </span>
                <span className="block text-xs text-muted mt-0.5">
                  {linkToBank
                    ? 'Credits newly disbursed loan amount into your bank account ledger'
                    : 'Pre-existing loan / debt — does not affect current bank balance (Recommended for existing loans)'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLinkToBank(!linkToBank)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  linkToBank ? 'bg-pine-600' : 'bg-ink/20'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                    linkToBank ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {linkToBank && (
              <div className="pt-2 border-t border-line/60">
                <Select
                  label="Credit Loan Proceeds Into Account"
                  value={bankAccountId}
                  onChange={(e: any) => setBankAccountId(e.target.value)}
                  options={accounts.map((a) => ({
                    value: a.id,
                    label: `${a.name} (${a.currency} ${a.balance.toFixed(2)})`,
                  }))}
                  helperText="Creates a linked double-entry disbursement into this account"
                />
              </div>
            )}
          </div>
        )}

        {(showAttachments || attachments.length > 0) && (
          <div className="pt-2 border-t border-line/60 anim-pop">
            <AttachmentField
              label="Loan Documents, Sanctions & NOCs"
              attachments={attachments}
              onChange={setAttachments}
              entityType="liability"
              defaultFolderId="loans"
            />
          </div>
        )}
        </div>

        <div className="shrink-0 flex items-center justify-end gap-2 pt-3 mt-3 border-t border-line bg-card">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>
            {liabilityToEdit ? 'Update Liability' : 'Save Liability'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
