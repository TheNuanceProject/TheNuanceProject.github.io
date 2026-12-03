// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';

import { USAGE_SAMPLE_MADE_AT, usageSample } from './fixtures/usage-summary-sample';
import { LIMITS, PERIOD_NAMES, type PeriodName, UsageSummaryError, countryCodes, dayDate, readUsageSummary } from './usage-summary';

type Sample = ReturnType<typeof sampleObject>;

function sampleObject() {
  return usageSample() as {
    form: number;
    madeAt: string;
    day: number;
    countingSince: number | null;
    periods: Record<PeriodName, {
      days: number | null;
      installations: number;
      countries: { code: string; installations: number; withoutPlace: number }[];
      withoutCountry: number;
      places: { lat: number; lon: number; name: string | null; country: string; installations: number; lastSeen: number | null }[];
      versions: { name: string; share: number }[] | null;
      systems: { name: string; share: number }[];
      channels: { name: string; share: number }[];
      olderChecks: number | null;
    }>;
    trend: { start: number; counts: number[] };
    downloads: {
      total: number;
      packages: { format: string; count: number }[];
      daily: { start: number; totals: (number | null)[] };
      releases: { version: string; published: number; packages: { format: string; count: number }[] }[];
    };
    checks: {
      start: number;
      versions: string[];
      counts: number[][];
      earlier: number[];
      countries: { code: string; count: number; firstDay: number }[];
      withoutCountry: number;
      systems: { name: string; count: number }[];
      placesStart: number | null;
      places: { lat: number; lon: number; name: string | null; country: string; count: number; firstDay: number }[];
    };
  };
}

/** The first of `items`, which the sample always has. */
function first<T>(items: readonly T[]): T {
  const [item] = items;
  if (item === undefined) throw new Error('the sample has none');
  return item;
}

/** The sample with `change` made to it. */
function changed(change: (sample: Sample) => void): Sample {
  const sample = sampleObject();
  change(sample);
  return sample;
}

