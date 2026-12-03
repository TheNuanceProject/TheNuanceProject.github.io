// SPDX-License-Identifier: MIT
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Container } from '~/components/Container';
import { Prose } from '~/components/Prose';
import { Breadcrumbs } from '~/components/Breadcrumbs';
import { DownloadsChart } from '~/components/usage/DownloadsChart';
import { PageStack } from '~/components/usage/PageStack';
import { type GlobeHandle, type GlobeMeasure, type GlobePlace, UsageGlobe } from '~/components/usage/UsageGlobe';
import { UsageTrend } from '~/components/usage/UsageTrend';
import { type VersionSeries, VersionsChart } from '~/components/usage/VersionsChart';
import { countryNames } from '~/lib/build-data/country-names.server';
import { getUsageSummary } from '~/lib/build-data/data.server';
import {
  PERIOD_NAMES,
  type PackageFormat,
  type PeriodName,
  type UsagePeriod,
  type UsageShare,
  type UsageSummary,
  countryCodes,
  dayDate,
} from '~/lib/build-data/usage-summary';
import { useLiveSummary } from '~/lib/usage/live-summary';
import { pageSet } from '~/lib/usage/pages';
import { type Locate, placeTitle } from '~/lib/usage/places';
import { withRegionNames } from '~/lib/usage/region-names';
import { versionSlots } from '~/lib/usage/series';
import { type ReachedCountry, allChecks, dayWords, reachedCountries, usageStory } from '~/lib/usage/story';
import { loadLevel, locator } from '~/lib/usage/world';
import { pageMeta } from '~/lib/page-meta';
import { breadcrumbSchema } from '~/lib/structured-data';
import { PROSE_LINK } from '~/lib/prose-link';
import type { Route } from './+types/projects.wiretrace.usage';

import { meta as wtMeta } from '../../content/projects/wiretrace/meta';
import { releaseSummaries, usage } from '../../content/projects/wiretrace/content';

/**
 * WireTrace in use: the public usage page.
 *
 * Made from the update server's public summary. The page is built with
 * the summary of that moment, and when it opens in a browser it reads the
 * current one, which the server makes every 5 minutes (`useLiveSummary`).
 * It holds totals only, and every sentence that states a figure is made
 * from the summary (`usageStory`), so the words always follow the figures.
 *
 * The history (downloads, releases, update checks by version, the
 * countries WireTrace was used in) states its own period; the choice of
 * period under Installations sets the installations, their places and
 * the globe's markers. Until the server has made its first summary the
 * page says so, and shows no figures.
 */

const TITLE = `${wtMeta.title} in use`;
const DESCRIPTION =
  'WireTrace downloads, releases and the countries it is used in, with its installations and the versions and systems they run, from the update checks.';
const PATH = `${usage.path}/`;
/** Rows on one page of the places and countries tables. */
const ROWS_PER_PAGE = 10;
/** Releases listed in full up to this many; past it, the latest few. */
const RELEASES_IN_FULL = 10;
const RELEASES_FIRST_SHOWN = 5;

/** The periods as the page offers them, and how its texts name them. */
const PERIOD_WORDS: Readonly<Record<PeriodName, { label: string; text: string }>> = {
  today: { label: 'Today', text: 'today' },
  week: { label: '7 days', text: 'the last 7 days' },
  month: { label: '30 days', text: 'the last 30 days' },
  halfYear: { label: '180 days', text: 'the last 180 days' },
  all: { label: 'All time', text: 'all time' },
};
const PERIODS = PERIOD_NAMES.map((name) => ({ name, ...PERIOD_WORDS[name] }));
const DEFAULT_PERIOD: PeriodName = 'all';

/** How the summary names systems, and how the page writes them. */
const SYSTEM_NAMES: Readonly<Record<string, string>> = {
  windows: 'Windows',
  linux: 'Linux',
  macos: 'macOS',
  other: 'Other',
};

/** How the summary names the kinds of installation, and how the page
 *  writes them. */
const CHANNEL_NAMES: Readonly<Record<string, string>> = {
  exe: 'Windows installer',
  appimage: 'AppImage',
  deb: 'Debian package',
  app: 'macOS app',
  source: 'From source',
  packaged: 'Other package',
  other: 'Other',
};

/** How the page names each of WireTrace's packages. */
const PACKAGE_NAMES: Readonly<Record<PackageFormat, string>> = {
  exe: 'Windows installer',
  appimage: 'AppImage',
  deb: 'Debian package',
};

/** The plot traces the versions named are drawn in (`versionSlots`);
 *  earlier versions together are neutral. */
const VERSION_FILLS = ['bg-plot-1', 'bg-plot-2', 'bg-plot-3', 'bg-plot-4'] as const;
const EARLIER_FILL = 'bg-plot-8';

/** When a summary was made, in UTC, as the page writes it: the same in
 *  every time zone, like every date on the site. */
const madeAtFormat = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});
const shortDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const number = new Intl.NumberFormat('en-US');
const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 0 });

function madeAtText(summary: UsageSummary): string {
  return `${madeAtFormat.format(summary.madeAt)} UTC`;
}

