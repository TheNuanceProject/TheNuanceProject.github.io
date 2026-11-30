// SPDX-License-Identifier: MIT
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Container } from '~/components/Container';
import { Prose } from '~/components/Prose';
import { Breadcrumbs } from '~/components/Breadcrumbs';
import { type GlobeHandle, UsageGlobe } from '~/components/usage/UsageGlobe';
import { UsageTrend } from '~/components/usage/UsageTrend';
import { countryNames } from '~/lib/build-data/country-names.server';
import { getUsageSummary } from '~/lib/build-data/data.server';
import {
  PERIOD_NAMES,
  type PackageFormat,
  type PeriodName,
  UNKNOWN_COUNTRY,
  type UsagePeriod,
  type UsageShare,
  type UsageSummary,
  countryCodes,
  dayDate,
} from '~/lib/build-data/usage-summary';
import { useLiveSummary } from '~/lib/usage/live-summary';
import { type Locate, placeTitle } from '~/lib/usage/places';
import { withRegionNames } from '~/lib/usage/region-names';
import { loadLevel, locator } from '~/lib/usage/world';
import { pageMeta } from '~/lib/page-meta';
import { breadcrumbSchema } from '~/lib/structured-data';
import { PROSE_LINK } from '~/lib/prose-link';
import type { Route } from './+types/projects.wiretrace.usage';

import { meta as wtMeta } from '../../content/projects/wiretrace/meta';
import { usage } from '../../content/projects/wiretrace/content';

/**
 * Where WireTrace is used: the public usage page.
 *
 * Made from the update server's public summary. The page is built with
 * the summary of that moment, and when it opens in a browser it reads the
 * current one, which the server makes every 5 minutes (`useLiveSummary`).
 * It holds totals only. One choice of period at the top sets every figure,
 * the map and the tables. Each installation is counted once in a period,
 * where and in the version it last checked. Until the server has made its
 * first summary the page says so, and shows no figures.
 */

const TITLE = 'Where WireTrace is used';
const DESCRIPTION =
  'WireTrace installations, the countries and cities they are in, and the versions and systems they run, from the update checks.';
const PATH = `${usage.path}/`;
/** Places listed on one page of the table. */
const PLACES_PER_PAGE = 25;

/** The periods as the page offers them, and how its texts name them. */
const PERIOD_WORDS: Readonly<Record<PeriodName, { label: string; text: string }>> = {
  today: { label: 'Today', text: 'today' },
  week: { label: '7 days', text: 'the last 7 days' },
  month: { label: '30 days', text: 'the last 30 days' },
  halfYear: { label: '180 days', text: 'the last 180 days' },
  all: { label: 'All time', text: 'all time' },
};
const PERIODS = PERIOD_NAMES.map((name) => ({ name, ...PERIOD_WORDS[name] }));
const DEFAULT_PERIOD: PeriodName = 'month';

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
const longDay = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const number = new Intl.NumberFormat('en-US');
const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 0 });

function madeAtText(summary: UsageSummary): string {
  return `${madeAtFormat.format(summary.madeAt)} UTC`;
}

