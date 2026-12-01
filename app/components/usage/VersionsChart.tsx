// SPDX-License-Identifier: MIT
import { useState, type KeyboardEvent, type PointerEvent } from 'react';

import { axisLabels, dateOf, dayDate, longDate, niceScale, ticksOf } from '~/lib/usage/scale';

/** One series of the chart: a version, or every earlier one together. */
export interface VersionSeries {
  /** "2.2.0", or "Earlier". */
  readonly name: string;
  /** Its colour, as a class of the language's plot traces. */
  readonly fill: string;
  /** Its checks on each day of the chart. */
  readonly counts: readonly number[];
}

interface VersionsChartProps {
  /** The day number of the first day. */
  readonly start: number;
  /** Bottom first, as they are stacked. */
  readonly series: readonly VersionSeries[];
  /** The id of the heading that names the chart. */
  readonly labelledBy: string;
}

const STEPS = 2;
const number = new Intl.NumberFormat('en-US');

/**
 * VersionsChart: the update checks of each day, one bar a day, stacked by
 * the version that made them, with a legend that names each version and
 * its checks, so a colour is never the only sign.
 *
 * Pointing at a day, touching it, or moving along the days with the arrow
 * keys shows that day's checks by version. The figures are also in a
 * table for assistive technology.
 */
export function VersionsChart({ start, series, labelledBy }: VersionsChartProps) {
  const [chosen, setChosen] = useState<number | null>(null);
  const days = series[0]?.counts.length ?? 0;
  const last = days - 1;
  const onDay = (i: number) => series.reduce((total, s) => total + (s.counts[i] ?? 0), 0);
  const scale = niceScale(Math.max(0, ...Array.from({ length: days }, (_, i) => onDay(i))), STEPS);
  const ticks = ticksOf(scale);
  const share = (n: number) => (n / scale.top) * 100;
  const left = (i: number) => (days === 0 ? 0 : (i / days) * 100);
  const labels = axisLabels(start, days);

  const choose = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const i = Math.floor(((event.clientX - rect.left) / rect.width) * days);
    setChosen(Math.max(0, Math.min(last, i)));
  };
  const step = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    setChosen((now) => Math.max(0, Math.min(last, (now ?? last) + move)));
  };

  const chosenRows = chosen === null ? [] : [...series].reverse().filter((s) => (s.counts[chosen] ?? 0) > 0);
  const description =
    chosen === null
      ? ''
      : `${longDate.format(dateOf(start + chosen))}: ${
          chosenRows.length === 0
            ? 'no update checks'
            : chosenRows.map((s) => `${s.name} ${number.format(s.counts[chosen] ?? 0)}`).join(', ')
        }`;

  return (
    <figure className="m-0 flex flex-col gap-5" aria-labelledby={labelledBy}>
      <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-0 font-sans text-caption">
        {[...series].reverse().map((s) => (
          <li key={s.name} className="inline-flex items-center gap-2">
            <span aria-hidden="true" className={`size-3 rounded-xs ${s.fill}`} />
            <span className="font-mono text-mono-sm text-text">{s.name}</span>
            <span className="font-mono text-mono-sm text-text-tertiary tabular-nums">
              {number.format(s.counts.reduce((total, n) => total + n, 0))}
            </span>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <div className="relative h-56 font-mono text-mono-sm text-text-tertiary tabular-nums" aria-hidden="true">
          {ticks.map((n) => (
            <span key={n} className="absolute right-0 -translate-y-1/2" style={{ top: `${100 - share(n)}%` }}>
              {number.format(n)}
            </span>
          ))}
        </div>
        <div
          role="group"
          tabIndex={0}
          aria-label="Update checks by day and version. Use the left and right arrow keys to move between days."
          className="relative h-56 touch-pan-y rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-accent-strong focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          onPointerMove={choose}
          onPointerDown={choose}
          onPointerLeave={() => setChosen(null)}
          onKeyDown={step}
          onBlur={() => setChosen(null)}
        >
          {ticks.map((n) => (
            <span key={n} aria-hidden="true" className="absolute inset-x-0 border-t border-divider" style={{ top: `${100 - share(n)}%` }} />
          ))}
          {chosen !== null && (
            <span aria-hidden="true" className="absolute inset-y-0 bg-divider" style={{ left: `${left(chosen)}%`, width: `${100 / days}%` }} />
          )}
          <div aria-hidden="true" className="absolute inset-0 flex items-end gap-px">
            {Array.from({ length: days }, (_, i) => (
              <span key={i} className="flex min-w-0 flex-1 flex-col-reverse gap-px" style={{ height: `${share(onDay(i))}%` }}>
                {series.map((s) =>
                  (s.counts[i] ?? 0) > 0 ? (
                    <span key={s.name} className={`block min-h-px ${s.fill}`} style={{ flexGrow: s.counts[i] ?? 0, flexBasis: 0 }} />
                  ) : null
                )}
              </span>
            ))}
          </div>
          {chosen !== null && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 z-10 flex flex-col gap-1 whitespace-nowrap rounded-md border border-divider bg-surface px-3 py-2 shadow-float"
              style={{
                left: `${chosen > days / 2 ? left(chosen) : left(chosen + 1)}%`,
                transform: `translateX(${chosen > days / 2 ? 'calc(-100% - var(--spacing) * 2)' : 'calc(var(--spacing) * 2)'})`,
              }}
            >
              <span className="font-sans text-caption text-text-tertiary">{longDate.format(dateOf(start + chosen))}</span>
              {chosenRows.length === 0 ? (
                <span className="font-sans text-caption text-text-secondary">No update checks</span>
              ) : (
                chosenRows.map((s) => (
                  <span key={s.name} className="flex items-center gap-2 font-mono text-mono-sm text-text tabular-nums">
                    <span className={`size-2 rounded-xs ${s.fill}`} />
                    {s.name}
                    <span className="ml-auto pl-3">{number.format(s.counts[chosen] ?? 0)}</span>
                  </span>
                ))
              )}
            </div>
          )}
        </div>
        <div />
        <div className="relative mt-2 h-4 font-sans text-caption text-text-tertiary" aria-hidden="true">
          {labels.map((label, k) => (
            <span
              key={label.i}
              className={`absolute whitespace-nowrap ${k === 0 && labels.length > 1 ? '' : k === labels.length - 1 && labels.length > 1 ? '-translate-x-full' : '-translate-x-1/2'}`}
              style={{ left: `${k === 0 && labels.length > 1 ? 0 : k === labels.length - 1 && labels.length > 1 ? 100 : left(label.i) + 50 / days}%` }}
            >
              {label.text}
            </span>
          ))}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {description}
      </p>
      <div className="sr-only">
        <table>
          <caption>
            Update checks each day by version, {dayDate(start)} to {dayDate(start + last)}
          </caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              {series.map((s) => (
                <th key={s.name} scope="col">
                  {s.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: days }, (_, i) => (
              <tr key={i}>
                <th scope="row">{dayDate(start + i)}</th>
                {series.map((s) => (
                  <td key={s.name}>{s.counts[i] ?? 0}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
