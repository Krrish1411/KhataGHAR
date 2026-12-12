import React, { useState } from 'react';
import { BellRing, Clock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { isNativeMobile } from '../../utils/native';
import {
  cancelDailyHouseholdReminder,
  scheduleDailyHouseholdReminder,
} from '../../utils/nativeNotification';

interface ReminderConfig {
  enabled: boolean;
  time: string; // HH:MM
}

const REMINDER_KEY_PREFIX = 'growledger_household_reminder_';

function loadReminderConfig(vaultId: string): ReminderConfig {
  if (typeof localStorage === 'undefined' || !vaultId) {
    return { enabled: false, time: '20:00' };
  }
  try {
    const raw = localStorage.getItem(`${REMINDER_KEY_PREFIX}${vaultId}`);
    if (!raw) return { enabled: false, time: '20:00' };
    const parsed = JSON.parse(raw);
    return {
      enabled: Boolean(parsed?.enabled),
      time:
        typeof parsed?.time === 'string' && /^\d{2}:\d{2}$/.test(parsed.time)
          ? parsed.time
          : '20:00',
    };
  } catch {
    return { enabled: false, time: '20:00' };
  }
}

function saveReminderConfig(vaultId: string, config: ReminderConfig): void {
  if (typeof localStorage === 'undefined' || !vaultId) return;
  try {
    localStorage.setItem(`${REMINDER_KEY_PREFIX}${vaultId}`, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

export const HouseholdReminderCard: React.FC = () => {
  const { activeVault } = useAuth();
  const vaultId = activeVault?.id || '';

  const [config, setConfig] = useState<ReminderConfig>(() => loadReminderConfig(vaultId));
  const [statusMessage, setStatusMessage] = useState('');

  // On web, hide the card if notifications are unsupported
  const notificationsSupported =
    isNativeMobile || (typeof window !== 'undefined' && 'Notification' in window);
  if (!notificationsSupported || !vaultId) {
    return null;
  }

  const applySchedule = async (next: ReminderConfig) => {
    setStatusMessage('');
    if (!next.enabled) {
      await cancelDailyHouseholdReminder(vaultId);
      saveReminderConfig(vaultId, next);
      setConfig(next);
      return;
    }

    const [hStr, mStr] = next.time.split(':');
    const hour = Math.min(23, Math.max(0, Number(hStr) || 20));
    const minute = Math.min(59, Math.max(0, Number(mStr) || 0));

    const result = await scheduleDailyHouseholdReminder(vaultId, hour, minute);
    if (result.permissionDenied) {
      const reverted = { ...next, enabled: false };
      saveReminderConfig(vaultId, reverted);
      setConfig(reverted);
      setStatusMessage(
        'Notification permission is denied. Please allow notifications in device settings.'
      );
      return;
    }

    saveReminderConfig(vaultId, next);
    setConfig(next);
    if (!isNativeMobile) {
      setStatusMessage(
        'Saved preference. Daily background reminders run automatically on the Android app.'
      );
    }
  };

  return (
    <div className="rounded-2xl border border-line bg-card p-4 sm:p-5 space-y-4 shadow-sm lift">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-pine-soft text-pine-text border border-line shrink-0">
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-ink">Evening Household Cash Reminder</h3>
            <p className="text-sm text-muted mt-0.5">
              Optional daily reminder: &ldquo;Did you log today&apos;s household expenses? Count your cash.&rdquo;
            </p>
          </div>
        </div>

        <label className="relative inline-flex items-center cursor-pointer shrink-0 min-h-[48px]">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => void applySchedule({ ...config, enabled: e.target.checked })}
            className="sr-only peer"
            aria-label="Enable evening household cash reminder"
          />
          <div className="w-11 h-6 bg-moss rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[14px] after:left-[2px] after:bg-white after:border-line after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pine border border-line"></div>
        </label>
      </div>

      {config.enabled && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-line">
          <label
            htmlFor="household-reminder-time"
            className="text-sm font-semibold text-ink flex items-center gap-2"
          >
            <Clock className="w-4 h-4 text-pine-text" />
            <span>Reminder time</span>
          </label>
          <input
            id="household-reminder-time"
            type="time"
            value={config.time}
            onChange={(e) => {
              const time = e.target.value || '20:00';
              void applySchedule({ ...config, time });
            }}
            className="min-h-[48px] px-3 rounded-xl border border-line bg-moss text-base font-mono font-bold text-ink"
          />
        </div>
      )}

      {statusMessage && (
        <p className="text-sm text-mari-text bg-mari-soft border border-mari/30 rounded-xl px-3 py-2 font-medium">
          {statusMessage}
        </p>
      )}
    </div>
  );
};
