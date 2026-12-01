// SPDX-License-Identifier: MIT
/**
 * Which colour each version named in a chart is drawn in.
 *
 * A version keeps the colour of its place among all releases (its place,
 * counted from the first release, in turn through the colours), so it
 * keeps it as releases are added. Versions named together are told apart
 * by colour too: when two would share one (the versions named are not
 * always releases in a row), the newer takes the next colour free.
 */

/** The colour, by its place in a list of `slots`, of each version in
 *  `named`; `releases` is every release, oldest first. */
export function versionSlots(named: readonly string[], releases: readonly string[], slots: number): Map<string, number> {
  if (named.length > slots) {
    throw new RangeError(`${named.length} versions cannot be told apart by ${slots} colours`);
  }
  const place = (version: string): number => {
    const i = releases.indexOf(version);
    return i < 0 ? releases.length : i;
  };
  const taken = new Set<number>();
  const result = new Map<string, number>();
  for (const version of [...named].sort((a, b) => place(a) - place(b))) {
    let slot = place(version) % slots;
    while (taken.has(slot)) slot = (slot + 1) % slots;
    taken.add(slot);
    result.set(version, slot);
  }
  return result;
}
