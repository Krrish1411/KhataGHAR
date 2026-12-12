import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface ConfirmSheetOptions {
  title: string;
  body: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface ConfirmSheetContextValue {
  confirm: (options: ConfirmSheetOptions) => Promise<boolean>;
}

const ConfirmSheetContext = createContext<ConfirmSheetContextValue | undefined>(undefined);

export const ConfirmSheetProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [options, setOptions] = useState<ConfirmSheetOptions | null>(null);
  const resolverRef = useRef<((result: boolean) => void) | null>(null);

  const confirm = useCallback((opts: ConfirmSheetOptions): Promise<boolean> => {
    setOptions(opts);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const handleClose = (result: boolean) => {
    setOptions(null);
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
  };

  return (
    <ConfirmSheetContext.Provider value={{ confirm }}>
      {children}
      {options && (
        <div
          className="fixed inset-0 z-[170] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => handleClose(false)}
        >
          <div
            className="w-full sm:max-w-md bg-card border border-line rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 space-y-4 anim-sheet sm:anim-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-2xl grid place-items-center shrink-0 ${
                    options.danger
                      ? 'bg-flare-soft text-flare-text'
                      : 'bg-pine-soft text-pine-text'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h3 className="font-display font-bold text-base sm:text-lg text-ink">
                  {options.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => handleClose(false)}
                className="p-1.5 rounded-xl text-muted hover:text-ink hover:bg-card2 cursor-pointer"
                aria-label="Close confirmation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-muted leading-relaxed">{options.body}</p>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-line">
              <button
                type="button"
                onClick={() => handleClose(false)}
                className="px-4 py-2 rounded-xl border border-line bg-card2 hover:bg-moss text-xs font-bold text-ink cursor-pointer"
              >
                {options.cancelLabel || 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => handleClose(true)}
                className={`px-5 py-2 rounded-xl text-xs font-bold text-white shadow-sm cursor-pointer ${
                  options.danger
                    ? 'bg-flare-600 hover:bg-flare-500'
                    : 'bg-pine-700 hover:bg-pine-600'
                }`}
              >
                {options.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmSheetContext.Provider>
  );
};

export function useConfirmSheet() {
  const ctx = useContext(ConfirmSheetContext);
  if (!ctx) {
    throw new Error('useConfirmSheet must be used within ConfirmSheetProvider');
  }
  return ctx;
}
