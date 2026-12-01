// SPDX-License-Identifier: MIT
import { useState, type KeyboardEvent, type PointerEvent } from 'react';

import { axisLabels, dateOf, dayDate, longDate, niceScale, ticksOf } from '~/lib/usage/scale';

interface DownloadsChartProps {
  /** The day number of the first total. */
  readonly start: number;
  /** The download total at the end of each day from `start`; null for a
   *  day GitHub's counts were not read. */
  readonly totals: readonly (number | null)[];
  /** The releases to mark, by the day each was published. */
  readonly releases: readonly { readonly version: string; readonly published: number }[];
  /** The id of the heading that names the chart. */
  readonly labelledBy: string;
}

/** Gridlines are drawn at about this many steps. */
const STEPS = 4;
/** Release labels closer than this, in percent of the width, take turns
 *  between two rows, so they never sit on each other. */
const LABEL_ROOM = 12;
/** A label this close to an edge, in percent, is kept inside it. */
const LABEL_EDGE = 6;
const number = new Intl.NumberFormat('en-US');

/**
 * DownloadsChart: the download total of each day, as a line over its
 * area, with each release marked on the day it was published.
 *
 * Pointing at a day, touching it, or moving along the days with the arrow
 * keys shows its date, its total and what it added. A day whose counts
 * were not read is left as a gap, never drawn as a guess. The figures are
 * also in a table for assistive technology.
 */