function dayText(seen: number, today: number): string {
  return seen === today ? 'Today' : shortDay.format(new Date(`${dayDate(seen)}T12:00:00Z`));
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

function Card({ children, labelledBy, label }: { children: ReactNode; labelledBy?: string; label?: string }) {
  return (
    <section
      aria-labelledby={labelledBy}
      aria-label={label}
      className="flex min-w-0 flex-col gap-6 rounded-lg border border-divider bg-surface p-5 md:p-6"
    >
      {children}
    </section>
  );
}

function CardHeading({ id, title, note }: { id: string; title: string; note: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <h2 id={id} className="font-sans text-title-sm text-text">
        {title}
      </h2>
      <p className="font-sans text-caption text-text-tertiary">{note}</p>
    </div>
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

/** A bar of a share of something, in the language's progress bar. */
function Bar({ share }: { share: number }) {
  return (
    <span className="block h-(--size-progress) min-w-0 rounded-xs bg-divider" aria-hidden="true">
      <span className="block h-(--size-progress) rounded-xs bg-accent" style={{ width: `${share * 100}%` }} />
    </span>
  );
}

/** A count that may be none: written as 0, quieter than the others. */
function Count({ value }: { value: number }) {
  return <span className={value === 0 ? 'text-text-tertiary' : undefined}>{number.format(value)}</span>;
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

const SEGMENT =
  'min-h-(--size-control-lg) rounded-sm px-(--size-control-padding-md) font-sans text-ui font-medium text-text-secondary transition-colors duration-(--duration-fast) hover:bg-divider aria-pressed:bg-text aria-pressed:text-paper';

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

type PlaceOrder = 'latest' | 'installations';
const PLACE_ORDERS: readonly { name: PlaceOrder; label: string }[] = [
  { name: 'latest', label: 'Latest' },
  { name: 'installations', label: 'Most' },
];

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
  const [locate, setLocate] = useState<Locate | null>(null);
  const globe = useRef<GlobeHandle>(null);
  const globeFrame = useRef<HTMLDivElement>(null);
  const ids = { places: useId(), trend: useId(), countries: useId(), versions: useId() };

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

  const chosen = PERIOD_WORDS[periodName];
  const period: UsagePeriod | null = summary?.periods[periodName] ?? null;
  const places = useMemo(() => period?.places ?? [], [period]);
  const titles = useMemo(() => places.map((place) => placeTitle(place, names, locate)), [places, names, locate]);
  const listed = useMemo(() => {
    const rows = places.map((place, index) => ({ place, index, title: titles[index] }));
    return order === 'latest' && periodName !== 'all'
      ? rows
      : [...rows].sort(
          (a, b) =>
            b.place.installations - a.place.installations ||
            (a.title?.name ?? '').localeCompare(b.title?.name ?? '', 'en')
        );
  }, [places, titles, order, periodName]);
  const pages = Math.max(1, Math.ceil(listed.length / PLACES_PER_PAGE));
  const shownPage = Math.min(page, pages - 1);
  const onPage = listed.slice(shownPage * PLACES_PER_PAGE, (shownPage + 1) * PLACES_PER_PAGE);

  const countries = useMemo(() => {
    if (!period) return [];
    const placeCount = new Map<string, number>();
    for (const place of period.places) placeCount.set(place.country, (placeCount.get(place.country) ?? 0) + 1);
    return period.countries
      .map((row) => ({ ...row, name: names[row.code] ?? row.code, places: placeCount.get(row.code) ?? 0 }))
      .sort((a, b) => b.installations - a.installations || a.name.localeCompare(b.name, 'en'));
  }, [period, names]);

  const choosePeriod = (name: PeriodName) => {
    setPeriodName(name);
    setPage(0);
  };
  const show = (index: number) => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    globeFrame.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    globe.current?.flyTo(index);
  };
  const none = `None in ${chosen.text}.`;

  return (
    <Container width="default">
      <section className="pt-12 md:pt-16 pb-10">
        <Breadcrumbs
          crumbs={[
            { name: 'Home', href: '/' },
            { name: 'Projects', href: '/projects/' },
            { name: wtMeta.title, href: `/projects/${wtMeta.slug}/` },
            { name: TITLE, href: PATH },
          ]}
        />
        <h1 className="font-sans font-regular text-display-sm md:text-display text-text">{TITLE}</h1>
        <p className="mt-6 md:mt-8 font-serif text-lead text-text-secondary max-w-narrow">
          Installations of {wtMeta.title} that checked for updates, and the places they checked from.
        </p>
        {summary !== null && (
          <p className="mt-4 font-sans text-caption text-text-tertiary">
            Updated {madeAtText(summary)}, every 5 minutes. Days are UTC.
          </p>
        )}
      </section>

      {summary === null || period === null ? (
        <section className="border-t border-divider py-16 md:py-20">
          <Prose>
            <p>The figures appear here once the update server has made its first summary.</p>
          </Prose>
        </section>
      ) : (
        <div className="flex flex-col gap-8 pb-24 md:pb-32">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Segments label="Period" options={PERIODS} value={periodName} onChange={choosePeriod} />
            <p className="font-sans text-caption text-text-tertiary">Every figure below covers {chosen.text}.</p>
          </div>

          <Card label="Figures">
            <dl className="-my-5 grid grid-cols-2 gap-x-6 sm:grid-cols-4">
              <Figure
                label="Installations"
                value={period.installations}
                note={periodName === 'all' ? 'Counted since counting began' : `Checked in ${chosen.text}`}
              />
              <Figure label="Countries" value={period.countries.length} note={`With an installation, ${chosen.text}`} />
              <Figure label="Places" value={period.places.length} note={`Cities, ${chosen.text}`} />
              {period.olderChecks === null ? (
                <Figure label="Downloads" value={summary.downloads.total} note="All packages, as GitHub counts them" />
              ) : (
                <Figure label="Older checks" value={period.olderChecks} note="Update checks from versions before 2.3" />
              )}
            </dl>
          </Card>

          <Card labelledBy={ids.places}>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <CardHeading
                id={ids.places}
                title="Places"
                note={
                  periodName === 'all'
                    ? 'Where each installation was first counted'
                    : `Installations at the place of their latest update check, ${chosen.text}`
                }
              />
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
            <div className="flex flex-wrap items-stretch gap-6">
              <div ref={globeFrame} className="flex min-w-0 grow-[999] basis-128 flex-col gap-3">
                <UsageGlobe ref={globe} places={places} titles={titles} period={chosen.text} day={summary.day} />
                <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-0 font-sans text-caption text-text-secondary">
                  <li className="inline-flex items-center gap-2">
                    <span aria-hidden="true" className="size-3 rounded-full bg-accent-strong" />
                    City, placed to about 11 km
                  </li>
                  <li className="inline-flex items-center gap-2">
                    <span aria-hidden="true" className="h-3 w-4 rounded-xs bg-map-land-used" />
                    Country with installations
                  </li>
                  <li className="text-text-tertiary">
                    Drag to turn; scroll, pinch or double-click to zoom; arrow keys, + and &minus; work too.
                  </li>
                </ul>
              </div>
              <div className="flex min-w-0 grow basis-88 flex-col gap-3 overflow-x-auto">
                <table className="w-full border-collapse font-sans text-ui">
                  <caption className="pb-2 text-left font-sans text-caption text-text-tertiary">
                    {number.format(listed.length)} {listed.length === 1 ? 'place' : 'places'}, {chosen.text}
                  </caption>
                  <thead>
                    <tr className="border-b border-divider">
                      <th scope="col" className="pb-2 text-left text-caption font-medium text-text-tertiary">Place</th>
                      <th scope="col" className="pb-2 pl-4 text-right text-caption font-medium text-text-tertiary whitespace-nowrap">Installations</th>
                      {periodName !== 'all' && (
                        <th scope="col" className="pb-2 pl-4 text-right text-caption font-medium text-text-tertiary whitespace-nowrap">Last check</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {onPage.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-3 text-text-secondary">{none}</td>
                      </tr>
                    ) : (
                      onPage.map(({ place, index, title }) => (
                        <tr
                          key={index}
                          className="border-b border-divider align-top"
                          onMouseEnter={() => globe.current?.highlight(index)}
                          onMouseLeave={() => globe.current?.highlight(null)}
                        >
                          <td className="py-2">
                            <button
                              type="button"
                              onClick={() => show(index)}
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
                {pages > 1 && (
                  <nav aria-label="Pages of places" className="flex items-center justify-between gap-3 font-sans text-caption text-text-secondary">
                    <button type="button" className={SEGMENT} disabled={shownPage === 0} onClick={() => setPage(shownPage - 1)}>
                      Previous
                    </button>
                    <span>
                      Page {number.format(shownPage + 1)} of {number.format(pages)}
                    </span>
                    <button type="button" className={SEGMENT} disabled={shownPage >= pages - 1} onClick={() => setPage(shownPage + 1)}>
                      Next
                    </button>
                  </nav>
                )}
              </div>
            </div>
          </Card>

          {summary.trend.counts.length > 1 && (
            <Card labelledBy={ids.trend}>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <CardHeading
                  id={ids.trend}
                  title="Installations, day by day"
                  note={`The last ${number.format(summary.trend.counts.length)} days. An installation counts once a day.`}
                />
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

          <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Card labelledBy={ids.countries}>
              <CardHeading id={ids.countries} title="Countries" note={`Installations, ${chosen.text}`} />
              {countries.length === 0 && period.withoutCountry === 0 ? (
                <p className="font-sans text-ui-lg text-text-secondary">{none}</p>
              ) : (
                <div className="min-w-0 overflow-x-auto">
                  <table className="w-full border-collapse font-sans text-ui">
                    <thead>
                      <tr className="border-b border-divider">
                        <th scope="col" className="pb-2 text-left text-caption font-medium text-text-tertiary">Country</th>
                        <th scope="col" className="pb-2 pl-4 text-right text-caption font-medium text-text-tertiary">Installations</th>
                        <th scope="col" className="hidden pb-2 pl-4 text-left text-caption font-medium text-text-tertiary sm:table-cell">Share</th>
                        <th scope="col" className="pb-2 pl-4 text-right text-caption font-medium text-text-tertiary">Places</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ...countries.map((row) => ({ key: row.code, name: row.name, installations: row.installations, places: row.places })),
                        ...(period.withoutCountry > 0
                          ? [{ key: UNKNOWN_COUNTRY, name: 'Location unknown', installations: period.withoutCountry, places: null }]
                          : []),
                      ].map((row) => (
                        <tr key={row.key} className="border-b border-divider">
                          <td className={`py-2 whitespace-nowrap ${row.places === null ? 'text-text-secondary' : 'text-text'}`}>{row.name}</td>
                          <td className="py-2 pl-4 text-right font-mono text-mono tabular-nums">{number.format(row.installations)}</td>
                          <td className="hidden w-2/5 py-2 pl-4 sm:table-cell">
                            <span className="grid grid-cols-[minmax(0,1fr)_5ch] items-center gap-2">
                              <Bar share={row.installations / Math.max(period.installations, 1)} />
                              <span className="text-right font-mono text-mono text-text-secondary tabular-nums">
                                {percent.format(row.installations / Math.max(period.installations, 1))}
                              </span>
                            </span>
                          </td>
                          <td className="py-2 pl-4 text-right font-mono text-mono tabular-nums">
                            {row.places === null ? '' : <Count value={row.places} />}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <Card labelledBy={ids.versions}>
              <CardHeading id={ids.versions} title="Versions and systems" note={`Share of installations, ${chosen.text}`} />
              {period.versions === null ? (
                <div className="flex min-w-0 flex-col gap-3">
                  <h3 className="font-sans text-label uppercase text-text-tertiary">Version</h3>
                  <p className="font-sans text-ui-lg text-text-secondary">
                    A version is what installations run now: choose a shorter period to see them.
                  </p>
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
              <div className="flex flex-col gap-3 border-t border-divider pt-5">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-sans text-label uppercase text-text-tertiary">Downloads by package</h3>
                  <span className="font-sans text-caption text-text-tertiary">All releases</span>
                </div>
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                  {summary.downloads.packages.map((item) => (
                    <li key={item.format} className="grid grid-cols-[minmax(0,18ch)_minmax(0,1fr)_5ch] items-center gap-3 font-sans text-ui-lg">
                      <span className="truncate text-text">{PACKAGE_NAMES[item.format]}</span>
                      <Bar share={item.count / Math.max(...summary.downloads.packages.map((p) => p.count), 1)} />
                      <span className="text-right font-mono text-mono text-text-secondary tabular-nums">{number.format(item.count)}</span>
                    </li>
                  ))}
                </ul>
                <p className="font-sans text-caption text-text-tertiary">
                  GitHub&rsquo;s count of package downloads for every release, updates included. A download is not an installation.
                </p>
              </div>
            </Card>
          </div>

          <section aria-labelledby="usage-method" className="max-w-narrow">
            <h2 id="usage-method" className="mb-4 font-sans text-label uppercase text-accent-strong">
              How these are counted
            </h2>
            <Prose className="text-ui-lg text-text-secondary">
              <p>
                Each installation of {wtMeta.title} 2.3 or later that checks for updates is counted once in a
                period, where and in the version it last checked
                {summary.countingSince === null ? '' : `, since ${longDay.format(new Date(`${dayDate(summary.countingSince)}T12:00:00Z`))}`}.
                All time counts each installation where it was first counted. A place is the city Cloudflare gives
                for the network a check came from, which can be a nearby town; its marker sits on that city, rounded
                to about 11 km, never where a computer is. Update checks from versions before 2.3, which carry no
                number, are counted as checks, never as installations. The map and its town names are drawn in your browser from{' '}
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
      )}
    </Container>
  );
}
