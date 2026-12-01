// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';

import { COLOURS } from '~/lib/design-tokens';
import { BROWSER_COLOURS, DEFAULT_THEME, STORAGE_KEY, THEME_SCRIPT, asTheme } from '~/lib/theme-choice';

/** Runs the head script on a page built in the default theme, with what
 *  the browser keeps, and gives back the theme and browser colour after. */
function run(kept: () => string | null): { theme: string | null; colour: string | null } {
  const root = new Map<string, string>([['data-theme', DEFAULT_THEME]]);
  const meta = new Map<string, string>([['content', BROWSER_COLOURS[DEFAULT_THEME]]]);
  const element = (attributes: Map<string, string>) => ({
    getAttribute: (name: string) => attributes.get(name) ?? null,
    setAttribute: (name: string, value: string) => void attributes.set(name, value),
  });
  const document = {
    documentElement: element(root),
    querySelector: (selector: string) => (selector === 'meta[name="theme-color"]' ? element(meta) : null),
  };
  const localStorage = {
    getItem: (key: string) => (key === STORAGE_KEY ? kept() : null),
  };
  new Function('document', 'localStorage', THEME_SCRIPT)(document, localStorage);
  return { theme: root.get('data-theme') ?? null, colour: meta.get('content') ?? null };
}

describe('the theme', () => {
  it('is dark for a visitor who has not chosen one', () => {
    expect(DEFAULT_THEME).toBe('dark');
    expect(run(() => null)).toEqual({ theme: 'dark', colour: COLOURS.dark.paper });
  });

  it('is the one a visitor chose, with the browser colour of that theme', () => {
    expect(run(() => 'light')).toEqual({ theme: 'light', colour: COLOURS.light.paper });
    expect(run(() => 'dark')).toEqual({ theme: 'dark', colour: COLOURS.dark.paper });
  });

  it('stays dark when what the browser kept is not a theme', () => {
    expect(run(() => 'sepia')).toEqual({ theme: 'dark', colour: COLOURS.dark.paper });
    expect(run(() => '')).toEqual({ theme: 'dark', colour: COLOURS.dark.paper });
  });

  it('stays dark when the browser will not say what it kept', () => {
    expect(
      run(() => {
        throw new Error('blocked');
      })
    ).toEqual({ theme: 'dark', colour: COLOURS.dark.paper });
  });

  it('reads back only a theme', () => {
    expect(asTheme('light')).toBe('light');
    expect(asTheme('dark')).toBe('dark');
    expect(asTheme('Dark')).toBeNull();
    expect(asTheme(null)).toBeNull();
  });
});
