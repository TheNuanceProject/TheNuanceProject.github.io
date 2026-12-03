// SPDX-License-Identifier: MIT
/**
 * The public summary of WireTrace's update server, as the usage page
 * reads it.
 *
 * The summary is made by the update server (`wiretrace-updates`, its
 * `src/summary.ts`). The site reads it when it is built, and the usage
 * page reads it again when it opens in a browser. Nothing in it is
 * trusted: `readUsageSummary` accepts only a summary of the form it
 * knows, with exactly the fields and values that server writes, that adds
 * up by every rule the server checks it against (`checkSummary`), and
 * refuses the whole summary otherwise: the build stops instead of
 * publishing anything unexpected, and the page keeps the figures it was
 * built with.
 *
 * Installations of WireTrace 2.3.0 and later are counted one by one, each
 * once in a period, where and in the version it last checked. Every
 * period but All time ends with the summary's `day`, the UTC day of
 * `madeAt`, and includes it; All time counts each installation where and
 * on what it was first counted. Update checks from earlier versions,
 * which carry no number, are given on their own for each period.
 *
 * Beside the periods, the history: the package downloads of each day since
 * daily counts began, and of each release; and the update checks with no
 * number of each day since they were first kept, by version, with their
 * countries and systems.
 */

/** The form of summary this reader knows. */
export const SUMMARY_FORM = 4;

/** The periods of the summary, shortest first. */
export const PERIOD_NAMES = ['today', 'week', 'month', 'halfYear', 'all'] as const;
export type PeriodName = (typeof PERIOD_NAMES)[number];
/** The days of each period but All time, ending with the summary's day. */
export const PERIOD_DAYS: Readonly<Record<Exclude<PeriodName, 'all'>, number>> = {
  today: 1,
  week: 7,
  month: 30,
  halfYear: 180,
};
/** The most days the trend covers, ending with the summary's day. */
export const TREND_DAYS = PERIOD_DAYS.halfYear;

/** A city installations checked from, at Cloudflare's position for it,
 *  rounded to a tenth of a degree. */
export interface UsagePlace {
  readonly lat: number;
  readonly lon: number;
  /** Null when Cloudflare names no city. */
  readonly name: string | null;
  /** ISO 3166-1 alpha-2; `XX` when Cloudflare gave none. */
  readonly country: string;
  /** A whole number from 1. */
  readonly installations: number;
  /** The latest day any of them checked, within the period; null for
   *  All time. */
  readonly lastSeen: number | null;
}

/** A country installations were in. */
export interface UsageCountry {
  /** ISO 3166-1 alpha-2. */
  readonly code: string;
  readonly installations: number;
  /** Of those, the installations Cloudflare gave no position for. */
  readonly withoutPlace: number;
}

export interface UsageShare {
  readonly name: string;
  /** Between 0 and 1. */
  readonly share: number;
}

export interface UsagePeriod {
  /** How many days it covers; null for All time. */
  readonly days: number | null;
  readonly installations: number;
  /** Most installations first; countries with as many by code. */
  readonly countries: readonly UsageCountry[];
  /** Installations whose country Cloudflare did not give. */
  readonly withoutCountry: number;
  /** Latest first, then most installations. */
  readonly places: readonly UsagePlace[];
  /** Null for All time. */
  readonly versions: readonly UsageShare[] | null;
  readonly systems: readonly UsageShare[];
  readonly channels: readonly UsageShare[];
  /** Update checks from versions before 2.3 in the period; null for All time. */
  readonly olderChecks: number | null;
}

/** The packages WireTrace is distributed in, as the update server names
 *  them, in the order it gives them. */
export const PACKAGE_FORMATS = ['exe', 'appimage', 'deb'] as const;
export type PackageFormat = (typeof PACKAGE_FORMATS)[number];

/** A count of downloads of one package. */
export interface PackageCount {
  readonly format: PackageFormat;
  readonly count: number;
}

/** A published release and its downloads. */
export interface UsageRelease {
  /** `MAJOR.MINOR.PATCH`. */
  readonly version: string;
  /** The day GitHub published it. */
  readonly published: number;
  readonly packages: readonly PackageCount[];
}

