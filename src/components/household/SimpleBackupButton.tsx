import React, { useMemo, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useVault } from '../../context/VaultContext';
import { useToast } from '../../ui/Toast';
import { downloadFile, exportVaultEncryptedWithKey } from '../../services/backup';
import type { VaultData } from '../../types';

const LAST_BACKUP_PREFIX = 'growledger_last_backup_at_';

export function getLastBackupAt(vaultId: string): string | null {
  if (typeof localStorage === 'undefined' || !vaultId) return null;
  try {
    return localStorage.getItem(`${LAST_BACKUP_PREFIX}${vaultId}`);
  } catch {
    return null;
  }
}

export function setLastBackupAt(vaultId: string, iso: string): void {
  if (typeof localStorage === 'undefined' || !vaultId) return;
  try {
    localStorage.setItem(`${LAST_BACKUP_PREFIX}${vaultId}`, iso);
  } catch {
    // ignore storage errors
  }
}

export function getDaysSince(iso: string | null): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const diffDays = Math.floor((Date.now() - ms) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

interface SimpleBackupButtonProps {
  compact?: boolean;
  labels?: {
    backupNow?: string;
    backupReady?: string;
    lastBackupNever?: string;
    lastBackupToday?: string;
    formatLastBackupDays?: (days: number) => string;
    backupReminderOld?: string;
  };
}

export const SimpleBackupButton: React.FC<SimpleBackupButtonProps> = ({
  compact = false,
  labels,
}) => {
  const { activeVault, sessionKey } = useAuth();
  const {
    accounts,
    transactions,
    categories,
    peopleLedger,
    budgets,
    goals,
    assets,
    liabilities,
    documents,
    plannedExpenses,
    notes,
    folders,
  } = useVault();
  const { toast } = useToast();

  const [isExporting, setIsExporting] = useState(false);
  const [lastBackupIso, setLastBackupIso] = useState<string | null>(() =>
    activeVault ? getLastBackupAt(activeVault.id) : null
  );

  const daysAgo = useMemo(() => getDaysSince(lastBackupIso), [lastBackupIso]);

  const handleBackupNow = async () => {
    if (!activeVault || !sessionKey || isExporting) return;
    setIsExporting(true);
    try {
      const vaultData: VaultData = {
        accounts,
        transactions,
        categories,
        peopleLedger,
        budgets,
        goals,
        assets,
        liabilities,
        documents,
        plannedExpenses,
        notes,
        folders,
      };
      const encryptedJson = await exportVaultEncryptedWithKey(
        activeVault,
        vaultData,
        sessionKey
      );
      const dateStr = new Date().toISOString().slice(0, 10);
      const safeName = (activeVault.name || 'GrowLedger').replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `GrowLedger_Backup_${safeName}_${dateStr}.khataghar`;

      let shared = false;
      if (navigator.share) {
        try {
          const blob = new Blob([encryptedJson], { type: 'application/octet-stream' });
          const file = new File([blob], filename, { type: 'application/octet-stream' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: filename,
            });
            shared = true;
          }
        } catch {
          // Fall back to direct file download
        }
      }

      if (!shared) {
        downloadFile(encryptedJson, filename, 'application/octet-stream');
      }

      const nowIso = new Date().toISOString();
      setLastBackupAt(activeVault.id, nowIso);
      setLastBackupIso(nowIso);
      toast({ message: labels?.backupReady || 'Backup ready' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Backup failed';
      toast({ message: msg });
    } finally {
      setIsExporting(false);
    }
  };

  const statusText =
    daysAgo === null
      ? labels?.lastBackupNever || 'Last backup: Not yet'
      : daysAgo === 0
      ? labels?.lastBackupToday || 'Last backup: Today'
      : labels?.formatLastBackupDays
      ? labels.formatLastBackupDays(daysAgo)
      : `Last backup: ${daysAgo} days ago`;

  if (compact) {
    return (
      <button
        type="button"
        onClick={handleBackupNow}
        disabled={isExporting || !activeVault || !sessionKey}
        className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl border border-pine/40 bg-pine-soft text-pine-text text-xs font-bold hover:opacity-90 disabled:opacity-50 cursor-pointer transition-opacity"
      >
        <Share2 className="w-3.5 h-3.5" />
        <span>{isExporting ? 'Preparing…' : labels?.backupNow || 'One-Tap Backup / Share'}</span>
      </button>
    );
  }

  return (
    <div className="w-full space-y-2">
      <button
        type="button"
        onClick={handleBackupNow}
        disabled={isExporting || !activeVault || !sessionKey}
        className="w-full min-h-[52px] px-4 rounded-2xl border border-line bg-card hover:border-pine text-ink text-lg font-bold flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-50 transition-colors"
      >
        <Download className="w-5 h-5 text-pine-text shrink-0" />
        <span>{isExporting ? '…' : labels?.backupNow || 'Backup now'}</span>
      </button>

      <p className="text-center text-base text-muted font-medium">{statusText}</p>

      {daysAgo !== null && daysAgo > 14 && (
        <p className="text-center text-base font-semibold px-3 py-2 rounded-xl bg-mari-soft text-mari-text border border-mari/30">
          {labels?.backupReminderOld || 'Please take a backup soon (over 14 days)'}
        </p>
      )}
    </div>
  );
};
