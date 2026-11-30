// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';

import type { UsagePlace } from '~/lib/build-data/usage-summary';

import { placeTitle } from './places';

const NAMES = { IN: 'India', DE: 'Germany' };

function place(changes: Partial<UsagePlace> = {}): UsagePlace {
  return { lat: 11.9, lon: 75.4, name: 'Kannur', country: 'IN', installations: 1, lastSeen: null, ...changes };
}

describe('placeTitle', () => {
  it('names a city by its name, with its country', () => {
    expect(placeTitle(place(), NAMES, null)).toEqual({ name: 'Kannur', country: 'India' });
  });

  it('names a city with no name by its country', () => {
    expect(placeTitle(place({ name: null }), NAMES, null)).toEqual({ name: 'A place in India', country: null });
  });

  it('names a place of no known country by the country at its position, once the map is here', () => {
    const unknown = place({ name: null, country: 'XX', lat: 52.5, lon: 13.4 });

    expect(placeTitle(unknown, NAMES, null)).toEqual({ name: 'A place', country: null });
    expect(placeTitle(unknown, NAMES, () => ({ code: 'DE', name: 'Germany' }))).toEqual({ name: 'A place in Germany', country: null });
    expect(placeTitle(unknown, NAMES, () => null)).toEqual({ name: 'A place at sea', country: null });
  });
});