/** A country update checks with no number came from. */
export interface CheckCountry {
  readonly code: string;
  readonly count: number;
  /** The first day a check came from it. */
  readonly firstDay: number;
}

/** The update checks with no number, day by day. */
export interface UsageChecks {
  /** The first day of `counts` and `earlier`. */
  readonly start: number;
  /** The versions named, oldest first: at most `VERSIONS_NAMED`. */
  readonly versions: readonly string[];
  /** For each day from `start` to the summary's day, the checks of each
   *  version named, in the order of `versions`. */
  readonly counts: readonly (readonly number[])[];
  /** For each day, the checks of every other version. */
  readonly earlier: readonly number[];
  /** Most checks first; countries with as many by code. */
  readonly countries: readonly CheckCountry[];
  readonly withoutCountry: number;
  /** Most checks first. */
  readonly systems: readonly { readonly name: string; readonly count: number }[];
  /** The first day a check was placed in a city; null before any. */
  readonly placesStart: number | null;
  /** The cities checks came from, from `placesStart`, most checks first.
   *  A check with no position is in no city. */
  readonly places: readonly CheckPlace[];
}

/** A city update checks with no number came from. */
export interface CheckPlace {
  readonly lat: number;
  readonly lon: number;
  /** Null when Cloudflare names no city. */
  readonly name: string | null;
  /** ISO 3166-1 alpha-2; `XX` when Cloudflare gave none. */
  readonly country: string;
  /** A whole number from 1. */
  readonly count: number;
  /** The first day a check came from it. */
  readonly firstDay: number;
}

export interface UsageSummary {
  /** When the update server made the summary: milliseconds since 1970. */
  readonly madeAt: number;
  /** The UTC day of `madeAt`, as days since 1 January 1970. */
  readonly day: number;
  /** The day counting by installation began; null before the first. */
  readonly countingSince: number | null;
  readonly periods: Readonly<Record<PeriodName, UsagePeriod>>;
  /** Installations that checked on each day from `start` to `day`. */
  readonly trend: { readonly start: number; readonly counts: readonly number[] };
  /** Downloads of WireTrace's packages, as GitHub counts them. */
  readonly downloads: {
    readonly total: number;
    readonly packages: readonly PackageCount[];
    /** The total of each day from `start` to the summary's day, the last
     *  being `total`; null for a day GitHub's counts were not read. */
    readonly daily: { readonly start: number; readonly totals: readonly (number | null)[] };
    /** Latest first. */
    readonly releases: readonly UsageRelease[];
  };
  readonly checks: UsageChecks;
}

export class UsageSummaryError extends Error {
  override readonly name = 'UsageSummaryError';
}

const SUMMARY_FIELDS = ['form', 'madeAt', 'day', 'countingSince', 'periods', 'trend', 'downloads', 'checks'];
const PERIOD_FIELDS = [
  'days', 'installations', 'countries', 'withoutCountry', 'places', 'versions', 'systems', 'channels', 'olderChecks',
];
const DOWNLOADS_FIELDS = ['total', 'packages', 'daily', 'releases'];
const DAILY_FIELDS = ['start', 'totals'];
const RELEASE_FIELDS = ['version', 'published', 'packages'];
const CHECKS_FIELDS = ['start', 'versions', 'counts', 'earlier', 'countries', 'withoutCountry', 'systems', 'placesStart', 'places'];
const CHECK_PLACE_FIELDS = ['lat', 'lon', 'name', 'country', 'count', 'firstDay'];
const CHECK_COUNTRY_FIELDS = ['code', 'count', 'firstDay'];
const TALLY_FIELDS = ['name', 'count'];
/** The versions the daily checks name at most, as the update server
 *  names them (`VERSIONS_NAMED`). */
export const VERSIONS_NAMED = 4;
const VERSION = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/;
const PACKAGE_FIELDS = ['format', 'count'];
const SHARE_FIELDS = ['name', 'share'];
const COUNTRY_FIELDS = ['code', 'installations', 'withoutPlace'];
const PLACE_FIELDS = ['lat', 'lon', 'name', 'country', 'installations', 'lastSeen'];
const TREND_FIELDS = ['start', 'counts'];
/** How far apart rounded shares may add up from 1. */
const SHARE_TOLERANCE = 0.01;

