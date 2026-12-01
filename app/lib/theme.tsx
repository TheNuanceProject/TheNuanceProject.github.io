// SPDX-License-Identifier: MIT
import { createContext, useCallback, useState, type ReactNode } from 'react';

import { BROWSER_COLOURS, DEFAULT_THEME, STORAGE_KEY, asTheme, type Theme } from '~/lib/theme-choice';

/**
 * Theme system.
 *
 * Centralised theme state with React Context. Any component in the
 * tree can read the current theme or toggle it via `useTheme()`.
 *
 * The built HTML carries `DEFAULT_THEME` on `<html>`, and the head script
 * in `root.tsx` (`THEME_SCRIPT`) replaces it with a visitor's kept choice
 * before the page is drawn. On the client, the initial state is read
 * directly from that attribute (`readDOMTheme`), so React state matches the
 * DOM from the first render. The `<html>` element carries
 * `suppressHydrationWarning`, which is what keeps React from stripping the
 * script-set `data-theme` during hydration. The visible theme is driven
 * entirely by that attribute and the CSS tokens keyed on it.
 */

export type { Theme };

export interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

// eslint-disable-next-line react-refresh/only-export-components
export const ThemeContext = createContext<ThemeContextValue | undefined>(
  undefined
);

function readDOMTheme(): Theme {
  if (typeof document === 'undefined') return DEFAULT_THEME;
  return asTheme(document.documentElement.getAttribute('data-theme')) ?? DEFAULT_THEME;
}

function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BROWSER_COLOURS[theme]);
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // localStorage can be blocked (private mode, sandboxed iframe, etc.).
    // The DOM attribute is authoritative either way.
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readDOMTheme);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    applyTheme(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      applyTheme(next);
      return next;
    });
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
