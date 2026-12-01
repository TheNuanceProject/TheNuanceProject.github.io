// SPDX-License-Identifier: MIT
/**
 * The words of the usage page that state its figures, made from the
 * summary each time it is read. No sentence is stored: each is chosen by
 * a rule from the figures of that summary, so the page never says what
 * its figures do not show, however they change.
 */
import { type UsageSummary, UNKNOWN_COUNTRY, dayDate } from '~/lib/build-data/usage-summary';

/** A country counts as new for this many days after its first check. */
export const NEW_DAYS = 30;
/** The days the downloads figure compares with. */
export const RECENT_DOWNLOAD_DAYS = 30;
/** The days the releases figure counts recent releases over. */
export const RECENT_RELEASE_DAYS = 90;
const TRIPLE = 3;

const number = new Intl.NumberFormat('en-US');
const longDay = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** A day as the site writes dates: "October 18, 2026". */
export function dayWords(day: number): string {
  return longDay.format(new Date(`${dayDate(day)}T12:00:00Z`));
}

/** "1 country", "11 countries". */
export function counted(n: number, one: string, many: string): string {
  return `${number.format(n)} ${n === 1 ? one : many}`;
}

/** "once", "twice", "7 times". */
function times(n: number): string {
  return n === 1 ? 'once' : n === 2 ? 'twice' : `${number.format(n)} times`;
}