/** The country Cloudflare gives no code for. */
export const UNKNOWN_COUNTRY = 'XX';

/** The largest summary accepted, in bytes: more than a summary of the
 *  most places accepted, in every period. */
export const SUMMARY_MAX_BYTES = 8 * 1024 * 1024;

/** Bounds that no real summary comes near; anything past them is not one. */
export const LIMITS = {
  countries: 250,
  shares: 64,
  /** No real summary's cities come near it. */
  places: 100_000,
  /** Characters in a place's name: the most the update server keeps of
   *  a city's name. */
  placeName: 100,
  count: 1_000_000_000,
  day: 1_000_000,
  /** Days of history: far more than any record will hold. */
  historyDays: 20_000,
  releases: 1_000,
} as const;

const MS_PER_DAY = 86_400_000;
/** An ISO 8601 UTC time as JavaScript writes it. */
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

const COUNTRY = /^[A-Z]{2}$/;
/** The C0 controls end before this code point; the C1 controls are
 *  `DELETE_CHAR` to `C1_LAST`. No place name holds one. */
const C0_END = 0x20;
const DELETE_CHAR = 0x7f;
const C1_LAST = 0x9f;

function hasControl(text: string): boolean {
  for (const char of text) {
    const point = char.codePointAt(0) as number;
    if (point < C0_END || (point >= DELETE_CHAR && point <= C1_LAST)) return true;
  }
  return false;
}
/** A version (`2.0.0`), a system (`windows`), or `other`. */
const SHARE_NAME = /^[a-z0-9][a-z0-9._-]{0,31}$/;

function object(value: unknown, fields: readonly string[], what: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new UsageSummaryError(`${what} is not an object`);
  }
  const keys = Object.keys(value).sort();
  const expected = [...fields].sort();
  if (keys.length !== expected.length || keys.some((key, i) => key !== expected[i])) {
    throw new UsageSummaryError(`${what} does not have exactly the fields ${expected.join(', ')}`);
  }
  return value as Record<string, unknown>;
}

function list(value: unknown, most: number, what: string): readonly unknown[] {
  if (!Array.isArray(value) || value.length > most) {
    throw new UsageSummaryError(`${what} is not a list of at most ${most}`);
  }
  return value;
}

function count(value: unknown, what: string, most: number = LIMITS.count): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > most) {
    throw new UsageSummaryError(`${what} is not a whole number from 0 to ${most}`);
  }
  return value;
}

function code(value: unknown, what: string): string {
  if (typeof value !== 'string' || !COUNTRY.test(value)) {
    throw new UsageSummaryError(`${what} is not a country code`);
  }
  return value;
}

function between(value: unknown, low: number, high: number, what: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < low || value > high) {
    throw new UsageSummaryError(`${what} is not a number from ${low} to ${high}`);
  }
  return value;
}

function shares(value: unknown, what: string): UsageShare[] {
  return list(value, LIMITS.shares, what).map((item, i) => {
    const share = object(item, SHARE_FIELDS, `${what}[${i}]`);
    if (typeof share.name !== 'string' || !SHARE_NAME.test(share.name)) {
      throw new UsageSummaryError(`${what}[${i}].name is not a name the update server gives`);
    }
    return { name: share.name, share: between(share.share, 0, 1, `${what}[${i}].share`) };
  });
}

function placeNameOf(value: unknown, what: string): string | null {
  if (value === null) return null;
  if (
    typeof value !== 'string' ||
    value.trim() !== value ||
    value === '' ||
    [...value].length > LIMITS.placeName ||
    hasControl(value)
  ) {
    throw new UsageSummaryError(`${what} is not the name of a place`);
  }
  return value;
}

function sharesAddUp(rows: readonly UsageShare[], installations: number, what: string): void {
  const total = rows.reduce((sum, row) => sum + row.share, 0);
  if (installations === 0 ? rows.length !== 0 : Math.abs(total - 1) > SHARE_TOLERANCE) {
    throw new UsageSummaryError(`the shares of ${what} do not add up to the whole`);
  }
}

function madeAtOf(value: unknown): number {
  if (typeof value !== 'string' || !ISO_TIME.test(value)) {
    throw new UsageSummaryError('madeAt is not an ISO 8601 UTC time');
  }
  const time = Date.parse(value);
  if (!Number.isFinite(time) || new Date(time).toISOString() !== value) {
    throw new UsageSummaryError('madeAt is not a real time');
  }
  return time;
}

