// SPDX-License-Identifier: MIT
/**
 * The update server's sample summary (`usage-summary-sample.json`, a copy
 * of `wiretrace-updates/test/fixtures/summary-sample.json`, which the
 * server's tests hold to what its code makes), for the tests.
 */
import sample from './usage-summary-sample.json';

const MS_PER_DAY = 86_400_000;

/** The sample as written, made at the time it was made. */
export const USAGE_SAMPLE_MADE_AT = Date.parse(sample.madeAt);

/** A copy of the sample as written, made `shift` milliseconds later: its
 *  days move with it, so it holds together as the server would make it. */
export function usageSample(shift = 0): Record<string, unknown> {
  const days = Math.floor((USAGE_SAMPLE_MADE_AT + shift) / MS_PER_DAY) - sample.day;
  const copy = structuredClone(sample) as typeof sample;
  copy.madeAt = new Date(USAGE_SAMPLE_MADE_AT + shift).toISOString();
  copy.day += days;
  copy.countingSince += days;
  copy.trend.start += days;
  for (const period of Object.values(copy.periods)) {
    for (const place of period.places as { lastSeen: number | null }[]) {
      if (place.lastSeen !== null) place.lastSeen += days;
    }
  }
  copy.downloads.daily.start += days;
  for (const release of copy.downloads.releases) release.published += days;
  copy.checks.start += days;
  for (const country of copy.checks.countries) country.firstDay += days;
  if (copy.checks.placesStart !== null) copy.checks.placesStart += days;
  for (const place of copy.checks.places) place.firstDay += days;
  return copy as unknown as Record<string, unknown>;
}
