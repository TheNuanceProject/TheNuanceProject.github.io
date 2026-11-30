// SPDX-License-Identifier: MIT
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { join, sep } from 'node:path';
import type { Plugin } from 'vite';

import { BuildDataError } from '../build-data/fetch-json.server.ts';
import { type ReleasedProject, releaseText } from '../build-data/release-files.server.ts';
import { DocumentError, readDocument } from './reader.server.ts';

/**
 * The Vite plugin that turns a product's document (see `document.ts`)
 * into a module a page imports:
 *
 *   import guide from 'virtual:document/wiretrace/user-guide.html';
 *   guide.document   // the tree the reader read
 *   guide.pictures   // the address of each picture, by the tree's index
 *
 * The id names the project, by its slug, and the document's file. At
 * build, and in the development server, the plugin:
 *   1. takes the file from the release of that project the site
 *      describes, refused unless its bytes are the ones the release's
 *      `SHA256SUMS` lists (`release-files.server.ts`), so a document is
 *      always the product's own, never one edited here;
 *   2. reads it with the reader, which refuses anything not allowed;
 *   3. writes each picture once, as `<sha256>.png`, to `documents/` in
 *      Vite's cache folder, and imports it from there, so Vite serves and
 *      publishes it as any other picture of the site (a file with a hashed
 *      name, cached for good), and a page carries no picture inline.
 */

const PREFIX = 'virtual:document/';
// The resolved id is the document's id with ".js" after it: the module
// made of the document. An id ending in ".html" would be taken by Vite's own HTML
// plugin, which takes every id that does.
const RESOLVED = `\0${PREFIX}`;
const MODULE = '.js';
/** `<project slug>/<file>.html` */
const DOCUMENT_ID = /^([a-z0-9-]+)\/([a-z0-9-]+\.html)$/;
/** The largest document a release holds is its user guide, with its
 *  pictures inline: about 3 MB. */
const DOCUMENT_MAX_BYTES = 16 * 1024 * 1024;

/** The module of the document `text`, named `label` in a refusal, its
 *  pictures written under `cacheDir`. */
export async function documentModule(text: string, label: string, cacheDir: string): Promise<string> {
  let read: ReturnType<typeof readDocument>;
  try {
    read = readDocument(text);
  } catch (error) {
    if (error instanceof DocumentError) throw new DocumentError(`${label}: ${error.message}`);
    throw error;
  }

  await mkdir(cacheDir, { recursive: true });
  const imports: string[] = [];
  for (const [index, picture] of read.pictures.entries()) {
    const path = join(cacheDir, `${picture.sha256}.png`);
    const kept = await readFile(path).catch(() => null);
    if (kept === null || createHash('sha256').update(kept).digest('hex') !== picture.sha256) {
      // Written under a name of its own first and then renamed, so no build
      // ever reads a partial picture under the name of a whole one.
      const partial = `${path}.${randomUUID()}.partial`;
      await writeFile(partial, picture.bytes);
      await rename(partial, path);
    }
    imports.push(`import picture${index} from ${JSON.stringify(path.split(sep).join('/'))};`);
  }
  const pictures = read.pictures.map((_, index) => `picture${index}`).join(', ');
  return [
    ...imports,
    `export default { document: ${JSON.stringify(read.document)}, pictures: [${pictures}] };`,
    '',
  ].join('\n');
}

/** The plugin, given the projects whose documents pages import, by slug. */
export function documents(projects: Readonly<Record<string, ReleasedProject>>): Plugin {
  let cacheDir = '';
  return {
    name: 'nuance:documents',
    enforce: 'pre',
    configResolved(config) {
      cacheDir = join(config.cacheDir, 'documents');
    },
    resolveId(id) {
      return id.startsWith(PREFIX) ? `\0${id}${MODULE}` : null;
    },
    async load(id) {
      if (!id.startsWith(RESOLVED) || !id.endsWith(MODULE)) return null;
      const match = DOCUMENT_ID.exec(id.slice(RESOLVED.length, -MODULE.length));
      const project = match ? projects[match[1] as string] : undefined;
      if (!match || !project) {
        this.error(`${id}: not a document of a project the site lists, as virtual:document/<project>/<file>.html`);
      }
      const name = match[2] as string;
      try {
        const text = await releaseText(project, name, DOCUMENT_MAX_BYTES);
        return await documentModule(text, `${name} of version ${project.version}`, cacheDir);
      } catch (error) {
        if (error instanceof DocumentError || error instanceof BuildDataError) this.error(error.message);
        throw error;
      }
    },
  };
}