function packageFormat(value: unknown, what: string): PackageFormat {
  const format = PACKAGE_FORMATS.find((known) => known === value);
  if (format === undefined) {
    throw new UsageSummaryError(`${what} is not a package of WireTrace`);
  }
  return format;
}

function period(value: unknown, name: PeriodName, day: number): UsagePeriod {
  const what = `periods.${name}`;
  const part = object(value, PERIOD_FIELDS, what);
  const days = name === 'all' ? null : PERIOD_DAYS[name];
  if (part.days !== days) {
    throw new UsageSummaryError(`${what}.days is not ${String(days)}`);
  }
  const installations = count(part.installations, `${what}.installations`);
  const countries = list(part.countries, LIMITS.countries, `${what}.countries`).map((item, i): UsageCountry => {
    const country = object(item, COUNTRY_FIELDS, `${what}.countries[${i}]`);
    const total = count(country.installations, `${what}.countries[${i}].installations`);
    if (total === 0) {
      throw new UsageSummaryError(`${what}.countries[${i}] has no installations`);
    }
    const countryCode = code(country.code, `${what}.countries[${i}].code`);
    if (countryCode === UNKNOWN_COUNTRY) {
      throw new UsageSummaryError(`${what}.countries[${i}] is the country Cloudflare gives no code for`);
    }
    return { code: countryCode, installations: total, withoutPlace: count(country.withoutPlace, `${what}.countries[${i}].withoutPlace`, total) };
  });
  if (new Set(countries.map((country) => country.code)).size !== countries.length) {
    throw new UsageSummaryError(`a country is given twice in ${what}`);
  }
  const withoutCountry = count(part.withoutCountry, `${what}.withoutCountry`);
  if (countries.reduce((sum, country) => sum + country.installations, 0) + withoutCountry !== installations) {
    throw new UsageSummaryError(`the countries of ${name} do not add up to its installations`);
  }
  const firstDay = days === null ? null : day - days + 1;
  const places = list(part.places, LIMITS.places, `${what}.places`).map((item, i): UsagePlace => {
    const place = object(item, PLACE_FIELDS, `${what}.places[${i}]`);
    const lastSeen = place.lastSeen === null ? null : count(place.lastSeen, `${what}.places[${i}].lastSeen`, LIMITS.day);
    if (firstDay === null ? lastSeen !== null : lastSeen === null || lastSeen < firstDay || lastSeen > day) {
      throw new UsageSummaryError(`a place's last day is not within ${name}`);
    }
    const placeInstallations = count(place.installations, `${what}.places[${i}].installations`);
    if (placeInstallations === 0) {
      throw new UsageSummaryError(`${what}.places[${i}] has no installations`);
    }
    return {
      lat: between(place.lat, -90, 90, `${what}.places[${i}].lat`),
      lon: between(place.lon, -180, 180, `${what}.places[${i}].lon`),
      name: placeNameOf(place.name, `${what}.places[${i}].name`),
      country: code(place.country, `${what}.places[${i}].country`),
      installations: placeInstallations,
      lastSeen,
    };
  });
  const placed = new Map<string, number>();
  for (const place of places) {
    placed.set(place.country, (placed.get(place.country) ?? 0) + place.installations);
  }
  for (const country of countries) {
    if ((placed.get(country.code) ?? 0) + country.withoutPlace !== country.installations) {
      throw new UsageSummaryError(`the places of ${country.code} do not add up to its installations in ${name}`);
    }
  }
  const listed = new Set(countries.map((country) => country.code));
  for (const [placeCountry, placeInstallations] of placed) {
    if (placeCountry === UNKNOWN_COUNTRY ? placeInstallations > withoutCountry : !listed.has(placeCountry)) {
      throw new UsageSummaryError(`a place holds installations of ${placeCountry}, which is not among the countries of ${name}`);
    }
  }
  if (name === 'all' && part.versions !== null) {
    throw new UsageSummaryError(`${what}.versions is not null`);
  }
  const versions = name === 'all' ? null : shares(part.versions, `${what}.versions`);
  const systems = shares(part.systems, `${what}.systems`);
  const channels = shares(part.channels, `${what}.channels`);
  if (versions !== null) sharesAddUp(versions, installations, `${what}.versions`);
  sharesAddUp(systems, installations, `${what}.systems`);
  sharesAddUp(channels, installations, `${what}.channels`);
  const olderChecks = name === 'all' ? null : count(part.olderChecks, `${what}.olderChecks`);
  if (name === 'all' && part.olderChecks !== null) {
    throw new UsageSummaryError(`${what}.olderChecks is not null`);
  }
  return { days, installations, countries, withoutCountry, places, versions, systems, channels, olderChecks };
}