/** "a", "a and b", "a, b and c". */
function listed(parts: readonly string[]): string {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1] ?? ''}`;
}

/** A country WireTrace was used in: an update check came from it, or an
 *  installation of 2.3 or later was counted in it. */
export interface ReachedCountry {
  readonly code: string;
  /** Update checks without the number since they were first kept. */
  readonly checks: number;
  /** Installations counted in it since counting began. */
  readonly installations: number;
  /** The day of its first update check; null when only an installation
   *  was counted there, which keeps no day. */
  readonly firstDay: number | null;
  /** First checked within the last `NEW_DAYS` days. */
  readonly isNew: boolean;
}

/** Every country WireTrace was used in, most checks and installations
 *  first. */
export function reachedCountries(summary: UsageSummary): ReachedCountry[] {
  const byCode = new Map<string, { checks: number; installations: number; firstDay: number | null }>();
  for (const country of summary.checks.countries) {
    byCode.set(country.code, { checks: country.count, installations: 0, firstDay: country.firstDay });
  }
  for (const country of summary.periods.all.countries) {
    if (country.code === UNKNOWN_COUNTRY) continue;
    const known = byCode.get(country.code);
    byCode.set(country.code, { checks: known?.checks ?? 0, installations: country.installations, firstDay: known?.firstDay ?? null });
  }
  const newFrom = summary.day - NEW_DAYS + 1;
  return [...byCode.entries()]
    .map(([code, figures]) => ({ code, ...figures, isNew: figures.firstDay !== null && figures.firstDay >= newFrom }))
    .sort((a, b) => b.checks + b.installations - (a.checks + a.installations) || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
}

/** All update checks without the number in the daily checks. */
export function allChecks(summary: UsageSummary): number {
  let total = 0;
  summary.checks.counts.forEach((row, i) => {
    total += (summary.checks.earlier[i] ?? 0) + row.reduce((sum, n) => sum + n, 0);
  });
  return total;
}

/** The download total at the end of `day`, when it was read that day. */
function downloadsOn(summary: UsageSummary, day: number): number | null {
  const { start, totals } = summary.downloads.daily;
  return day < start ? null : (totals[day - start] ?? null);
}

/** The first day downloads were read, and the total that day. */
function firstDownloads(summary: UsageSummary): { day: number; total: number } {
  const { start, totals } = summary.downloads.daily;
  const i = totals.findIndex((total) => total !== null);
  return { day: start + Math.max(i, 0), total: totals[Math.max(i, 0)] ?? summary.downloads.total };
}

export interface Story {
  /** One sentence under the page's title; empty before anything is counted. */
  readonly lead: string;
  readonly downloadsNote: string;
  readonly countriesNote: string;
  readonly releasesNote: string;
  readonly checksNote: string;
  readonly growthTitle: string;
  readonly growthNote: string;
  readonly reachTitle: string;
  readonly reachNote: string;
  readonly releasesTitle: string;
  readonly versionsNote: string;
}

/** The words that state the figures of `summary`. */
export function usageStory(summary: UsageSummary): Story {
  const { day } = summary;
  const downloads = summary.downloads.total;
  const releases = summary.downloads.releases;
  const countries = reachedCountries(summary);
  const checks = allChecks(summary);
  const checksSince = dayWords(summary.checks.start);

  const lead = listed([
    ...(downloads > 0 ? [`downloaded ${times(downloads)}`] : []),
    ...(releases.length > 0 ? [`released ${times(releases.length)}`] : []),
    ...(countries.length > 0 ? [`used in ${counted(countries.length, 'country', 'countries')}`] : []),
  ]);

  const first = firstDownloads(summary);
  const before = downloadsOn(summary, day - RECENT_DOWNLOAD_DAYS);
  const recent = before === null ? null : downloads - before;
  const sinceFirst = downloads - first.total;
  const downloadsNote =
    recent !== null && recent > 0
      ? `+${number.format(recent)} in the last ${RECENT_DOWNLOAD_DAYS} days`
      : recent === null && first.day < day && sinceFirst > 0
        ? `+${number.format(sinceFirst)} since ${dayWords(first.day)}`
        : 'As GitHub counts them';

  const growing = first.day < day && first.total > 0 && downloads > first.total;
  const ratio = growing ? downloads / first.total : 0;
  const growthTitle = !growing
    ? `${counted(downloads, 'download', 'downloads')} so far`
    : ratio >= 2
      ? `Downloads have ${ratio > TRIPLE ? 'more than tripled' : ratio === TRIPLE ? 'tripled' : ratio > 2 ? 'more than doubled' : 'doubled'} since ${dayWords(first.day)}`
      : `Downloads grew from ${number.format(first.total)} to ${number.format(downloads)} since ${dayWords(first.day)}`;
  const growthNote = growing
    ? `From ${number.format(first.total)} to ${number.format(downloads)}. Every package of every release, as GitHub counts them, updates included.`
    : 'Every package of every release, as GitHub counts them, updates included.';

  const fresh = countries.filter((country) => country.isNew).length;
  const countriesNote = fresh > 0 ? `${number.format(fresh)} first seen in the last ${NEW_DAYS} days` : `Since ${checksSince}`;
  const onlyInstalled = countries.some((country) => country.firstDay === null);

  const firstRelease = releases.reduce<number | null>((earliest, r) => (earliest === null || r.published < earliest ? r.published : earliest), null);
  const latestRelease = releases.reduce<number | null>((latest, r) => (latest === null || r.published > latest ? r.published : latest), null);
  const lately = releases.filter((release) => release.published >= day - RECENT_RELEASE_DAYS + 1).length;
  const releasesNote =
    releases.length > 1 && lately > 0
      ? `${number.format(lately)} of them in the last ${RECENT_RELEASE_DAYS} days`
      : latestRelease === null ? '' : `The latest on ${dayWords(latestRelease)}`;
  const releasesTitle =
    firstRelease === null
      ? 'No releases yet'
      : releases.length === 1
        ? `The first release, on ${dayWords(firstRelease)}`
        : `${counted(releases.length, 'release', 'releases')} since ${dayWords(firstRelease)}`;

  return {
    lead: lead === '' ? '' : `${lead.charAt(0).toUpperCase()}${lead.slice(1)}.`,
    downloadsNote,
    countriesNote,
    releasesNote,
    checksNote: checks > 0 ? `Since ${checksSince}` : 'None yet',
    growthTitle,
    growthNote,
    reachTitle: `Used in ${counted(countries.length, 'country', 'countries')}`,
    reachNote: `Each had at least one update check, from any version, since ${checksSince}${
      onlyInstalled ? ', or an installation of 2.3 or later' : ''
    }.`,
    releasesTitle,
    versionsNote: `Update checks per day since ${checksSince}, by the version that made them. A check is not a person: one computer can check on many days.`,
  };
}
