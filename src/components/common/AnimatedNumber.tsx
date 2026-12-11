import React, { useEffect, useState, useRef } from 'react';
import { formatCurrency, formatCompactCurrency, formatPercent } from '../../utils/formatters';
import type { CurrencyCode, NumberFormatType } from '../../types';

interface AnimatedNumberProps {
  value: number;
  currency?: CurrencyCode;
  numberFormat?: NumberFormatType;
  isPrivacyMode?: boolean;
  isCompact?: boolean;
  isPercent?: boolean;
  decimals?: number;
  className?: string;
  durationMs?: number;
}

/**
 * Digital-clock style smooth counting number with tabular-nums alignment.
 * Counts smoothly from 0 on mount and interpolates on updates.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  currency = 'INR',
  numberFormat = 'indian',
  isPrivacyMode = false,
  isCompact = false,
  isPercent = false,
  decimals = 2,
  className = '',
  durationMs = 280,
}) => {
  const [displayValue, setDisplayValue] = useState<number>(0);
  const prevValueRef = useRef<number>(0);

  useEffect(() => {
    if (isPrivacyMode) {
      setDisplayValue(value);
      prevValueRef.current = value;
      return;
    }

    const startVal = prevValueRef.current;
    const endVal = value;
    const diff = endVal - startVal;

    if (Math.abs(diff) < 0.001) {
      setDisplayValue(endVal);
      prevValueRef.current = endVal;
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Ease-out quintic for crisp digital-clock deceleration
      const eased = 1 - Math.pow(1 - progress, 4);
      const current = startVal + diff * eased;
      setDisplayValue(current);

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevValueRef.current = endVal;
        setDisplayValue(endVal);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, isPrivacyMode, durationMs]);

  if (isPrivacyMode) {
    return <span className={`tabular-nums num ${className}`}>••••••</span>;
  }

  let formatted: string;
  if (isPercent) {
    formatted = formatPercent(displayValue, decimals);
  } else if (isCompact) {
    formatted = formatCompactCurrency(displayValue, currency, numberFormat);
  } else {
    formatted = formatCurrency(displayValue, currency, numberFormat, false, decimals);
  }

  return <span className={`tabular-nums num ${className}`}>{formatted}</span>;
};