/**
 * The summary in `value`, checked field by field and against itself.
 *
 * @throws UsageSummaryError when it is not exactly a summary of this form.
 */
export function readUsageSummary(value: unknown): UsageSummary {
  const summary = object(value, SUMMARY_FIELDS, 'the summary');
  if (summary.form !== SUMMARY_FORM) {
    throw new UsageSummaryError(`the summary is not of form ${SUMMARY_FORM}`);
  }
  const madeAt = madeAtOf(summary.madeAt);
  const day = count(summary.day, 'day', LIMITS.day);
  if (day !== Math.floor(madeAt / MS_PER_DAY)) {
    throw new UsageSummaryError('day is not the UTC day of madeAt');
  }
  const countingSince = summary.countingSince === null ? null : count(summary.countingSince, 'countingSince', day);

  const periodsPart = object(summary.periods, PERIOD_NAMES, 'periods');
  const periods = Object.fromEntries(
    PERIOD_NAMES.map((name) => [name, period(periodsPart[name], name, day)])
  ) as Record<PeriodName, UsagePeriod>;
  const totals = PERIOD_NAMES.map((name) => periods[name].installations);
  if (totals.some((total, i) => i > 0 && total < (totals[i - 1] ?? 0))) {
    throw new UsageSummaryError('a longer period has fewer installations than a shorter one');
  }

  const trendPart = object(summary.trend, TREND_FIELDS, 'trend');
  const counts = list(trendPart.counts, TREND_DAYS, 'trend.counts').map((n, i) => count(n, `trend.counts[${i}]`));
  const start = count(trendPart.start, 'trend.start', LIMITS.day);
  const earliest = countingSince === null ? day : Math.min(day, Math.max(day - TREND_DAYS + 1, countingSince));
  if (start !== earliest || counts.length !== day - start + 1) {
    throw new UsageSummaryError("the trend does not run from its first day to the summary's day");
  }
  if ((counts[counts.length - 1] ?? 0) < periods.today.installations) {
    throw new UsageSummaryError("the trend's last day has fewer installations than today");
  }

  const downloadsPart = object(summary.downloads, DOWNLOADS_FIELDS, 'downloads');
  const packages = list(downloadsPart.packages, PACKAGE_FORMATS.length, 'downloads.packages').map((item, i) => {
    const part = object(item, PACKAGE_FIELDS, `downloads.packages[${i}]`);
    return {
      format: packageFormat(part.format, `downloads.packages[${i}].format`),
      count: count(part.count, `downloads.packages[${i}].count`),
    };
  });
  if (new Set(packages.map((item) => item.format)).size !== packages.length) {
    throw new UsageSummaryError('a package is given twice');
  }
  const downloadsTotal = count(downloadsPart.total, 'downloads.total');
  if (packages.reduce((total, item) => total + item.count, 0) !== downloadsTotal) {
    throw new UsageSummaryError("the packages' downloads do not add up to downloads.total");
  }
  const releases = list(downloadsPart.releases, LIMITS.releases, 'downloads.releases').map((item, i): UsageRelease => {
    const release = object(item, RELEASE_FIELDS, `downloads.releases[${i}]`);
    return {
      version: versionOf(release.version, `downloads.releases[${i}].version`),
      published: count(release.published, `downloads.releases[${i}].published`, day),
      packages: packageCounts(release.packages, `downloads.releases[${i}].packages`),
    };
  });
  if (new Set(releases.map((release) => release.version)).size !== releases.length) {
    throw new UsageSummaryError('a release is given twice');
  }
  if (releases.reduce((total, release) => total + release.packages.reduce((sum, item) => sum + item.count, 0), 0) !== downloadsTotal) {
    throw new UsageSummaryError("the releases' downloads do not add up to downloads.total");
  }
  const dailyPart = object(downloadsPart.daily, DAILY_FIELDS, 'downloads.daily');
  const dailyStart = count(dailyPart.start, 'downloads.daily.start', day);
  const dailyTotals = list(dailyPart.totals, LIMITS.historyDays, 'downloads.daily.totals').map((n, i) =>
    n === null ? null : count(n, `downloads.daily.totals[${i}]`));
  if (dailyTotals.length !== day - dailyStart + 1 || dailyTotals[dailyTotals.length - 1] !== downloadsTotal) {
    throw new UsageSummaryError("the daily downloads do not run to the summary's day and its total");
  }

  const checks = checksOf(summary.checks, day, periods);

  return {
    madeAt, day, countingSince, periods, trend: { start, counts },
    downloads: { total: downloadsTotal, packages, daily: { start: dailyStart, totals: dailyTotals }, releases },
    checks,
  };
}

