import React, { createContext, useContext, useEffect, useState } from 'react';

export type CuratedPalette = 'pine' | 'neel' | 'gulal';
export type ColorMode = 'light' | 'dark' | 'system';

// Backward-compatible union for legacy callers
export type ThemePalette =
  | CuratedPalette
  | 'ember'
  | 'night'
  | 'ocean'
  | 'dusk'
  | 'sand'
  | 'berry'
  | 'graphite'
  | 'tokyo-oled';

export type Theme = ThemePalette | 'dark' | 'light' | 'system';

interface ThemeContextType {
  theme: Theme;
  effectiveTheme: 'dark' | 'light';
  currentPalette: ThemePalette;
  palette: CuratedPalette;
  mode: ColorMode;
  setTheme: (theme: Theme) => void;
  setPalette: (palette: CuratedPalette) => void;
  setMode: (mode: ColorMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function mapLegacyTheme(saved: string | null): { palette: CuratedPalette; mode: ColorMode } {
  if (!saved || saved === 'pine' || saved === 'light' || saved === 'sand' || saved === 'ember') {
    return { palette: 'pine', mode: 'light' };
  }
  if (saved === 'night' || saved === 'dark' || saved === 'graphite' || saved === 'tokyo-oled') {
    return { palette: 'pine', mode: 'dark' };
  }
  if (saved === 'ocean') return { palette: 'neel', mode: 'light' };
  if (saved === 'dusk') return { palette: 'neel', mode: 'dark' };
  if (saved === 'berry') return { palette: 'gulal', mode: 'dark' };
  if (saved === 'system') return { palette: 'pine', mode: 'system' };
  if (saved === 'neel' || saved === 'gulal') return { palette: saved, mode: 'light' };
  return { palette: 'pine', mode: 'light' };
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [palette, setPaletteState] = useState<CuratedPalette>(() => {
    const savedPal = localStorage.getItem('khata_ghar_palette') as CuratedPalette | null;
    if (savedPal === 'pine' || savedPal === 'neel' || savedPal === 'gulal') return savedPal;
    return mapLegacyTheme(localStorage.getItem('khata_ghar_theme')).palette;
  });

  const [mode, setModeState] = useState<ColorMode>(() => {
    const savedMode = localStorage.getItem('khata_ghar_mode') as ColorMode | null;
    if (savedMode === 'light' || savedMode === 'dark' || savedMode === 'system') return savedMode;
    return mapLegacyTheme(localStorage.getItem('khata_ghar_theme')).mode;
  });

  const [effectiveTheme, setEffectiveTheme] = useState<'dark' | 'light'>('light');

  useEffect(() => {
    const root = document.documentElement;

    const apply = () => {
      const resolvedDark =
        mode === 'system'
          ? window.matchMedia('(prefers-color-scheme: dark)').matches
          : mode === 'dark';

      setEffectiveTheme(resolvedDark ? 'dark' : 'light');
      root.setAttribute('data-mode', resolvedDark ? 'dark' : 'light');
      root.setAttribute('data-theme', resolvedDark ? 'night' : palette);

      if (palette === 'pine') {
        root.removeAttribute('data-ui');
      } else {
        root.setAttribute('data-ui', palette);
      }

      if (resolvedDark) {
        root.classList.add('dark');
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#0a0f0c');
      } else {
        root.classList.remove('dark');
        const meta = palette === 'neel' ? '#4338CA' : palette === 'gulal' ? '#962069' : '#0E5138';
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', meta);
      }
    };

    apply();

    if (mode === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [palette, mode]);

  const runWithTransition = (fn: () => void) => {
    const doc = document as any;
    if (typeof doc.startViewTransition === 'function') {
      doc.startViewTransition(fn);
    } else {
      fn();
    }
  };

  const setPalette = (next: CuratedPalette) => {
    runWithTransition(() => {
      setPaletteState(next);
      localStorage.setItem('khata_ghar_palette', next);
    });
  };

  const setMode = (next: ColorMode) => {
    runWithTransition(() => {
      setModeState(next);
      localStorage.setItem('khata_ghar_mode', next);
    });
  };

  const setTheme = (newTheme: Theme) => {
    localStorage.setItem('khata_ghar_theme', newTheme);
    const mapped = mapLegacyTheme(newTheme);
    runWithTransition(() => {
      setPaletteState(mapped.palette);
      setModeState(mapped.mode);
      localStorage.setItem('khata_ghar_palette', mapped.palette);
      localStorage.setItem('khata_ghar_mode', mapped.mode);
    });
  };

  return (
    <ThemeContext.Provider
      value={{
        theme: mode === 'dark' ? 'night' : palette,
        effectiveTheme,
        currentPalette: palette,
        palette,
        mode,
        setTheme,
        setPalette,
        setMode,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