export function DownloadsChart({ start, totals, releases, labelledBy }: DownloadsChartProps) {
  const [chosen, setChosen] = useState<number | null>(null);
  const last = totals.length - 1;
  const most = Math.max(0, ...totals.map((total) => total ?? 0));
  const scale = niceScale(most, STEPS);
  const ticks = ticksOf(scale);
  const x = (i: number) => (last === 0 ? 50 : (i / last) * 100);
  const y = (n: number) => 100 - (n / scale.top) * 100;

  // The line, broken wherever a day has no count.
  const runs: { i: number; n: number }[][] = [];
  totals.forEach((n, i) => {
    if (n === null) return;
    const run = runs[runs.length - 1];
    if (run && run[run.length - 1]?.i === i - 1) run.push({ i, n });
    else runs.push([{ i, n }]);
  });
  const line = runs.map((run) => `M${run.map((p) => `${x(p.i)} ${y(p.n)}`).join(' L')}`).join(' ');
  const area = runs
    .filter((run) => run.length > 1)
    .map((run) => `M${x(run[0]?.i ?? 0)} 100 L${run.map((p) => `${x(p.i)} ${y(p.n)}`).join(' L')} L${x(run[run.length - 1]?.i ?? 0)} 100 Z`)
    .join(' ');

  const marks = releases
    .filter((release) => release.published >= start && release.published <= start + last)
    .sort((a, b) => a.published - b.published)
    .reduce<{ version: string; at: number; row: number }[]>((placed, release) => {
      const at = x(release.published - start);
      const before = placed[placed.length - 1];
      const row = before && at - before.at < LABEL_ROOM && before.row === 0 ? 1 : 0;
      return [...placed, { version: release.version, at, row }];
    }, []);
  const labels = axisLabels(start, totals.length);

  const previous = (i: number): number | null => {
    for (let j = i - 1; j >= 0; j -= 1) {
      const n = totals[j];
      if (n !== null && n !== undefined) return n;
    }
    return null;
  };
  const choose = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const i = Math.round(((event.clientX - rect.left) / rect.width) * last);
    setChosen(Math.max(0, Math.min(last, i)));
  };
  const step = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    setChosen((now) => Math.max(0, Math.min(last, (now ?? last) + move)));
  };

  const chosenTotal = chosen === null ? null : (totals[chosen] ?? null);
  const before = chosen === null ? null : previous(chosen);
  const released = chosen === null ? [] : releases.filter((release) => release.published === start + chosen).map((release) => release.version);
  const description =
    chosen === null
      ? ''
      : `${longDate.format(dateOf(start + chosen))}: ${
          chosenTotal === null ? 'not counted that day' : `${number.format(chosenTotal)} downloads`
        }${chosenTotal !== null && before !== null && chosenTotal > before ? `, ${number.format(chosenTotal - before)} more` : ''}${
          released.length > 0 ? `. Released: ${released.join(', ')}` : ''
        }`;

  return (
    <figure className="m-0" aria-labelledby={labelledBy}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <div className="relative mt-10 h-64 font-mono text-mono-sm text-text-tertiary tabular-nums" aria-hidden="true">
          {ticks.map((n) => (
            <span key={n} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(n)}%` }}>
              {number.format(n)}
            </span>
          ))}
        </div>
        <div className="relative mt-10">
          {marks.map((mark) => (
            <span
              key={mark.version}
              aria-hidden="true"
              className={`absolute whitespace-nowrap font-mono text-mono-sm text-text-tertiary ${
                mark.at < LABEL_EDGE ? '' : mark.at > 100 - LABEL_EDGE ? '-translate-x-full' : '-translate-x-1/2'
              } ${mark.row === 0 ? '-top-10' : '-top-5'}`}
              style={{ left: `${mark.at}%` }}
            >
              {mark.version}
            </span>
          ))}
          <div
            role="group"
            tabIndex={0}
            aria-label="Downloads by day. Use the left and right arrow keys to move between days."
            className="relative h-64 touch-pan-y rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-accent-strong focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            onPointerMove={choose}
            onPointerDown={choose}
            onPointerLeave={() => setChosen(null)}
            onKeyDown={step}
            onBlur={() => setChosen(null)}
          >
            {ticks.map((n) => (
              <span key={n} aria-hidden="true" className="absolute inset-x-0 border-t border-divider" style={{ top: `${y(n)}%` }} />
            ))}
            {marks.map((mark) => (
              <span key={mark.version} aria-hidden="true" className="absolute inset-y-0 border-l border-dashed border-edge" style={{ left: `${mark.at}%` }} />
            ))}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
              <path d={area} className="fill-chart-area" />
              <path d={line} className="fill-none stroke-accent" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {runs.flatMap((run) => (run.length === 1 ? run : [])).map((p) => (
              <span
                key={p.i}
                aria-hidden="true"
                className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent"
                style={{ left: `${x(p.i)}%`, top: `${y(p.n)}%` }}
              />
            ))}
            {chosen !== null && (
              <span aria-hidden="true" className="absolute inset-y-0 border-l border-text-tertiary" style={{ left: `${x(chosen)}%` }} />
            )}
            {chosen !== null && chosenTotal !== null && (
              <span
                aria-hidden="true"
                className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-accent-strong"
                style={{ left: `${x(chosen)}%`, top: `${y(chosenTotal)}%` }}
              />
            )}
            {chosen !== null && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 z-10 flex flex-col gap-0.5 whitespace-nowrap rounded-md border border-divider bg-surface px-3 py-2 shadow-float"
                style={{
                  left: `${x(chosen)}%`,
                  transform: `translateX(${chosen > last / 2 ? 'calc(-100% - var(--spacing) * 2)' : 'calc(var(--spacing) * 2)'})`,
                }}
              >
                <span className="font-sans text-caption text-text-tertiary">{longDate.format(dateOf(start + chosen))}</span>
                <span className="font-mono text-mono text-text tabular-nums">
                  {chosenTotal === null ? 'Not counted that day' : `${number.format(chosenTotal)} downloads`}
                </span>
                {chosenTotal !== null && before !== null && chosenTotal > before && (
                  <span className="font-mono text-mono-sm text-text-secondary tabular-nums">+{number.format(chosenTotal - before)} that day</span>
                )}
                {released.length > 0 && <span className="font-sans text-caption text-accent-strong">Released {released.join(', ')}</span>}
              </div>
            )}
          </div>
        </div>
        <div />
        <div className="relative mt-2 h-4 font-sans text-caption text-text-tertiary" aria-hidden="true">
          {labels.map((label, k) => (
            <span
              key={label.i}
              className={`absolute whitespace-nowrap ${k === 0 && labels.length > 1 ? '' : k === labels.length - 1 && labels.length > 1 ? '-translate-x-full' : '-translate-x-1/2'}`}
              style={{ left: `${x(label.i)}%` }}
            >
              {label.text}
            </span>
          ))}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {description}
      </p>
      {/* Hidden by its wrapper: a table grows to fit its rows whatever its
          own height, so hidden itself it would still take room below. */}
      <div className="sr-only">
        <table>
          <caption>
            Downloads at the end of each day, {dayDate(start)} to {dayDate(start + last)}
          </caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Downloads</th>
            </tr>
          </thead>
          <tbody>
            {totals.map((n, i) => (
              <tr key={i}>
                <th scope="row">{dayDate(start + i)}</th>
                <td>{n === null ? 'Not counted' : n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