function versionOf(value: unknown, what: string): string {
  if (typeof value !== 'string' || !VERSION.test(value)) {
    throw new UsageSummaryError(`${what} is not a version`);
  }
  return value;
}

function packageCounts(value: unknown, what: string): PackageCount[] {
  const counted = list(value, PACKAGE_FORMATS.length, what).map((item, i) => {
    const part = object(item, PACKAGE_FIELDS, `${what}[${i}]`);
    return { format: packageFormat(part.format, `${what}[${i}].format`), count: count(part.count, `${what}[${i}].count`) };
  });
  if (new Set(counted.map((item) => item.format)).size !== counted.length) {
    throw new UsageSummaryError(`a package is given twice in ${what}`);
  }
  return counted;
}

/** The daily checks, checked against themselves and against each
 *  period's older checks. */
function checksOf(value: unknown, day: number, periods: Readonly<Record<PeriodName, UsagePeriod>>): UsageChecks {
  const part = object(value, CHECKS_FIELDS, 'checks');
  const start = count(part.start, 'checks.start', day);
  const days = day - start + 1;
  const versions = list(part.versions, VERSIONS_NAMED, 'checks.versions').map((v, i) => versionOf(v, `checks.versions[${i}]`));
  if (new Set(versions).size !== versions.length) {
    throw new UsageSummaryError('a version is named twice in checks.versions');
  }
  const counts = list(part.counts, LIMITS.historyDays, 'checks.counts').map((row, i) =>
    list(row, versions.length, `checks.counts[${i}]`).map((n, v) => count(n, `checks.counts[${i}][${v}]`)));
  const earlier = list(part.earlier, LIMITS.historyDays, 'checks.earlier').map((n, i) => count(n, `checks.earlier[${i}]`));
  if (counts.length !== days || earlier.length !== days || counts.some((row) => row.length !== versions.length)) {
    throw new UsageSummaryError("the daily checks do not run from their first day to the summary's day");
  }
  const countries = list(part.countries, LIMITS.countries, 'checks.countries').map((item, i): CheckCountry => {
    const country = object(item, CHECK_COUNTRY_FIELDS, `checks.countries[${i}]`);
    const countryCode = code(country.code, `checks.countries[${i}].code`);
    if (countryCode === UNKNOWN_COUNTRY) {
      throw new UsageSummaryError(`checks.countries[${i}] is the country Cloudflare gives no code for`);
    }
    const checksOfCountry = count(country.count, `checks.countries[${i}].count`);
    if (checksOfCountry === 0) {
      throw new UsageSummaryError(`checks.countries[${i}] has no checks`);
    }
    const firstDay = count(country.firstDay, `checks.countries[${i}].firstDay`, day);
    if (firstDay < start) {
      throw new UsageSummaryError("a country's first day is not within the daily checks");
    }
    return { code: countryCode, count: checksOfCountry, firstDay };
  });
  if (new Set(countries.map((country) => country.code)).size !== countries.length) {
    throw new UsageSummaryError('a country is given twice in checks.countries');
  }
  const withoutCountry = count(part.withoutCountry, 'checks.withoutCountry');
  const systems = list(part.systems, LIMITS.shares, 'checks.systems').map((item, i) => {
    const tally = object(item, TALLY_FIELDS, `checks.systems[${i}]`);
    if (typeof tally.name !== 'string' || !SHARE_NAME.test(tally.name)) {
      throw new UsageSummaryError(`checks.systems[${i}].name is not a name the update server gives`);
    }
    return { name: tally.name, count: count(tally.count, `checks.systems[${i}].count`) };
  });
  const onDay = (i: number): number => (earlier[i] ?? 0) + (counts[i] ?? []).reduce((total, n) => total + n, 0);
  let all = 0;
  for (let i = 0; i < days; i += 1) all += onDay(i);
  if (countries.reduce((total, country) => total + country.count, 0) + withoutCountry !== all
    || systems.reduce((total, system) => total + system.count, 0) !== all) {
    throw new UsageSummaryError('the countries or systems of the checks do not add up to the daily checks');
  }
  for (const name of PERIOD_NAMES) {
    const days = periods[name].days;
    if (days === null) continue;
    let inPeriod = 0;
    for (let d = Math.max(day - days + 1, start); d <= day; d += 1) inPeriod += onDay(d - start);
    if (inPeriod !== periods[name].olderChecks) {
      throw new UsageSummaryError(`the daily checks of ${name} do not add up to its older checks`);
    }
  }
  const placesStart = part.placesStart === null ? null : count(part.placesStart, 'checks.placesStart', day);
  const places = list(part.places, LIMITS.places, 'checks.places').map((item, i): CheckPlace => {
    const place = object(item, CHECK_PLACE_FIELDS, `checks.places[${i}]`);
    const placeChecks = count(place.count, `checks.places[${i}].count`);
    if (placeChecks === 0) {
      throw new UsageSummaryError(`checks.places[${i}] has no checks`);
    }
    const firstDay = count(place.firstDay, `checks.places[${i}].firstDay`, day);
    if (placesStart === null || firstDay < placesStart) {
      throw new UsageSummaryError("a city's first day is not within the cities of the checks");
    }
    return {
      lat: between(place.lat, -90, 90, `checks.places[${i}].lat`),
      lon: between(place.lon, -180, 180, `checks.places[${i}].lon`),
      name: placeNameOf(place.name, `checks.places[${i}].name`),
      country: code(place.country, `checks.places[${i}].country`),
      count: placeChecks,
      firstDay,
    };
  });
  if ((placesStart === null) !== (places.length === 0) || (placesStart !== null && placesStart < start)) {
    throw new UsageSummaryError('the cities of the checks do not start within the daily checks');
  }
  const byCountry = new Map<string, number>();
  for (const place of places) byCountry.set(place.country, (byCountry.get(place.country) ?? 0) + place.count);
  const countryChecks = new Map(countries.map((country) => [country.code, country.count]));
  for (const [placeCountry, placeChecks] of byCountry) {
    if (placeChecks > (placeCountry === UNKNOWN_COUNTRY ? withoutCountry : countryChecks.get(placeCountry) ?? 0)) {
      throw new UsageSummaryError(`the cities of ${placeCountry} hold more checks than the country`);
    }
  }
  if (placesStart !== null) {
    let sincePlaces = 0;
    for (let d = placesStart; d <= day; d += 1) sincePlaces += onDay(d - start);
    if (places.reduce((total, place) => total + place.count, 0) > sincePlaces) {
      throw new UsageSummaryError('the cities hold more checks than were made since the first was placed');
    }
  }
  return { start, versions, counts, earlier, countries, withoutCountry, systems, placesStart, places };
}

/** Every country code `summary` names, sorted, without the one
 *  Cloudflare gives no code for. */
export function countryCodes(summary: UsageSummary): string[] {
  const codes = new Set<string>();
  for (const name of PERIOD_NAMES) {
    for (const country of summary.periods[name].countries) codes.add(country.code);
    for (const place of summary.periods[name].places) {
      if (place.country !== UNKNOWN_COUNTRY) codes.add(place.country);
    }
  }
  for (const country of summary.checks.countries) codes.add(country.code);
  return [...codes].sort();
}

/** The date of a day number, as `YYYY-MM-DD`. */
export function dayDate(day: number): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}
