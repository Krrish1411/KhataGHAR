import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';

interface StyledDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
  label?: string;
  allowClear?: boolean;
  placeholder?: string;
}

function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseISO(str: string): Date {
  const [y, m, d] = str.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const StyledDatePicker: React.FC<StyledDatePickerProps> = ({
  value,
  onChange,
  label,
  allowClear = false,
  placeholder = 'Select date',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const selectedDate = useMemo(() => (value ? parseISO(value) : new Date()), [value]);
  const [viewYear, setViewYear] = useState(selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(selectedDate.getMonth());

  useEffect(() => {
    if (value) {
      const d = parseISO(value);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
  }, [value]);

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUp = spaceBelow < 300 && spaceAbove > spaceBelow;
    const leftPos = Math.max(8, Math.min(rect.right - 288, window.innerWidth - 296));

    setMenuStyle({
      position: 'fixed',
      left: leftPos,
      width: 288,
      zIndex: 9999,
      ...(openUp
        ? { bottom: window.innerHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        popoverRef.current &&
        !popoverRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const handleScrollResize = () => updatePosition();

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleScrollResize);
    window.addEventListener('scroll', handleScrollResize, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleScrollResize);
      window.removeEventListener('scroll', handleScrollResize, true);
    };
  }, [isOpen]);

  const todayISO = useMemo(() => toISO(new Date()), []);
  const yesterdayISO = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toISO(d);
  }, []);

  const displayLabel = useMemo(() => {
    if (!value) return placeholder;
    if (value === todayISO) return `Today · ${selectedDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`;
    if (value === yesterdayISO) return `Yesterday · ${selectedDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`;
    return selectedDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }, [value, todayISO, yesterdayISO, selectedDate, placeholder]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="relative">
      {label && (
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted mb-1">
          <span className="flex items-center gap-1">
            <CalendarIcon className="w-3.5 h-3.5 text-pine-text" />
            <span>{label}</span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onChange(todayISO);
                setIsOpen(false);
              }}
              className={`text-xs font-semibold cursor-pointer lowercase ${value === todayISO ? 'text-pine-text underline' : 'text-muted hover:text-pine-text'}`}
            >
              today
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(yesterdayISO);
                setIsOpen(false);
              }}
              className={`text-xs font-semibold cursor-pointer lowercase ${value === yesterdayISO ? 'text-pine-text underline' : 'text-muted hover:text-pine-text'}`}
            >
              yesterday
            </button>
            {allowClear && value && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setIsOpen(false);
                }}
                className="text-xs font-semibold text-flare-text hover:underline cursor-pointer lowercase"
              >
                clear
              </button>
            )}
          </div>
        </div>
      )}

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        className="w-full rounded-xl border border-line bg-card hover:border-pine/50 px-3 py-2 text-xs font-semibold text-ink flex items-center justify-between gap-2 transition-all cursor-pointer"
      >
        <span className="truncate">{displayLabel}</span>
        <CalendarIcon className="w-3.5 h-3.5 text-pine-text shrink-0" />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={popoverRef}
            style={menuStyle}
            className="rounded-2xl border border-line bg-card shadow-2xl p-3 space-y-2.5 anim-pop"
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={prevMonth}
                className="p-1.5 rounded-lg hover:bg-card2 text-ink cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-display font-bold text-ink">
                {MONTHS[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={nextMonth}
                className="p-1.5 rounded-lg hover:bg-card2 text-ink cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-muted">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                <div key={d} className="py-1">{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((day, idx) => {
                if (!day) return <div key={`empty-${idx}`} />;
                const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const isSelected = iso === value;
                const isToday = iso === todayISO;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => {
                      onChange(iso);
                      setIsOpen(false);
                    }}
                    className={`h-8 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-pine-700 text-white shadow-sm'
                        : isToday
                        ? 'bg-pine-soft text-pine-text border border-pine/40'
                        : 'text-ink hover:bg-card2'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
