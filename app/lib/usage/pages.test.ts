// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';

import { pageSet, pagesOf } from '~/lib/usage/pages';

describe('pages', () => {
  it('hold the rows in order, the last one with what is left', () => {
    expect(pagesOf([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(pagesOf([1, 2, 3, 4], 2)).toEqual([[1, 2], [3, 4]]);
  });

  it('are one empty page when there are no rows', () => {
    expect(pagesOf([], 10)).toEqual([[]]);
  });

  it('hold at least one row each', () => {
    expect(() => pagesOf([1], 0)).toThrow(RangeError);
    expect(() => pagesOf([1], 1.5)).toThrow(RangeError);
  });

  it('of every order are kept, with the page asked for in the order asked for', () => {
    const rows = { most: [3, 2, 1], newest: [1, 3, 2] };
    const set = pageSet(['most', 'newest'] as const, (order) => rows[order], 'newest', 1, 2);
    expect(set.pages).toEqual([[3, 2], [1], [1, 3], [2]]);
    expect(set).toMatchObject({ count: 2, page: 1, shown: 3 });
  });

  it('show the last page when one past it is asked for, and the first for one before it', () => {
    const set = pageSet(['only'] as const, () => [1, 2, 3], 'only', 5, 2);
    expect(set).toMatchObject({ count: 2, page: 1, shown: 1 });
    expect(pageSet(['only'] as const, () => [1, 2, 3], 'only', -1, 2)).toMatchObject({ page: 0, shown: 0 });
  });

  it('refuse an order that is not one of them', () => {
    expect(() => pageSet(['a'] as const, () => [], 'b' as 'a', 0, 2)).toThrow(RangeError);
  });
});
