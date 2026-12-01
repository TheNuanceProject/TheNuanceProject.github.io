// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';

import { usageSample } from '~/lib/build-data/fixtures/usage-summary-sample';
import { type UsageSummary, readUsageSummary } from '~/lib/build-data/usage-summary';
import { allChecks, reachedCountries, usageStory } from './story';

type Mutable<T> = { -readonly [K in keyof T]: T[K] extends object ? Mutable<T[K]> : T[K] };

function summary(change: (s: Mutable<UsageSummary>) => void = () => undefined): UsageSummary {
  const s = structuredClone(readUsageSummary(usageSample())) as Mutable<UsageSummary>;
  change(s);
  return s as UsageSummary;
}

/** Daily downloads of `totals`, the last being today's. */
function downloads(totals: (number | null)[]) {
  return (s: Mutable<UsageSummary>) => {
    s.downloads.daily = { start: s.day - totals.length + 1, totals };
    s.downloads.total = totals[totals.length - 1] ?? 0;
  };
}

describe('the usage story', () => {
  it('states the sample in words', () => {
    const story = usageStory(summary());

    expect(story.lead).toBe('Downloaded 53 times, released 7 times and used in 4 countries.');
    expect(story.growthTitle).toBe('Downloads grew from 45 to 53 since March 7, 2027');
    expect(story.downloadsNote).toBe('+8 since March 7, 2027');
    expect(story.countriesNote).toBe('1 first seen in the last 30 days');
    expect(story.releasesTitle).toBe('7 releases since January 14, 2026');
    expect(story.releasesNote).toBe('1 of them in the last 90 days');
    expect(story.reachTitle).toBe('Used in 4 countries');
    expect(story.reachNote).toBe('Each had at least one update check, from any version, since August 22, 2026, or an installation of 2.3 or later.');
    expect(story.checksNote).toBe('Since August 22, 2026');
  });

  it.each([
    [[10, 19], 'Downloads grew from 10 to 19 since'],
    [[10, 20], 'Downloads have doubled since'],
    [[10, 21], 'Downloads have more than doubled since'],
    [[10, 30], 'Downloads have tripled since'],
    [[10, 31], 'Downloads have more than tripled since'],
    [[0, 31], '31 downloads so far'],
    [[12, 12], '12 downloads so far'],
    [[1], '1 download so far'],
  ])('titles growth from %j as "%s"', (totals, title) => {
    expect(usageStory(summary(downloads(totals))).growthTitle.startsWith(title)).toBe(true);
  });

  it('counts the last 30 days only when that day was read, else since the first day read', () => {
    const month = Array.from({ length: 31 }, (_, i) => 100 + i);
    expect(usageStory(summary(downloads(month))).downloadsNote).toBe('+30 in the last 30 days');
    // That day was not read: the growth since the first day read.
    expect(usageStory(summary(downloads([null, ...month.slice(1)]))).downloadsNote).toBe('+29 since February 9, 2027');
    expect(usageStory(summary(downloads([5, 5]))).downloadsNote).toBe('As GitHub counts them');
  });

  it('writes once and twice, and leaves out what is none', () => {
    const story = usageStory(summary((s) => {
      downloads([1])(s);
      s.downloads.releases = s.downloads.releases.slice(0, 2);
      s.downloads.releases[0]!.packages = [{ format: 'exe', count: 1 }];
      s.downloads.releases[1]!.packages = [];
    }));
    expect(story.lead).toBe('Downloaded once, released twice and used in 4 countries.');
    expect(usageStory(summary((s) => { downloads([0])(s); s.downloads.releases = []; })).lead).toBe('Used in 4 countries.');
  });

  it('names no new country when none was first seen in the last 30 days', () => {
    const story = usageStory(summary((s) => { for (const c of s.checks.countries) c.firstDay = s.checks.start; }));
    expect(story.countriesNote).toBe('Since August 22, 2026');
  });
});

describe('reachedCountries', () => {
  it('joins the countries of the checks and of the installations, the new marked', () => {
    expect(reachedCountries(summary()).map((c) => [c.code, c.checks, c.firstDay !== null, c.isNew])).toEqual([
      ['IN', 9, true, false], ['DE', 1, true, true], ['UA', 1, true, false], ['US', 0, false, false],
    ]);
  });

  it('adds up every daily check', () => {
    const s = summary();
    expect(allChecks(s)).toBe(s.checks.countries.reduce((t, c) => t + c.count, 0) + s.checks.withoutCountry);
  });
});
