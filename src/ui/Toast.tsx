import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { X } from 'lucide-react';

export interface ToastOptions {
  message: string;
  action?: {
    label: string;
    onClick: () => void | Promise<void>;
  };
  duration?: number;
}

interface ActiveToast extends ToastOptions {
  id: string;
}

interface ToastContextValue {
  toast: (options: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ActiveToast[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (options: ToastOptions) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const duration = options.duration ?? (options.action ? 5500 : 3800);
      setToasts((prev) => [...prev.slice(-2), { ...options, id }]);
      if (duration > 0) {
        window.setTimeout(() => {
          dismiss(id);
        }, duration);
      }
    },
    [dismiss]
  );

  // Listen to global custom toast events (e.g. from AuthContext before children mount)
  useEffect(() => {
    const onGlobalToast = (e: Event) => {
      const detail = (e as CustomEvent<ToastOptions>).detail;
      if (detail?.message) {
        toast(detail);
      }
    };
    window.addEventListener('growledger-toast', onGlobalToast);
    return () => window.removeEventListener('growledger-toast', onGlobalToast);
  }, [toast]);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[160] flex flex-col gap-2 w-[92%] max-w-md pointer-events-none"
          aria-live="polite"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className="pointer-events-auto px-4 py-3 rounded-2xl bg-card border border-line text-ink shadow-2xl flex items-center justify-between gap-3 anim-pop"
            >
              <span className="text-sm font-medium text-ink leading-snug flex-1">
                {t.message}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {t.action && (
                  <button
                    type="button"
                    onClick={() => {
                      void t.action?.onClick();
                      dismiss(t.id);
                    }}
                    className="px-3 py-1 rounded-xl bg-pine-soft text-pine-text text-xs font-bold hover:opacity-90 cursor-pointer"
                  >
                    {t.action.label}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  className="p-1 rounded-lg text-muted hover:text-ink hover:bg-card2 cursor-pointer"
                  aria-label="Dismiss notification"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