function dayText(seen: number, today: number): string {
  return seen === today ? 'Today' : shortDay.format(new Date(`${dayDate(seen)}T12:00:00Z`));
}

/** A share as the page writes it: "under 1%" rather than a 0 that is not. */
function shareText(part: number, whole: number): string {
  if (whole === 0) return percent.format(0);
  const share = part / whole;
  return share > 0 && share < 0.005 ? 'under 1%' : percent.format(share);
}

export async function loader() {
  const summary = await getUsageSummary(usage.summaryUrl);
  return { summary, names: countryNames(summary === null ? [] : countryCodes(summary)) };
}

export const meta = () =>
  pageMeta({
    title: TITLE,
    description: DESCRIPTION,
    path: PATH,
    structuredData: [
      breadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Projects', url: '/projects/' },
        { name: wtMeta.title, url: `/projects/${wtMeta.slug}/` },
        { name: TITLE, url: PATH },
      ]),
    ],
  });

function Card({ children, labelledBy, label, className = '' }: { children: ReactNode; labelledBy?: string; label?: string; className?: string }) {
  return (
    <section
      aria-labelledby={labelledBy}
      aria-label={label}
      className={`flex min-w-0 flex-col gap-6 rounded-lg border border-divider bg-surface p-5 md:p-6 ${className}`}
    >
      {children}
    </section>
  );
}

