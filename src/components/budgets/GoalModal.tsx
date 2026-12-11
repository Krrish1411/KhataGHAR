import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Input } from '../common/Input';
import { Select } from '../common/Select';
import { Button } from '../common/Button';
import { useVault } from '../../context/VaultContext';
import { formatDateISO } from '../../utils/dates';
import type { SavingsGoal, CurrencyCode } from '../../types';
import { Target, Paperclip, StickyNote } from 'lucide-react';
import { AttachmentField, type AttachmentItem } from '../documents/AttachmentField';
import { StyledDatePicker } from '../common/StyledDatePicker';

interface GoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  goalToEdit?: SavingsGoal;
}

export const GoalModal: React.FC<GoalModalProps> = ({
  isOpen,
  onClose,
  goalToEdit,
}) => {
  const {
    addGoal,
    updateGoal,
    activeVault,
    documents,
    addDocument,
    linkDocumentToEntity,
    unlinkDocumentFromEntity,
  } = useVault();

  const [name, setName] = useState(goalToEdit?.name || '');
  const [targetAmount, setTargetAmount] = useState(goalToEdit ? String(goalToEdit.targetAmount) : '');
  const [currentAmount, setCurrentAmount] = useState(goalToEdit ? String(goalToEdit.currentAmount) : '0');
  const [targetDate, setTargetDate] = useState(
    goalToEdit?.targetDate ||
      formatDateISO(new Date(new Date().setFullYear(new Date().getFullYear() + 1)))
  );
  const [currency, setCurrency] = useState<CurrencyCode>(goalToEdit?.currency || activeVault?.currency || 'INR');
  const [notes, setNotes] = useState(goalToEdit?.notes || '');
  const [showNotes, setShowNotes] = useState(Boolean(goalToEdit?.notes));
  const [showAttachments, setShowAttachments] = useState(false);
  const [deductFromAvailableToSpend, setDeductFromAvailableToSpend] = useState<boolean>(
    goalToEdit?.deductFromAvailableToSpend ?? true
  );
  const [attachments, setAttachments] = useState<AttachmentItem[]>(() => {
    if (!goalToEdit) return [];
    return documents
      .filter((d) => d.linkedId === goalToEdit.id || d.links?.some((l) => l.entityId === goalToEdit.id))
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
      setError('Please provide a goal name');
      return;
    }

    const numTarget = parseFloat(targetAmount);
    const numCurrent = parseFloat(currentAmount) || 0;

    if (isNaN(numTarget) || numTarget <= 0) {
      setError('Please enter a valid target amount');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      let targetGoalId = goalToEdit ? goalToEdit.id : '';
      if (goalToEdit) {
        await updateGoal({
          ...goalToEdit,
          name: name.trim(),
          targetAmount: numTarget,
          currentAmount: numCurrent,
          targetDate,
          currency,
          notes: notes.trim() || undefined,
          isCompleted: numCurrent >= numTarget,
          deductFromAvailableToSpend,
        });
      } else {
        const newGoal = await addGoal({
          name: name.trim(),
          targetAmount: numTarget,
          currentAmount: numCurrent,
          targetDate,
          currency,
          notes: notes.trim() || undefined,
          isCompleted: numCurrent >= numTarget,
          deductFromAvailableToSpend,
        });
        targetGoalId = newGoal.id;
      }

      const targetGoalName = name.trim();

      // Sync attachments in Document Hub:
      const existingAttachedDocs = documents.filter(
        (d) => d.linkedId === targetGoalId || d.links?.some((l) => l.entityId === targetGoalId)
      );
      const currentAttachedIds = new Set(attachments.map((a) => a.id).filter(Boolean));

      for (const oldDoc of existingAttachedDocs) {
        if (!currentAttachedIds.has(oldDoc.id)) {
          await unlinkDocumentFromEntity(oldDoc.id, 'goal', targetGoalId);
        }
      }

      for (const item of attachments) {
        if (item.isExistingHubDoc && item.id) {
          await linkDocumentToEntity(item.id, 'goal', targetGoalId, targetGoalName);
        } else if (!item.id && item.dataUrl) {
          await addDocument(
            {
              name: item.name,
              fileType: item.fileType,
              fileSize: item.fileSize,
              folderId: 'unfiled',
              thumbnailUrl: item.thumbnailUrl,
              isUncompressed: item.isUncompressed,
              linkedType: 'goal',
              linkedId: targetGoalId,
              links: [
                {
                  entityType: 'goal',
                  entityId: targetGoalId,
                  entityName: targetGoalName,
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
      setError(err?.message || 'Failed to save savings goal');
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
          <Target className="w-5 h-5 text-brand-500" />
          <span>{goalToEdit ? 'Edit Savings Goal' : 'Create Savings Goal'}</span>
        </div>
      }
      description="Track milestone savings for vacation, emergency fund, vehicle, or house downpayment"
      maxWidth="sm"
    >
      <form onSubmit={handleSubmit} className="flex flex-col max-h-[80vh]">
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4 no-scrollbar">
        {error && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs rounded-xl">
            {error}
          </div>
        )}

        <Input
          label="Goal Name"
          placeholder="e.g. Europe Trip 2027, New Car Downpayment"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            type="number"
            step="any"
            label="Target Amount"
            placeholder="0.00"
            value={targetAmount}
            onChange={(e) => setTargetAmount(e.target.value)}
            tabularNums
            required
          />

          <Input
            type="number"
            step="any"
            label="Current Saved Amount"
            placeholder="0.00"
            value={currentAmount}
            onChange={(e) => setCurrentAmount(e.target.value)}
            tabularNums
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <StyledDatePicker
            label="Target Completion Date"
            value={targetDate}
            onChange={setTargetDate}
          />

          <Select
            label="Currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            options={[
              { value: 'INR', label: 'INR (₹)' },
              { value: 'USD', label: 'USD ($)' },
              { value: 'EUR', label: 'EUR (€)' },
              { value: 'GBP', label: 'GBP (£)' },
            ]}
          />
        </div>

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
            <span>{showNotes ? 'Hide Strategy Notes' : '+ Add Strategy Notes'}</span>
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
            <span>{attachments.length > 0 ? `Documents (${attachments.length})` : '+ Attach Brochure / Quote'}</span>
          </button>
        </div>

        {(showNotes || notes) && (
          <div className="anim-pop">
            <Input
              label="Notes / Strategy"
              placeholder="e.g. Save 15,000 every month in recurring deposit"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        )}

        <div className="p-3.5 rounded-2xl bg-moss/70 border border-line space-y-1.5">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={deductFromAvailableToSpend}
              onChange={(e) => setDeductFromAvailableToSpend(e.target.checked)}
              className="mt-0.5 rounded border-line text-pine-600 focus:ring-pine-500 cursor-pointer"
            />
            <div>
              <span className="text-xs font-bold text-ink block">
                Deduct Current Savings from Available to Spend (Hero Green Box)
              </span>
              <p className="text-sm text-muted leading-relaxed mt-0.5">
                When checked, the amount currently saved in this goal is reserved from your liquid cash so you don't accidentally spend money already set aside for this goal.
              </p>
            </div>
          </label>
        </div>

        {(showAttachments || attachments.length > 0) && (
          <div className="anim-pop">
            <AttachmentField
              label="Goal Brochures, Quotations & Documents"
              attachments={attachments}
              onChange={setAttachments}
              entityType="goal"
              defaultFolderId="unfiled"
            />
          </div>
        )}
        </div>

        <div className="shrink-0 flex items-center justify-end gap-2 pt-3 mt-3 border-t border-line bg-card">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>
            {goalToEdit ? 'Update Goal' : 'Save Goal'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
