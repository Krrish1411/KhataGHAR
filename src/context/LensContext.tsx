import React, { createContext, useContext, useState } from 'react';

export type InterfaceLens = 'simple' | 'essentials' | 'pro';

interface LensContextType {
  lens: InterfaceLens;
  isPro: boolean;
  isSimple: boolean;
  setLens: (lens: InterfaceLens) => void;
  toggleLens: () => void;
}

const LENS_STORAGE_KEY = 'khataghar_interface_lens';

const LensContext = createContext<LensContextType | undefined>(undefined);

export const LensProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lens, setLensState] = useState<InterfaceLens>(() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(LENS_STORAGE_KEY) : null;
      if (saved === 'pro' || saved === 'simple' || saved === 'essentials') return saved;
    } catch {
      // ignore storage errors
    }
    return 'essentials';
  });

  const setLens = (next: InterfaceLens) => {
    setLensState(next);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(LENS_STORAGE_KEY, next);
      }
    } catch {
      // ignore storage errors
    }
  };

  const toggleLens = () => setLens(lens === 'essentials' ? 'pro' : 'essentials');

  return (
    <LensContext.Provider
      value={{ lens, isPro: lens === 'pro', isSimple: lens === 'simple', setLens, toggleLens }}
    >
      {children}
    </LensContext.Provider>
  );
};

export function useLens() {
  const ctx = useContext(LensContext);
  if (!ctx) {
    throw new Error('useLens must be used within a LensProvider');
  }
  return ctx;
}
