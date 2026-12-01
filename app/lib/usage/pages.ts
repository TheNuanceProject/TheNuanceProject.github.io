// SPDX-License-Identifier: MIT

/**
 * A paged table keeps one height whichever page, and whichever order, is
 * shown: every page of every order is laid out in the same place, the one
 * shown on top and the rest hidden, so the tallest sets the height and
 * nothing below moves when the page or the order changes.
 */

/** `rows` in pages of `size`; one empty page when there are none. */
export function pagesOf<T>(rows: readonly T[], size: number): T[][] {
  if (!Number.isInteger(size) || size < 1) throw new RangeError(`A page holds at least one row, not ${size}`);
  const pages: T[][] = [];
  for (let start = 0; start < rows.length; start += size) pages.push(rows.slice(start, start + size));
  return pages.length === 0 ? [[]] : pages;
}

export interface PageSet<T> {
  /** The pages of every order, one after another. */
  readonly pages: readonly (readonly T[])[];
  /** How many pages the order shown has. */
  readonly count: number;
  /** The page asked for, within the order shown. */
  readonly page: number;
  /** Where the page shown is in `pages`. */
  readonly shown: number;
}

/** The pages of each order of the same rows, and where the page asked
 *  for, in the order asked for, is among them. */
export function pageSet<T, K extends string>(
  orders: readonly K[],
  rowsOf: (order: K) => readonly T[],
  order: K,
  page: number,
  size: number
): PageSet<T> {
  if (!orders.includes(order)) throw new RangeError(`${order} is not one of the orders`);
  const pages: T[][] = [];
  let shown = 0;
  let count = 1;
  let shownPage = 0;
  for (const name of orders) {
    const own = pagesOf(rowsOf(name), size);
    if (name === order) {
      count = own.length;
      shownPage = Math.min(Math.max(page, 0), own.length - 1);
      shown = pages.length + shownPage;
    }
    pages.push(...own);
  }
  return { pages, count, page: shownPage, shown };
}
