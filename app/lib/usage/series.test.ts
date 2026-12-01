// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';

import { versionSlots } from './series';

const RELEASES = ['1.0.0', '1.1.0', '1.2.0', '2.0.0', '2.1.0', '2.2.0', '2.3.0', '2.4.0'];

describe('versionSlots', () => {
  it('gives releases in a row the colours in turn, by their place among all releases', () => {
    expect([...versionSlots(['2.0.0', '2.1.0', '2.2.0', '2.3.0'], RELEASES, 4)]).toEqual([
      ['2.0.0', 3], ['2.1.0', 0], ['2.2.0', 1], ['2.3.0', 2],
    ]);
  });

  it('keeps a version its colour when a newer release is named', () => {
    const before = versionSlots(['2.0.0', '2.1.0', '2.2.0', '2.3.0'], RELEASES, 4);
    const after = versionSlots(['2.1.0', '2.2.0', '2.3.0', '2.4.0'], RELEASES, 4);
    expect(['2.1.0', '2.2.0', '2.3.0'].map((v) => after.get(v))).toEqual(['2.1.0', '2.2.0', '2.3.0'].map((v) => before.get(v)));
  });

  it('never gives two versions named together one colour', () => {
    // 1.1.0 and 2.2.0 are four releases apart: both would take colour 1.
    const slots = versionSlots(['1.1.0', '2.2.0', '2.3.0', '2.4.0'], RELEASES, 4);
    expect(new Set(slots.values()).size).toBe(4);
    expect(slots.get('1.1.0')).toBe(1);
  });

  it('refuses more versions than colours', () => {
    expect(() => versionSlots(['1.0.0', '1.1.0', '1.2.0'], RELEASES, 2)).toThrow(RangeError);
  });
});
