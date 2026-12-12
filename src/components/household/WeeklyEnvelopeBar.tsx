import React, { useMemo, useRef, useState } from 'react';
import { SlidersHorizontal, Share2, Check, X } from 'lucide-react';
import type { Account, Transaction } from '../../types';
import {
  getWeeklyHouseholdBudget,
  setWeeklyHouseholdBudget,
  weeklyEnvelope,
} from '../../domain/envelope';
import { formatCurrency } from '../../utils/formatters';
import { useToast } from '../../ui/Toast';
import { usePrivacy } from '../../context/PrivacyContext';

interface WeeklyEnvelopeBarProps {
  vaultId: string;
  account: Account;
  transactions: Transaction[];
  numberFormat?: 'indian' | 'international';
  largeText?: boolean;
  labels?: {
    setBudget?: string;
    editBudget?: string;
    budgetPrompt?: string;
    save?: string;
    shareSummary?: string;
    sharedToast?: string;
    formatLeftLine?: (leftFormatted: string, daysLeft: number) => string;
    formatOverLine?: (overFormatted: string, daysLeft: number) => string;
  };
}

export const WeeklyEnvelopeBar: React.FC<WeeklyEnvelopeBarProps> = ({
  vaultId,
  account,
  transactions,
  numberFormat = 'indian',
  largeText = false,
  labels,
}) => {
  const { toast } = useToast();
  const { isPrivacyMode } = usePrivacy();
  const shareCardRef = useRef<HTMLDivElement>(null);

  const [budget, setBudget] = useState<number>(() => getWeeklyHouseholdBudget(vaultId));
  const [isEditing, setIsEditing] = useState(false);
  const [draftBudget, setDraftBudget] = useState(() => (budget > 0 ? String(budget) : ''));
  const [isSharing, setIsSharing] = useState(false);

  const stats = useMemo(
    () => weeklyEnvelope(transactions, account.id, budget),
    [transactions, account.id, budget]
  );

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(draftBudget);
    const next = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    setWeeklyHouseholdBudget(vaultId, next);
    setBudget(next);
    setIsEditing(false);
  };

  const handleShareCard = async () => {
    if (!shareCardRef.current || isSharing) return;
    setIsSharing(true);
    try {
      const { default: html2canvas } = await import('html2canvas');
      const canvas = await html2canvas(shareCardRef.current, {
        scale: 2,
        backgroundColor: '#FFFDF7',
        useCORS: true,
      });
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (!blob) throw new Error('Image export failed');

      const filename = `GrowLedger-Household-Cash-${new Date().toISOString().slice(0, 10)}.png`;
      const file = new File([blob], filename, { type: 'image/png' });

      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: 'Household Cash — Weekly Summary',
          });
          toast({ message: labels?.sharedToast || 'Weekly summary shared' });
          return;
        } catch {
          // Fall through to PNG download if user cancels native share or share rejects
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ message: labels?.sharedToast || 'Weekly summary image saved' });
    } catch {
      toast({ message: 'Could not create summary image.' });
    } finally {
      setIsSharing(false);
    }
  };

  const clampedPct = Math.max(0, Math.min(100, stats.pctUsed));
  const isAttention = stats.pctUsed >= 80;
  const barColorClass = isAttention ? 'bg-mari' : 'bg-pine';

  const leftFormatted = isPrivacyMode
    ? '₹ ••••'
    : formatCurrency(Math.max(0, stats.left), account.currency, numberFormat);
  const overFormatted = isPrivacyMode
    ? '₹ ••••'
    : formatCurrency(Math.abs(stats.left), account.currency, numberFormat);

  const summarySentence =
    stats.left >= 0
      ? labels?.formatLeftLine
        ? labels.formatLeftLine(leftFormatted, stats.daysLeft)
        : `${leftFormatted} left this week · ${stats.daysLeft} days left`
      : labels?.formatOverLine
      ? labels.formatOverLine(overFormatted, stats.daysLeft)
      : `${overFormatted} over weekly budget · ${stats.daysLeft} days left`;

  if (isEditing) {
    return (
      <form
        onSubmit={handleSaveBudget}
        className="p-3 rounded-2xl bg-moss border border-line space-y-2.5"
      >
        <label className="block text-sm font-bold text-ink">
          {labels?.budgetPrompt || 'Weekly household cash budget (0 = hide bar)'}
        </label>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min="0"
            step="any"
            value={draftBudget}
            onChange={(e) => setDraftBudget(e.target.value)}
            placeholder="e.g. 3000"
            className="flex-1 min-h-[48px] px-3 rounded-xl border border-line bg-card text-base font-mono font-bold text-ink"
            autoFocus
          />
          <button
            type="submit"
            className="min-w-[48px] min-h-[48px] px-3 rounded-xl bg-pine text-white font-bold flex items-center justify-center cursor-pointer"
            aria-label={labels?.save || 'Save budget'}
          >
            <Check className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="min-w-[48px] min-h-[48px] px-3 rounded-xl bg-card border border-line text-muted hover:text-ink flex items-center justify-center cursor-pointer"
            aria-label="Cancel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </form>
    );
  }

  if (budget <= 0) {
    return (
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={() => {
            setDraftBudget('');
            setIsEditing(true);
          }}
          className="min-h-[48px] px-3 rounded-xl text-sm font-semibold text-muted hover:text-ink hover:bg-moss flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>{labels?.setBudget || 'Set weekly budget'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Visible Envelope Bar & Controls */}
      <div className="p-3.5 rounded-2xl bg-moss border border-line space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <p className={`font-semibold text-ink ${largeText ? 'text-lg' : 'text-sm'}`}>
            {summarySentence}
          </p>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleShareCard}
              disabled={isSharing}
              className="min-h-[48px] min-w-[48px] px-2.5 rounded-xl text-xs font-bold text-pine-text hover:bg-card flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              aria-label={labels?.shareSummary || 'Share weekly summary image'}
              title={labels?.shareSummary || 'Share weekly summary image'}
            >
              <Share2 className="w-4 h-4" />
              <span>{labels?.shareSummary || 'Share'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftBudget(String(budget));
                setIsEditing(true);
              }}
              className="min-h-[48px] min-w-[48px] px-2.5 rounded-xl text-xs font-semibold text-muted hover:text-ink hover:bg-card flex items-center justify-center gap-1 cursor-pointer transition-colors"
              aria-label={labels?.editBudget || 'Edit weekly budget'}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          className="h-3 w-full rounded-full bg-card border border-line overflow-hidden"
          role="progressbar"
          aria-valuenow={Math.min(100, Math.round(stats.pctUsed))}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${barColorClass}`}
            style={{ width: `${clampedPct}%` }}
          />
        </div>
      </div>

      {/* Off-screen clean shareable card rendered for WhatsApp / Family group PNG export */}
      <div className="fixed -left-[9999px] top-0 pointer-events-none" aria-hidden="true">
        <div
          ref={shareCardRef}
          style={{
            width: 420,
            padding: 24,
            backgroundColor: '#FFFDF7',
            color: '#17251D',
            borderRadius: 20,
            border: '2px solid #E4E0D0',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, color: '#0E5138', letterSpacing: 0.8 }}>
            GROWLEDGER · HOUSEHOLD CASH
          </div>
          <div style={{ fontSize: 32, fontWeight: 800, marginTop: 8 }}>
            {formatCurrency(account.balance, account.currency, numberFormat)}
          </div>
          <div style={{ fontSize: 13, color: '#26382E', marginTop: 2 }}>Cash available</div>
          <div
            style={{
              marginTop: 16,
              padding: 14,
              borderRadius: 14,
              backgroundColor: '#F4F1E8',
              border: '1px solid #E4E0D0',
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 700 }}>{summarySentence}</div>
            <div style={{ fontSize: 13, color: '#26382E', marginTop: 6 }}>
              Spent this week: {formatCurrency(stats.spent, account.currency, numberFormat)} /{' '}
              {formatCurrency(budget, account.currency, numberFormat)}
            </div>
            <div
              style={{
                marginTop: 10,
                height: 10,
                width: '100%',
                borderRadius: 999,
                backgroundColor: '#FFFDF7',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${clampedPct}%`,
                  backgroundColor: isAttention ? '#E8940A' : '#12855A',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
