// SPDX-License-Identifier: MIT
import guide from 'virtual:document/wiretrace/user-guide.html';
import formats from 'virtual:document/wiretrace/line-formats.html';

import { STATIC_PAGES } from '../../../scripts/pages.mjs';
import { docs } from '../../../content/projects/wiretrace/content';
import { meta as wtMeta } from '../../../content/projects/wiretrace/meta';
import { getProjectReleases } from '../build-data/data.server';
import { checkDocuments } from './check';

/**
 * WireTrace's documents, as the release the site describes publishes
 * them, checked together (`check.ts`) once per build, before either page
 * is written. The release must be GitHub's latest, as for every page that
 * shows what a release holds.
 */

let checked: Promise<void> | null = null;

export function checkWireTraceDocuments(): Promise<void> {
  checked ??= getProjectReleases(wtMeta).then(() => {
    checkDocuments(
      [
        { document: guide.document, name: docs.guide.file, path: docs.guide.path },
        { document: formats.document, name: docs.formats.file, path: docs.formats.path },
      ],
      wtMeta.version,
      STATIC_PAGES,
      [`/projects/${wtMeta.slug}/`],
    );
  });
  return checked;
}
