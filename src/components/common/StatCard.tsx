import React from 'react';
import { Card } from './Card';
import { Sparkline } from '../charts/Sparkline';
import { cn } from '../../utils/cn';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export interface StatCardProps {
  title: string;
  value: React.ReactNode;
  subtext?: string;
  icon?: React.ReactNode;
  iconColor?: string;
  sparkline?: number[];
  trend?: {
    value: string;
    isPositive?: boolean;
    isNeutral?: boolean;
    label?: string;
  };
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtext,
  icon,
  iconColor,
  sparkline,
  trend,
  size = 'md',
  onClick,
  className,
}) => {
  return (
    <Card
      hover={Boolean(onClick)}
      onClick={onClick}
      className={cn(
        'relative overflow-hidden flex flex-col justify-between',
        size === 'sm' && 'p-3.5 sm:p-4 space-y-2.5',
        size === 'md' && 'p-4 sm:p-5 space-y-3',
        size === 'lg' && 'p-5 sm:p-6 space-y-4',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1 min-w-0 flex-1">
          <span
            className={cn(
              'block font-bold uppercase tracking-wider text-muted truncate',
              size === 'sm' && 'text-xs',
              size === 'md' && 'text-xs',
              size === 'lg' && 'text-xs',
            )}
          >
            {title}
          </span>
          <div
            className={cn(
              'font-semibold tracking-tight text-ink tabular-nums font-mono leading-none',
              size === 'sm' && 'text-xl',
              size === 'md' && 'text-2xl sm:text-[1.625rem]',
              size === 'lg' && 'text-3xl sm:text-4xl',
            )}
          >
            {value}
          </div>
        </div>

        {icon && (
          <div
            className={cn(
              'rounded-inner flex-shrink-0 flex items-center justify-center bg-card2 border border-line',
              size === 'sm' && 'p-1.5 w-7 h-7',
              size === 'md' && 'p-2 w-9 h-9',
              size === 'lg' && 'p-2.5 w-10 h-10',
              iconColor,
            )}
          >
            {icon}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2 text-xs min-w-0">
          {trend && (
            <span
              className={cn(
                'inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full text-xs tabular-nums font-mono flex-shrink-0',
                trend.isNeutral
                  ? 'bg-card2 text-muted'
                  : trend.isPositive
                  ? 'bg-pine-soft text-pine-text'
                  : 'bg-flare-soft text-flare-text'
              )}
            >
              {trend.isNeutral ? (
                <Minus className="w-2.5 h-2.5" />
              ) : trend.isPositive ? (
                <TrendingUp className="w-2.5 h-2.5" />
              ) : (
                <TrendingDown className="w-2.5 h-2.5" />
              )}
              <span>{trend.value}</span>
            </span>
          )}
          {trend?.label && (
            <span className="text-muted text-xs truncate">{trend.label}</span>
          )}
          {subtext && !trend && (
            <span className="text-muted text-xs truncate">{subtext}</span>
          )}
        </div>

        {sparkline && sparkline.length > 1 && (
          <div className="flex-shrink-0">
            <Sparkline
              data={sparkline}
              width={64}
              height={22}
              color={trend ? (trend.isPositive ? 'emerald' : 'rose') : 'amber'}
            />
          </div>
        )}
      </div>
    </Card>
  );
};
