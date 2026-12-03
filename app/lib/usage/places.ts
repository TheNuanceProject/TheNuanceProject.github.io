// SPDX-License-Identifier: MIT
/**
 * The places of the usage summary as the usage page names them.
 */
import { UNKNOWN_COUNTRY, type UsagePlace } from '~/lib/build-data/usage-summary';

/** The country at a point of the world, as the map names it: its
 *  ISO 3166-1 alpha-2 code, or "" for a place that has none, and its
 *  name. Null at sea. */
export type Locate = (lon: number, lat: number) => { readonly code: string; readonly name: string } | null;

/** A place's name, and its country's name. */
export interface PlaceTitle {
  readonly name: string;
  readonly country: string | null;
}

/**
 * A place's name: a city by its name, with its country. A city with no
 * name is named by its country; one whose country the checks did not
 * give is named by the country of its position. Until the map is at
 * hand (`locate` null), such a place is called a place.
 */
export function placeTitle(place: Pick<UsagePlace, 'lat' | 'lon' | 'name' | 'country'>, names: Readonly<Record<string, string>>, locate: Locate | null): PlaceTitle {
  const nameOf = (code: string) => names[code] ?? code;
  if (place.name !== null) {
    return { name: place.name, country: place.country === UNKNOWN_COUNTRY ? null : nameOf(place.country) };
  }
  if (place.country !== UNKNOWN_COUNTRY) return { name: `A place in ${nameOf(place.country)}`, country: null };
  if (locate === null) return { name: 'A place', country: null };
  const found = locate(place.lon, place.lat);
  const country = found === null ? null : found.code === '' ? found.name : nameOf(found.code);
  return { name: country === null ? 'A place at sea' : `A place in ${country}`, country: null };
}