/** A section of the page: its label, its title and a line on what it shows. */
function Section({ id, label, title, note, children }: { id: string; label: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-6">
      <div className="flex max-w-narrow flex-col gap-3">
        <p className="font-sans text-label uppercase text-accent-strong">{label}</p>
        <h2 id={id} className="font-sans font-regular text-title text-text text-balance">
          {title}
        </h2>
        {note && <p className="font-sans text-ui-lg text-text-secondary">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function Figure({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 py-5">
      <dt className="font-sans text-label uppercase text-text-tertiary">{label}</dt>
      <dd className="m-0 font-sans text-title text-text tabular-nums">{number.format(value)}</dd>
      <dd className="m-0 font-sans text-caption text-text-tertiary">{note}</dd>
    </div>
  );
}

/** One of the figures at the top: its value, a line on it, and a small
 *  drawing of its history, which the line and the sections below state
 *  in words. */
function HeadlineFigure({ label, value, note, children }: { label: string; value: number; note: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-divider bg-surface p-5">
      <dt className="font-sans text-label uppercase text-text-secondary">{label}</dt>
      <dd className="m-0 font-sans text-display-sm text-text tabular-nums">{number.format(value)}</dd>
      <dd className="m-0 font-sans text-caption text-text-secondary">{note}</dd>
      <dd className="m-0 mt-2 h-10" aria-hidden="true">
        {children}
      </dd>
    </div>
  );
}

/** A line through `values` (a gap where one is null), scaled to its box. */
function Sparkline({ values, low = 0 }: { values: readonly (number | null)[]; low?: number }) {
  const high = Math.max(low + 1, ...values.map((v) => v ?? low));
  const last = values.length - 1;
  const x = (i: number) => (last <= 0 ? 50 : (i / last) * 100);
  const y = (v: number) => 100 - ((v - low) / (high - low)) * 100;
  let path = '';
  let drawing = false;
  values.forEach((v, i) => {
    if (v === null) {
      drawing = false;
      return;
    }
    path += `${drawing ? 'L' : 'M'}${x(i)} ${y(v)} `;
    drawing = true;
  });
  if (last <= 0 && values[0] !== null && values[0] !== undefined) path += `L${x(0) + 0.5} ${y(values[0])}`;
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible">
      <path d={path} className="fill-none stroke-accent" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** One bar a day, scaled to the busiest. */
function SparkBars({ values }: { values: readonly number[] }) {
  const most = Math.max(1, ...values);
  return (
    <span className="flex h-full items-end gap-px">
      {values.map((v, i) => (
        <span key={i} className="block min-w-0 flex-1 rounded-t-xs bg-accent" style={{ height: `${(v / most) * 100}%` }} />
      ))}
    </span>
  );
}

/** Dots on a line, one for each day in `days`, from `from` to `to`. */
function SparkDots({ days, from, to }: { days: readonly number[]; from: number; to: number }) {
  const span = Math.max(1, to - from);
  return (
    <span className="relative mx-1 block h-full">
      <span className="absolute inset-x-0 top-1/2 border-t border-edge" />
      {days.map((day) => (
        <span
          key={day}
          className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-surface"
          style={{ left: `${((day - from) / span) * 100}%` }}
        />
      ))}
    </span>
  );
}

/** A bar of a share of something, in the language's progress bar. */
function Bar({ share }: { share: number }) {
  return (
    <span className="block h-(--size-progress) min-w-0 rounded-xs bg-divider" aria-hidden="true">
      <span className="block h-(--size-progress) rounded-xs bg-accent" style={{ width: `${Math.min(1, share) * 100}%` }} />
    </span>
  );
}

function Shares({
  title,
  rows,
  name,
  none,
}: {
  title: string;
  rows: readonly UsageShare[];
  name: (value: string) => string;
  none: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <h3 className="font-sans text-label uppercase text-text-tertiary">{title}</h3>
      {rows.length === 0 ? (
        <p className="font-sans text-ui-lg text-text-secondary">{none}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {rows.map((row) => (
            <li key={row.name} className="grid grid-cols-[minmax(0,18ch)_minmax(0,1fr)_5ch] items-center gap-3 font-sans text-ui-lg">
              <span className="truncate text-text">{name(row.name)}</span>
              <Bar share={row.share} />
              <span className="text-right font-mono text-mono text-text-secondary tabular-nums">{percent.format(row.share)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Counts of named things as bars, largest first, each with its share. */
function Counts({ title, rows, note }: { title: string; rows: readonly { name: string; count: number }[]; note: string }) {
  const whole = rows.reduce((total, row) => total + row.count, 0);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <h3 className="font-sans text-ui-lg font-medium text-text">{title}</h3>
      {rows.length === 0 ? (
        <p className="font-sans text-ui-lg text-text-secondary">None yet.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {rows.map((row) => (
            <li key={row.name} className="flex min-w-0 flex-col gap-2">
              <span className="flex items-baseline justify-between gap-3 font-sans text-ui-lg">
                <span className="truncate text-text">{row.name}</span>
                <span className="whitespace-nowrap font-mono text-mono tabular-nums">
                  {number.format(row.count)}
                  <span className="text-text-tertiary"> · {shareText(row.count, whole)}</span>
                </span>
              </span>
              <Bar share={whole === 0 ? 0 : row.count / whole} />
            </li>
          ))}
        </ul>
      )}
      <p className="font-sans text-caption text-text-tertiary">{note}</p>
    </div>
  );
}

const SEGMENT =
  'min-h-(--size-control-lg) rounded-sm px-(--size-control-padding-md) font-sans text-ui font-medium text-text-secondary transition-colors duration-(--duration-fast) hover:bg-divider aria-pressed:bg-text aria-pressed:text-paper disabled:cursor-default disabled:text-muted disabled:hover:bg-transparent';

/** A choice of one of a few, as a row of buttons, one pressed. */
function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { name: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-md border border-edge p-1">
      {options.map((option) => (
        <button
          key={option.name}
          type="button"
          aria-pressed={value === option.name}
          onClick={() => onChange(option.name)}
          className={SEGMENT}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Previous and next pages of a table, with where it stands. */
function Pages({ label, page, pages, onChange }: { label: string; page: number; pages: number; onChange: (page: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label={label} className="mt-auto flex items-center justify-between gap-3 pt-2 font-sans text-caption text-text-secondary">
      <button type="button" className={SEGMENT} disabled={page === 0} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      <span>
        Page {number.format(page + 1)} of {number.format(pages)}
      </span>
      <button type="button" className={SEGMENT} disabled={page >= pages - 1} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </nav>
  );
}

type PlaceOrder = 'latest' | 'installations';
const PLACE_ORDERS: readonly { name: PlaceOrder; label: string }[] = [
  { name: 'latest', label: 'Latest' },
  { name: 'installations', label: 'Most' },
];

type CountryOrder = 'most' | 'newest';
const COUNTRY_ORDERS: readonly { name: CountryOrder; label: string }[] = [
  { name: 'most', label: 'Most' },
  { name: 'newest', label: 'Newest' },
];

/** What the globe's markers count: the cities of the update checks with
 *  no number, or the installations of the period chosen. */
type Marks = 'checks' | 'installations';
const MARKS: readonly { name: Marks; label: string }[] = [
  { name: 'checks', label: 'Update checks' },
  { name: 'installations', label: 'Installations' },
];

/** What the list beside the globe lists. */
type ReachList = 'countries' | 'cities';
const REACH_LISTS: readonly { name: ReachList; label: string }[] = [
  { name: 'countries', label: 'Countries' },
  { name: 'cities', label: 'Cities' },
];

const TH = 'pb-2 text-caption font-medium text-text-tertiary whitespace-nowrap';

export default function WireTraceUsage({ loaderData }: Route.ComponentProps) {
  const summary = useLiveSummary(loaderData.summary, usage.summaryUrl);
  // The built names cover every country in the built summary; one that
  // only the current summary holds is named here.
  const names = useMemo(
    () => withRegionNames(loaderData.names, summary === null ? [] : countryCodes(summary)),
    [loaderData.names, summary]
  );
  const [periodName, setPeriodName] = useState<PeriodName>(DEFAULT_PERIOD);
  const [order, setOrder] = useState<PlaceOrder>('latest');
  const [page, setPage] = useState(0);
  const [countryOrder, setCountryOrder] = useState<CountryOrder>('most');
  const [countryPage, setCountryPage] = useState(0);
  const [marks, setMarks] = useState<Marks>('checks');
  const [reachList, setReachList] = useState<ReachList>('countries');
  /** A place to fly to once the globe holds the places it is among. */
  const pendingFlight = useRef<number | null>(null);
  const [allReleases, setAllReleases] = useState(false);
  const [locate, setLocate] = useState<Locate | null>(null);
  const globe = useRef<GlobeHandle>(null);
  const globeFrame = useRef<HTMLDivElement>(null);
  const ids = {
    growth: useId(),
    reach: useId(),
    installations: useId(),
    trend: useId(),
    releases: useId(),
    versions: useId(),
    platforms: useId(),
  };

  // Places without a name are named by the country at their position,
  // from the globe's coarse map, once it is here.
  useEffect(() => {
    let alive = true;
    loadLevel(0)
      .then((level) => {
        if (alive) setLocate(() => locator(level));
      })
      .catch(() => {
        // Such places keep a plain name.
      });
    return () => {
      alive = false;
    };
  }, []);

  const story = useMemo(() => (summary === null ? null : usageStory(summary)), [summary]);
  const reached = useMemo(() => (summary === null ? [] : reachedCountries(summary)), [summary]);
  const reachedCodes = useMemo(() => new Set(reached.map((country) => country.code)), [reached]);

  const chosen = PERIOD_WORDS[periodName];
  const period: UsagePeriod | null = summary?.periods[periodName] ?? null;
  const places = useMemo(() => period?.places ?? [], [period]);
  const titles = useMemo(() => places.map((place) => placeTitle(place, names, locate)), [places, names, locate]);
  // All time lists each place once, by its installations; a shorter
  // period can also list them by their latest check.
  const placeOrders: readonly PlaceOrder[] = periodName === 'all' ? ['installations'] : ['latest', 'installations'];
  const listedIn = useMemo(() => {
    const latest = places.map((place, index) => ({ place, index, title: titles[index] }));
    const most = [...latest].sort(
      (a, b) =>
        b.place.installations - a.place.installations ||
        (a.title?.name ?? '').localeCompare(b.title?.name ?? '', 'en')
    );
    return { latest, installations: most };
  }, [places, titles]);
  const placeSet = pageSet(placeOrders, (name) => listedIn[name], periodName === 'all' ? 'installations' : order, page, ROWS_PER_PAGE);

  const countriesIn = useMemo(() => {
    const most = reached.map((country) => ({ ...country, name: names[country.code] ?? country.code }));
    const newest = [...most].sort((a, b) => (b.firstDay ?? -1) - (a.firstDay ?? -1) || a.name.localeCompare(b.name, 'en'));
    return { most, newest };
  }, [reached, names]);
  const countryCount = countriesIn.most.length;

  // The cities of the update checks, named as the places are.
  const checkPlaces = useMemo(() => summary?.checks.places ?? [], [summary]);
  const checkTitles = useMemo(() => checkPlaces.map((place) => placeTitle(place, names, locate)), [checkPlaces, names, locate]);
  const citiesIn = useMemo(() => {
    const most = checkPlaces.map((place, index) => ({ place, index, title: checkTitles[index] }));
    const newest = [...most].sort(
      (a, b) => b.place.firstDay - a.place.firstDay || (a.title?.name ?? '').localeCompare(b.title?.name ?? '', 'en')
    );
    return { most, newest };
  }, [checkPlaces, checkTitles]);
  const citySet = pageSet(
    COUNTRY_ORDERS.map((option) => option.name),
    (name) => citiesIn[name],
    countryOrder,
    countryPage,
    ROWS_PER_PAGE
  );
  // A summary with no cities of the checks shows the installations.
  const shownMarks: Marks = checkPlaces.length === 0 ? 'installations' : marks;
  const globePlaces = useMemo(
    (): GlobePlace[] =>
      shownMarks === 'checks'
        ? checkPlaces.map((place) => ({ ...place, day: place.firstDay }))
        : places.map((place) => ({ ...place, count: place.installations, day: place.lastSeen })),
    [shownMarks, checkPlaces, places]
  );
  const globeTitles = shownMarks === 'checks' ? checkTitles : titles;
  const countrySet = pageSet(
    COUNTRY_ORDERS.map((option) => option.name),
    (name) => countriesIn[name],
    countryOrder,
    countryPage,
    ROWS_PER_PAGE
  );

  const versionSeries = useMemo((): VersionSeries[] => {
    if (summary === null) return [];
    const order = [...summary.downloads.releases].sort((a, b) => a.published - b.published).map((release) => release.version);
    const slots = versionSlots(summary.checks.versions, order, VERSION_FILLS.length);
    const named = summary.checks.versions.map((version, v) => ({
      name: version,
      fill: VERSION_FILLS[slots.get(version) ?? 0] ?? VERSION_FILLS[0],
      counts: summary.checks.counts.map((row) => row[v] ?? 0),
    }));
    const earlier = summary.checks.earlier.some((n) => n > 0)
      ? [{ name: 'Earlier', fill: EARLIER_FILL, counts: summary.checks.earlier }]
      : [];
    return [...earlier, ...named];
  }, [summary]);

  const choosePeriod = (name: PeriodName) => {
    setPeriodName(name);
    setPage(0);
  };
  /** Brings the globe into view, showing `wanted`, and flies to its
   *  place `index` once the globe holds them. */
  const show = (wanted: Marks, index: number) => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    globeFrame.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    if (wanted === shownMarks) globe.current?.flyTo(index);
    else {
      pendingFlight.current = index;
      setMarks(wanted);
    }
  };
  // The globe takes its new places in its own effect, which runs before
  // this one, so the flight finds them.
  useEffect(() => {
    if (pendingFlight.current === null) return;
    globe.current?.flyTo(pendingFlight.current);
    pendingFlight.current = null;
  }, [globePlaces]);
  const none = `None in ${chosen.text}.`;

  const crumbs = (
    <Breadcrumbs
      crumbs={[
        { name: 'Home', href: '/' },
        { name: 'Projects', href: '/projects/' },
        { name: wtMeta.title, href: `/projects/${wtMeta.slug}/` },
        { name: TITLE, href: PATH },
      ]}
    />
  );

  if (summary === null || period === null || story === null) {
    return (
      <Container width="default">
        <section className="pt-12 md:pt-16 pb-10">
          {crumbs}
          <h1 className="font-sans font-regular text-display-sm md:text-display text-text">{TITLE}</h1>
        </section>
        <section className="border-t border-divider py-16 md:py-20">
          <Prose>
            <p>The figures appear here once the update server has made its first summary.</p>
          </Prose>
        </section>
      </Container>
    );
  }

  const releases = summary.downloads.releases;
  const checksWithin = summary.checks.placesStart === null ? '' : `since ${dayWords(summary.checks.placesStart)}`;
  const checksMeasure: GlobeMeasure = {
    what: 'Update checks',
    within: checksWithin,
    dayLabel: 'First check',
    description: `A globe of the countries ${wtMeta.title} was used in, shaded, and the cities its update checks came from ${checksWithin}, with their numbers. The countries and the cities are also listed on this page.`,
  };
  const installationsMeasure: GlobeMeasure = {
    what: 'Installations of 2.3 and later',
    within: chosen.text,
    dayLabel: 'Last check',
    description: `A globe of the countries ${wtMeta.title} was used in, shaded, and the places its installations checked from in ${chosen.text}, with their numbers. The countries and the places are also listed on this page.`,
  };
  const globeMeasure = shownMarks === 'checks' ? checksMeasure : installationsMeasure;
  const releaseTotal = (release: (typeof releases)[number]) => release.packages.reduce((total, item) => total + item.count, 0);
  const mostOfARelease = Math.max(1, ...releases.map(releaseTotal));
  const shownReleases = releases.length <= RELEASES_IN_FULL || allReleases ? releases : releases.slice(0, RELEASES_FIRST_SHOWN);
  const firstRelease = releases.reduce((earliest, r) => Math.min(earliest, r.published), summary.day);
  const checksByDay = summary.checks.counts.map((row, i) => (summary.checks.earlier[i] ?? 0) + row.reduce((t, n) => t + n, 0));
  const firstSeen = reached.map((country) => country.firstDay).filter((day): day is number => day !== null);
  const countriesByDay = summary.checks.counts.map((_, i) => firstSeen.filter((day) => day <= summary.checks.start + i).length);
  const checks = allChecks(summary);

  return (
    <Container width="default">
      <section className="pt-12 md:pt-16 pb-10">
        {crumbs}
        <h1 className="font-sans font-regular text-display-sm md:text-display text-text">{TITLE}</h1>
        {story.lead && <p className="mt-6 md:mt-8 font-serif text-lead text-text-secondary max-w-narrow">{story.lead}</p>}
        <p className="mt-4 font-sans text-caption text-text-tertiary">Updated {madeAtText(summary)}, every 5 minutes. Days are UTC.</p>
      </section>

      <div className="flex flex-col gap-16 pb-24 md:gap-24 md:pb-32">
        <dl aria-label="Figures" className="m-0 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <HeadlineFigure label="Downloads" value={summary.downloads.total} note={story.downloadsNote}>
            <Sparkline values={summary.downloads.daily.totals} />
          </HeadlineFigure>
          <HeadlineFigure label="Countries" value={reached.length} note={story.countriesNote}>
            <Sparkline values={countriesByDay} />
          </HeadlineFigure>
          <HeadlineFigure label="Releases" value={releases.length} note={story.releasesNote}>
            <SparkDots days={releases.map((release) => release.published)} from={firstRelease} to={summary.day} />
          </HeadlineFigure>
          <HeadlineFigure label="Update checks" value={checks} note={story.checksNote}>
            <SparkBars values={checksByDay} />
          </HeadlineFigure>
        </dl>

        <Section id={ids.growth} label="Growth" title={story.growthTitle} note={`${story.growthNote} A download is a file fetched, not an installation.`}>
          <Card label="Downloads by day">
            <DownloadsChart start={summary.downloads.daily.start} totals={summary.downloads.daily.totals} releases={releases} labelledBy={ids.growth} />
          </Card>
        </Section>

        <Section id={ids.reach} label="Reach" title={story.reachTitle} note={story.reachNote}>
          <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Card label="Globe">
              <div ref={globeFrame} className="flex min-w-0 flex-1 flex-col gap-3">
                {checkPlaces.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <Segments label="Markers on the globe" options={MARKS} value={shownMarks} onChange={setMarks} />
                  </div>
                )}
                <UsageGlobe ref={globe} places={globePlaces} titles={globeTitles} measure={globeMeasure} day={summary.day} countries={reachedCodes} grow />
                <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-0 font-sans text-caption text-text-secondary">
                  <li className="inline-flex items-center gap-2">
                    <span aria-hidden="true" className="h-3 w-4 rounded-xs bg-map-land-used" />
                    Country WireTrace was used in
                  </li>
                  <li className="inline-flex items-center gap-2">
                    <span aria-hidden="true" className="size-3 shrink-0 rounded-full bg-text ring-2 ring-paper" />
                    {/* Each wording in the same place, so switching markers moves nothing. */}
                    <PageStack pages={checkPlaces.length > 0 ? [[checksMeasure], [installationsMeasure]] : [[installationsMeasure]]} shown={checkPlaces.length > 0 && shownMarks === 'installations' ? 1 : 0}>
                      {([measure]) => (measure ? `${measure.what} at a city, ${measure.within}` : null)}
                    </PageStack>
                  </li>
                  <li className="text-text-tertiary">Drag to turn; scroll, pinch or double-click to zoom; arrow keys, + and &minus; work too.</li>
                </ul>
              </div>
            </Card>
            <Card label={reachList === 'cities' ? 'Cities' : 'Countries'}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                {checkPlaces.length > 0 ? (
                  <Segments
                    label="List"
                    options={REACH_LISTS}
                    value={reachList}
                    onChange={(value) => {
                      setReachList(value);
                      setCountryPage(0);
                    }}
                  />
                ) : (
                  <p className="font-sans text-caption text-text-tertiary">{number.format(countryCount)} {countryCount === 1 ? 'country' : 'countries'}</p>
                )}
                <Segments
                  label={reachList === 'cities' ? 'Order of cities' : 'Order of countries'}
                  options={COUNTRY_ORDERS}
                  value={countryOrder}
                  onChange={(value) => {
                    setCountryOrder(value);
                    setCountryPage(0);
                  }}
                />
              </div>
              {checkPlaces.length > 0 && (
                <PageStack
                  pages={[
                    [`${number.format(countryCount)} ${countryCount === 1 ? 'country' : 'countries'}`],
                    [`Update checks from ${number.format(checkPlaces.length)} ${checkPlaces.length === 1 ? 'city' : 'cities'}, ${checksWithin}`],
                  ]}
                  shown={reachList === 'cities' ? 1 : 0}
                >
                  {([text]) => <p className="font-sans text-caption text-text-tertiary">{text}</p>}
                </PageStack>
              )}
              {/* Both lists in the same place, so changing list moves nothing. */}
              <PageStack pages={[[0], [1]]} shown={reachList === 'cities' ? 1 : 0}>
                {([layer]) =>
                  layer === 0 ? (
                  <PageStack pages={countrySet.pages} shown={countrySet.shown}>
                    {(rows) => (
                      <div className="min-w-0 overflow-x-auto">
                        <table className="w-full border-collapse font-sans text-ui">
                          <thead>
                            <tr className="border-b border-divider">
                              <th scope="col" className={`${TH} text-left`}>Country, first seen</th>
                              <th scope="col" className={`${TH} pl-3 text-right`}>Update checks</th>
                            </tr>
                          </thead>
                          <tbody>
                            {rows.map((country: ReachedCountry & { name: string }) => (
                              <tr key={country.code} className="border-b border-divider">
                                <td className="py-2">
                                  <span className="flex flex-col items-start gap-0.5">
                                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                      <span className="text-text">{country.name}</span>
                                      {country.isNew && (
                                        <span className="rounded-full border border-edge px-2 font-sans text-caption text-accent-strong">New</span>
                                      )}
                                    </span>
                                    <span className="text-caption text-text-tertiary">
                                      {country.firstDay === null ? 'Seen by an installation' : dayWords(country.firstDay)}
                                    </span>
                                  </span>
                                </td>
                                <td className="py-2 pl-3 text-right align-top font-mono text-mono tabular-nums">
                                  {country.firstDay === null ? '' : number.format(country.checks)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </PageStack>
                  ) : (
                    <PageStack pages={citySet.pages} shown={citySet.shown}>
                      {(rows) => (
                        <div className="min-w-0 overflow-x-auto">
                          <table className="w-full border-collapse font-sans text-ui">
                            <thead>
                              <tr className="border-b border-divider">
                                <th scope="col" className={`${TH} text-left`}>City, first check</th>
                                <th scope="col" className={`${TH} pl-3 text-right`}>Update checks</th>
                              </tr>
                            </thead>
                            <tbody>
                              {rows.map(({ place, index, title }) => (
                                <tr key={index} className="border-b border-divider">
                                  <td className="py-2">
                                    <button
                                      type="button"
                                      onClick={() => show('checks', index)}
                                      className="flex cursor-pointer flex-col items-start gap-0.5 rounded-xs text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong"
                                    >
                                      <span className="text-text">{title?.name}</span>
                                      <span className="text-caption text-text-tertiary">
                                        {title?.country ? `${title.country} · ` : ''}
                                        {dayWords(place.firstDay)}
                                      </span>
                                    </button>
                                  </td>
                                  <td className="py-2 pl-3 text-right align-top font-mono text-mono tabular-nums">{number.format(place.count)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </PageStack>
                  )
                }
              </PageStack>
              {reachList === 'cities' ? (
                <Pages label="Pages of cities" page={citySet.page} pages={citySet.count} onChange={setCountryPage} />
              ) : (
                <Pages label="Pages of countries" page={countrySet.page} pages={countrySet.count} onChange={setCountryPage} />
              )}
            </Card>
          </div>
        </Section>

        <Section
          id={ids.installations}
          label="Installations"
          title="Installations of 2.3 and later"
          note={`An installation of ${wtMeta.title} 2.3 or later is counted when it checks for updates${
            summary.countingSince === null ? '' : `, since ${dayWords(summary.countingSince)}`
          }, with a random number that names no person and no computer. Automatic checks are off unless its user turns them on, so an installation that never checks is not counted. Earlier versions are counted as update checks.`}
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Segments label="Period" options={PERIODS} value={periodName} onChange={choosePeriod} />
            <p className="font-sans text-caption text-text-tertiary">The installations, their places and the globe&rsquo;s installation markers cover {chosen.text}.</p>
          </div>
          <Card label="Installations">
            <dl className="-my-5 grid grid-cols-1 gap-x-6 sm:grid-cols-3">
              <Figure
                label="Installations"
                value={period.installations}
                note={
                  periodName === 'all'
                    ? summary.countingSince === null
                      ? 'Of 2.3 and later, since counting began'
                      : `Of 2.3 and later, since ${dayWords(summary.countingSince)}`
                    : `Of 2.3 and later, checked in ${chosen.text}`
                }
              />
              <Figure label="Countries" value={period.countries.length} note={`With an installation, ${chosen.text}`} />
              <Figure label="Places" value={period.places.length} note={`Cities, ${chosen.text}`} />
            </dl>
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-sans text-caption text-text-tertiary">
                  {number.format(places.length)} {places.length === 1 ? 'place' : 'places'},{' '}
                  {periodName === 'all' ? 'where each installation was first counted' : `at each installation's latest update check, ${chosen.text}`}
                </p>
                {periodName !== 'all' && (
                  <Segments
                    label="Order of places"
                    options={PLACE_ORDERS}
                    value={order}
                    onChange={(value) => {
                      setOrder(value);
                      setPage(0);
                    }}
                  />
                )}
              </div>
              <PageStack pages={placeSet.pages} shown={placeSet.shown}>
                {(rows) => (
                  <div className="min-w-0 overflow-x-auto">
                    <table className="w-full border-collapse font-sans text-ui">
                      <thead>
                        <tr className="border-b border-divider">
                          <th scope="col" className={`${TH} text-left`}>Place</th>
                          <th scope="col" className={`${TH} pl-4 text-right`}>Installations</th>
                          {periodName !== 'all' && <th scope="col" className={`${TH} pl-4 text-right`}>Last check</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="py-3 text-text-secondary">{none}</td>
                          </tr>
                        ) : (
                          rows.map(({ place, index, title }) => (
                            <tr
                              key={index}
                              className="border-b border-divider align-top"
                              onMouseEnter={() => globe.current?.highlight(index)}
                              onMouseLeave={() => globe.current?.highlight(null)}
                            >
                              <td className="py-2">
                                <button
                                  type="button"
                                  onClick={() => show('installations', index)}
                                  onFocus={() => globe.current?.highlight(index)}
                                  onBlur={() => globe.current?.highlight(null)}
                                  aria-label={`Show ${title?.name ?? 'this place'} on the globe`}
                                  className="flex min-h-(--size-target-min) cursor-pointer flex-col items-start gap-0.5 text-left"
                                >
                                  <span className="text-text whitespace-nowrap">{title?.name}</span>
                                  {title?.country && <span className="text-caption text-text-tertiary">{title.country}</span>}
                                </button>
                              </td>
                              <td className="py-2 pl-4 text-right font-mono text-mono tabular-nums">{number.format(place.installations)}</td>
                              {periodName !== 'all' && (
                                <td className="py-2 pl-4 text-right whitespace-nowrap text-text-secondary">
                                  {place.lastSeen === null ? '' : dayText(place.lastSeen, summary.day)}
                                </td>
                              )}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </PageStack>
              <Pages label="Pages of places" page={placeSet.page} pages={placeSet.count} onChange={setPage} />
            </div>
            <div className="grid gap-6 border-t border-divider pt-6 md:grid-cols-3">
              {period.versions === null ? (
                <div className="flex min-w-0 flex-col gap-3">
                  <h3 className="font-sans text-label uppercase text-text-tertiary">Version</h3>
                  <p className="font-sans text-ui-lg text-text-secondary">A version is what installations run now: choose a shorter period to see them.</p>
                </div>
              ) : (
                <Shares
                  title="Version"
                  rows={period.versions}
                  name={(value) => (value === 'other' ? 'Other' : `${wtMeta.title} ${value}`)}
                  none={none}
                />
              )}
              <Shares title="System" rows={period.systems} name={(value) => SYSTEM_NAMES[value] ?? value} none={none} />
              <Shares title="Installed as" rows={period.channels} name={(value) => CHANNEL_NAMES[value] ?? value} none={none} />
            </div>
          </Card>
          {summary.trend.counts.length > 1 && (
            <Card labelledBy={ids.trend}>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <h3 id={ids.trend} className="font-sans text-title-sm text-text">
                    Installations, day by day
                  </h3>
                  <p className="font-sans text-caption text-text-tertiary">
                    The last {number.format(summary.trend.counts.length)} days. Each installation of 2.3 or later counts once a day.
                  </p>
                </div>
                <p className="flex items-baseline gap-2">
                  <span className="font-sans text-caption text-text-tertiary">Today</span>
                  <span className="font-sans text-title-sm text-text tabular-nums">
                    {number.format(summary.trend.counts[summary.trend.counts.length - 1] ?? 0)}
                  </span>
                </p>
              </div>
              <UsageTrend start={summary.trend.start} counts={summary.trend.counts} labelledBy={ids.trend} />
            </Card>
          )}
        </Section>

        <Section id={ids.releases} label="Releases" title={story.releasesTitle} note="Downloads of each release's packages, newest first.">
          <Card label="Releases" className="gap-0 py-0 md:py-0">
            <ol className="m-0 flex list-none flex-col p-0">
              {shownReleases.map((release, i) => {
                const total = releaseTotal(release);
                const packages = release.packages.filter((item) => item.count > 0);
                return (
                  <li key={release.version} className={`flex min-w-0 flex-col gap-2 py-5 ${i > 0 ? 'border-t border-divider' : ''}`}>
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-sans text-title-sm text-text">{release.version}</span>
                      {i === 0 && <span className="rounded-full bg-text px-2 font-sans text-caption text-paper">Latest</span>}
                      <span className="font-sans text-caption text-text-tertiary">{dayWords(release.published)}</span>
                      <span className="ml-auto font-mono text-title-sm tabular-nums text-text">{number.format(total)}</span>
                    </div>
                    <Bar share={total / mostOfARelease} />
                    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                      {releaseSummaries[release.version] && (
                        <p className="max-w-narrow font-serif text-ui-lg text-text-secondary">{releaseSummaries[release.version]}</p>
                      )}
                      {packages.length > 0 && (
                        <p className="font-mono text-mono-sm text-text-tertiary">
                          {packages.map((item) => `${PACKAGE_NAMES[item.format]} ${number.format(item.count)}`).join(' · ')}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
            {releases.length > RELEASES_IN_FULL && (
              <div className="border-t border-divider py-4">
                <button type="button" className={SEGMENT} aria-expanded={allReleases} onClick={() => setAllReleases(!allReleases)}>
                  {allReleases ? 'Show the latest only' : `Show all ${number.format(releases.length)} releases`}
                </button>
              </div>
            )}
          </Card>
        </Section>

        {versionSeries.length > 0 && (
          <Section id={ids.versions} label="Versions" title="Every version, day by day" note={story.versionsNote}>
            <Card label="Update checks by version">
              <VersionsChart start={summary.checks.start} series={versionSeries} labelledBy={ids.versions} />
            </Card>
          </Section>
        )}

        <Section id={ids.platforms} label="Platforms" title={`Where ${wtMeta.title} runs`}>
          <div className="grid gap-6 md:grid-cols-2">
            <Card label="Downloads by package">
              <Counts
                title="Downloads by package"
                rows={summary.downloads.packages.map((item) => ({ name: PACKAGE_NAMES[item.format], count: item.count }))}
                note="Every release, as GitHub counts them."
              />
            </Card>
            <Card label="Systems in update checks">
              <Counts
                title="Systems in update checks"
                rows={summary.checks.systems.map((item) => ({ name: SYSTEM_NAMES[item.name] ?? item.name, count: item.count }))}
                note={`Since ${dayWords(summary.checks.start)}, from any version.`}
              />
            </Card>
          </div>
        </Section>

        <section aria-labelledby="usage-method" className="max-w-narrow">
          <h2 id="usage-method" className="mb-4 font-sans text-label uppercase text-accent-strong">
            How these are counted
          </h2>
          <Prose className="text-ui-lg text-text-secondary">
            <p>
              Downloads are GitHub&rsquo;s own count of each release&rsquo;s packages, updates included; checksums, licences and
              other supporting files are left out. A download is a file fetched, not an installation.
            </p>
            <p>
              Update checks that carry no installation number, which versions before 2.3 never send, are totalled by day and
              never counted as installations. An installation of {wtMeta.title} 2.3 or later is counted when it checks for updates, automatically if its
              user turned that on, or from its Help menu: once in a period, where and in the version it last checked; All time counts it where it was
              first counted. One that never checks is never counted, so installations are always fewer than the copies in use.
            </p>
            <p>
              Countries and cities are worked out from the address a check came from, which is never stored. A city&rsquo;s
              marker sits on that city, rounded to about 11 km, never where a computer is. The globe and its town names are
              drawn in your browser from{' '}
              <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener noreferrer" className={PROSE_LINK}>
                Natural Earth
              </a>{' '}
              data served by this site. What is collected is on the{' '}
              <Link to="/privacy/" className={PROSE_LINK}>
                privacy page
              </Link>
              .
            </p>
          </Prose>
        </section>
      </div>
    </Container>
  );
}