describe('readUsageSummary', () => {
  it("reads the update server's own sample, every period of it", () => {
    const summary = readUsageSummary(usageSample());

    expect(summary.madeAt).toBe(USAGE_SAMPLE_MADE_AT);
    expect(PERIOD_NAMES.map((name) => summary.periods[name].installations)).toEqual([2, 5, 6, 9, 10]);
    expect(summary.periods.all.versions).toBeNull();
    expect(summary.periods.all.olderChecks).toBeNull();
    expect(summary.periods.all.places.every((place) => place.lastSeen === null)).toBe(true);
    expect(summary.periods.month.places.every((place) => place.lastSeen !== null)).toBe(true);
    expect(summary.trend.counts).toHaveLength(summary.day - summary.trend.start + 1);
    expect(summary.checks.places.map((place) => [place.name, place.country, place.count])).toEqual([
      ['Kannur', 'IN', 2], ['Berlin', 'DE', 1], [null, 'IN', 1], ['Bengaluru', 'IN', 1], [null, 'XX', 1],
    ]);
    expect(summary.checks.placesStart).toBe(summary.checks.start);
  });

  it.each([
    ['another form', (s: Sample) => { s.form = 3; }, 'not of form 4'],
    ['a field it does not know', (s: Sample) => { (s as Record<string, unknown>).extra = 1; }, 'exactly the fields'],
    ['a day that is not the day of madeAt', (s: Sample) => { s.day += 1; }, 'day is not the UTC day of madeAt'],
    ['a longer period with fewer installations', (s: Sample) => {
      const week = s.periods.week;
      week.installations = 1; week.countries = []; week.withoutCountry = 1; week.places = [];
      week.versions = [{ name: '2.3.0', share: 1 }]; week.systems = [{ name: 'windows', share: 1 }]; week.channels = [{ name: 'exe', share: 1 }];
    }, 'a longer period has fewer installations than a shorter one'],
    ['countries that do not add up', (s: Sample) => { s.periods.month.withoutCountry += 1; }, 'the countries of month do not add up'],
    ['places that do not add up to their country', (s: Sample) => { first(s.periods.month.places).installations += 1; }, 'do not add up to its installations in month'],
    ['a place of a country not listed', (s: Sample) => {
      s.periods.today.places.push({ lat: 1, lon: 1, name: 'Elsewhere', country: 'FR', installations: 1, lastSeen: s.day });
    }, 'which is not among the countries of today'],
    ["a place's day outside its period", (s: Sample) => { first(s.periods.week.places).lastSeen = s.day - 7; }, "a place's last day is not within week"],
    ['a last day for All time', (s: Sample) => { first(s.periods.all.places).lastSeen = s.day; }, "a place's last day is not within all"],
    ['versions for All time', (s: Sample) => { s.periods.all.versions = [{ name: '2.3.0', share: 1 }]; }, 'periods.all.versions is not null'],
    ['older checks for All time', (s: Sample) => { s.periods.all.olderChecks = 0; }, 'periods.all.olderChecks is not null'],
    ['shares that do not add up', (s: Sample) => { s.periods.month.systems = [{ name: 'windows', share: 0.5 }]; }, 'do not add up to the whole'],
    ['a trend that starts on another day', (s: Sample) => { s.trend.start += 1; s.trend.counts.shift(); }, 'the trend does not run'],
    ["a trend whose last day is under today's installations", (s: Sample) => {
      s.trend.counts[s.trend.counts.length - 1] = 0;
    }, "the trend's last day has fewer installations than today"],
    ['downloads that do not add up', (s: Sample) => { s.downloads.total += 1; }, 'do not add up to downloads.total'],
    ['releases that do not add up', (s: Sample) => { first(first(s.downloads.releases).packages).count += 1; }, "the releases' downloads do not add up"],
    ['a release given twice', (s: Sample) => { s.downloads.releases.push(structuredClone(first(s.downloads.releases))); }, 'a release is given twice'],
    ['daily downloads that do not end at the total', (s: Sample) => {
      s.downloads.daily.totals[s.downloads.daily.totals.length - 1] = 0;
    }, 'the daily downloads do not run'],
    ['daily downloads that stop before the day', (s: Sample) => { s.downloads.daily.totals.pop(); }, 'the daily downloads do not run'],
    ['daily checks that stop before the day', (s: Sample) => { s.checks.counts.pop(); s.checks.earlier.pop(); }, 'the daily checks do not run'],
    ['more versions than are named', (s: Sample) => { s.checks.versions.push('9.9.9'); }, 'is not a list of at most 4'],
    ['a version that is not one', (s: Sample) => { s.checks.versions[0] = 'other'; }, 'is not a version'],
    ['check countries that do not add up', (s: Sample) => { s.checks.withoutCountry += 1; }, 'do not add up to the daily checks'],
    ['check systems that do not add up', (s: Sample) => { first(s.checks.systems).count += 1; }, 'do not add up to the daily checks'],
    ['a country first seen before the daily checks', (s: Sample) => { first(s.checks.countries).firstDay = s.checks.start - 1; }, "a country's first day is not within"],
    ["daily checks that disagree with a period's older checks", (s: Sample) => {
      s.checks.earlier.push((s.checks.earlier.pop() ?? 0) + 1); s.checks.withoutCountry += 1; first(s.checks.systems).count += 1;
    }, 'the daily checks of today do not add up to its older checks'],
    ['cities with no first day of their own', (s: Sample) => { s.checks.placesStart = null; }, "a city's first day is not within"],
    ['cities that start before the daily checks', (s: Sample) => {
      s.checks.placesStart = s.checks.start - 1;
    }, 'do not start within the daily checks'],
    ['a city with no checks', (s: Sample) => { first(s.checks.places).count = 0; }, 'has no checks'],
    ['a city first seen before the cities', (s: Sample) => {
      s.checks.placesStart = s.checks.start + 1;
    }, "a city's first day is not within"],
    ['a city off the globe', (s: Sample) => { first(s.checks.places).lat = 91; }, 'checks.places[0].lat is not a number'],
    ['cities that hold more checks than their country', (s: Sample) => {
      first(s.checks.places).count += 100;
    }, 'the cities of IN hold more checks than the country'],
    ['a city of a country with no checks', (s: Sample) => {
      s.checks.places.push({ lat: 1, lon: 1, name: null, country: 'FR', count: 1, firstDay: s.day });
    }, 'the cities of FR hold more checks than the country'],
    ['a name with a control character', (s: Sample) => {
      const named = s.periods.month.places.find((place) => place.name !== null);
      if (named) named.name = 'Kan\u0007nur';
    }, 'is not the name of a place'],
  ])('refuses a summary with %s', (_what, change, message) => {
    expect(() => readUsageSummary(changed(change))).toThrow(UsageSummaryError);
    expect(() => readUsageSummary(changed(change))).toThrow(message);
  });

  it('refuses anything that is not an object', () => {
    expect(() => readUsageSummary([])).toThrow(UsageSummaryError);
    expect(() => readUsageSummary(null)).toThrow(UsageSummaryError);
  });

  it('holds limits no real summary comes near', () => {
    expect(LIMITS.places).toBeGreaterThan(10_000);
  });
});

describe('countryCodes', () => {
  it('names every country of every period and of the checks, once, without the unknown one', () => {
    expect(countryCodes(readUsageSummary(usageSample()))).toEqual(['DE', 'IN', 'UA', 'US']);
  });
});

describe('dayDate', () => {
  it('writes a day number as a date', () => {
    expect(dayDate(0)).toBe('1970-01-01');
    expect(dayDate(20_740)).toBe('2026-10-14');
  });
});
