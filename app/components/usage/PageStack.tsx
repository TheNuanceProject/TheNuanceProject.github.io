// SPDX-License-Identifier: MIT
import type { ReactNode } from 'react';

/**
 * Every page laid out in the same place, the one shown on top and the
 * rest hidden: hidden pages take no pointer, focus or reading, and the
 * tallest page sets the height, so changing page moves nothing around it
 * (`app/lib/usage/pages.ts`).
 */
export function PageStack<T>({
  pages,
  shown,
  children,
}: {
  pages: readonly (readonly T[])[];
  shown: number;
  children: (rows: readonly T[]) => ReactNode;
}) {
  return (
    <div className="grid min-w-0">
      {pages.map((rows, index) => (
        <div
          key={index}
          className={index === shown ? 'col-start-1 row-start-1 min-w-0' : 'invisible col-start-1 row-start-1 min-w-0'}
          inert={index !== shown}
        >
          {children(rows)}
        </div>
      ))}
    </div>
  );
}
