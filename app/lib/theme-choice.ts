// SPDX-License-Identifier: MIT
import { COLOURS } from '~/lib/design-tokens';

/**
 * Which theme a page shows, and how it is chosen.
 *
 * A visitor's own choice, made with the theme switch, is kept in the
 * browser and wins. Without one, every page is dark: the built HTML
 * carries the dark theme, so a page is dark from its first paint, even
 * before or without its scripts.
 */

export type Theme = 'light' | 'dark';

/** The theme of a visitor who has not chosen one. */
export const DEFAULT_THEME: Theme = 'dark';

/** Where a visitor's choice is kept in the browser. */
export const STORAGE_KEY = 'nuance-theme';

/** The browser's own colour around the page (the address bar on phones),
 *  the page's paper in each theme. */
export const BROWSER_COLOURS: Readonly<Record<Theme, string>> = {
  light: COLOURS.light.paper,
  dark: COLOURS.dark.paper,
};

/** A value read back from the browser, as a theme if it is one. */
export function asTheme(value: unknown): Theme | null {
  return value === 'light' || value === 'dark' ? value : null;
}

/**
 * The script that runs in the head before the page is drawn: it applies a
 * visitor's kept choice, so the page never flashes the other theme. With
 * no choice, or one it cannot read, the built page's theme stays.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(STORAGE_KEY)});if(t!=='light'&&t!=='dark')return;document.documentElement.setAttribute('data-theme',t);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',${JSON.stringify(BROWSER_COLOURS)}[t])}catch(e){}})()`;
