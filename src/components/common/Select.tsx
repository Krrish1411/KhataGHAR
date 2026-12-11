import React, { useId } from 'react';
import { StyledSelect } from './StyledSelect';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  label?: string;
  value: string;
  onChange: (e: any) => void;
  options: SelectOption[];
  error?: string;
  helperText?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
}

export const Select: React.FC<SelectProps> = ({
  label,
  value,
  onChange,
  options,
  error,
  helperText,
  placeholder = 'Select…',
  disabled = false,
  className = '',
  id: customId,
}) => {
  const autoId = useId();
  const id = customId || autoId;

  return (
    <div className={`space-y-1 ${disabled ? 'opacity-50 pointer-events-none' : ''} ${className}`}>
      {label && (
        <label htmlFor={id} className="block text-xs font-bold uppercase tracking-wider text-muted">
          {label}
        </label>
      )}
      <StyledSelect
        value={value}
        onChange={(nextVal) => onChange({ target: { value: nextVal } })}
        options={options.filter((o) => !o.disabled).map((o) => ({ value: o.value, label: o.label }))}
        placeholder={placeholder}
      />
      {error && <p className="text-xs text-flare-text font-semibold">{error}</p>}
      {helperText && !error && <p className="text-xs text-muted">{helperText}</p>}
    </div>
  );
};
