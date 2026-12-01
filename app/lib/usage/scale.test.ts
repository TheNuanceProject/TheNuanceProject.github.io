// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';

import { axisLabels, monthStarts, niceScale, ticksOf } from './scale';

describe('niceScale', () => {
  it.each([
    [0, { top: 2, step: 1 }],
    [1, { top: 1, step: 1 }],
    [7, { top: 10, step: 5 }],
    [193, { top: 200, step: 100 }],
    [17, { top: 20, step: 10 }],
  ])('rounds %i up to a scale of whole steps', (most, scale) => {
    expect(niceScale(most)).toEqual(scale);
  });

  it('takes more steps when asked', () => {
    expect(niceScale(193, 4)).toEqual({ top: 200, step: 50 });
    expect(ticksOf(niceScale(193, 4))).toEqual([0, 50, 100, 150, 200]);
  });
});

describe('monthStarts', () => {
  it('finds the first day of each month in a run', () => {
    // 2026-10-18 is day 20744; November 1 is 14 days later.
    expect(monthStarts(20744, 44)).toEqual([14]);
  });
});

describe('axisLabels', () => {
  it('labels the first and last day, and each month between them', () => {
    expect(axisLabels(20744, 44)).toEqual([
      { i: 0, text: 'Oct 18' },
      { i: 14, text: 'Nov' },
      { i: 43, text: 'Nov 30' },
    ]);
  });

  it('leaves out a month that begins too near an end, and labels one day once', () => {
    expect(axisLabels(20744 + 12, 32).map((label) => label.text)).toEqual(['Oct 30', 'Nov 30']);
    expect(axisLabels(20744, 1)).toEqual([{ i: 0, text: 'Oct 18' }]);
  });
});
