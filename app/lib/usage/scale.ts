// SPDX-License-Identifier: MIT
/** The scales and day labels the usage page's charts share. */
import { dayDate } from '~/lib/build-data/usage-summary';

const MS_PER_DAY = 86_400_000;

/** A round top for a scale of about `steps` steps, and its step: 1, 2 or
 *  5 times a power of ten, never less than 1. */
export function niceScale(most: number, steps = 2): { top: number; step: number } {
  if (most <= 0) return { top: steps, step: 1 };
  const rough = most / steps;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power;
  const whole = Math.max(1, Math.round(step));
  return { top: Math.ceil(most / whole) * whole, step: whole };
}

/** The ticks of a scale, from 0 to its top. */
export function ticksOf({ top, step }: { top: number; step: number }): number[] {
  return Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step);
}

/** The date of a day number, at midnight UTC. */
export function dateOf(day: number): Date {
  return new Date(day * MS_PER_DAY);
}

/** The places in a run of `length` days from `start` where a month
 *  begins, for the labels under a chart. */
export function monthStarts(start: number, length: number): number[] {
  return Array.from({ length }, (_, i) => i).filter((i) => dateOf(start + i).getUTCDate() === 1);
}

/** "Wednesday, October 14, 2026", as dates are written across the site. */
export const longDate = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
export const shortMonth = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/** A month's first day this close to either end, in a share of the run,
 *  is not labelled: the end's own date is. */
const END_ROOM = 0.12;

/** The labels under a chart of `length` days from `start`: its first and
 *  last day by date ("Oct 18"), and each month that begins between them
 *  by name ("Nov"), each at its place in the run. */
export function axisLabels(start: number, length: number): { i: number; text: string }[] {
  if (length <= 0) return [];
  const last = length - 1;
  const room = Math.max(1, Math.round(length * END_ROOM));
  const months = monthStarts(start, length)
    .filter((i) => i >= room && i <= last - room)
    .map((i) => ({ i, text: shortMonth.format(dateOf(start + i)) }));
  const ends = last === 0 ? [{ i: 0, text: shortDate.format(dateOf(start)) }]
    : [{ i: 0, text: shortDate.format(dateOf(start)) }, { i: last, text: shortDate.format(dateOf(start + last)) }];
  return [ends[0]!, ...months, ...ends.slice(1)];
}

/** `YYYY-MM-DD` of a day number, for tables. */
export { dayDate };
