import React, { createContext, useContext, useState } from 'react';

export type InterfaceLens = 'essentials' | 'pro';

interface LensContextType {
  lens: InterfaceLens;
  isPro: boolean;
  setLens: (lens: InterfaceLens) => void;
  toggleLens: () => void;
}

const LENS_STORAGE_KEY = 'khataghar_interface_lens';

const LensContext = createContext<LensContextType | undefined>(undefined);

export const LensProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lens, setLensState] = useState<InterfaceLens>(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(LENS_STORAGE_KEY) : null;
    return saved === 'pro' ? 'pro' : 'essentials';
  });

  const setLens = (next: InterfaceLens) => {
    setLensState(next);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LENS_STORAGE_KEY, next);
    }
  };

  const toggleLens = () => setLens(lens === 'essentials' ? 'pro' : 'essentials');

  return (
    <LensContext.Provider value={{ lens, isPro: lens === 'pro', setLens, toggleLens }}>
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
