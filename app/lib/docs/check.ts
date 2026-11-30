// SPDX-License-Identifier: MIT
import { type Block, type DocumentTree, type Inline, type LinkTarget, checkDocument } from './document';

/**
 * The checks the build makes of a product's documents together, before
 * any of their pages is written: each is the document its page names, of
 * the version the site describes, under the title the site's search,
 * sitemap and `llms.txt` give its page, and every link to a page of this
 * site leads to a page that exists, and to a heading only on the pages of
 * the documents, whose headings the build knows.
 */

/** A document and the page of the site that shows it. */
export interface DocumentOnPage {
  readonly document: DocumentTree;
  /** The document's name, as its page expects it: `user-guide`. */
  readonly name: string;
  /** The page's path, without the closing slash. */
  readonly path: string;
}

/** A page of the site, as `scripts/pages.mjs` lists it. */
export interface SitePage {
  readonly path: string;
  readonly title: string;
}

export class DocumentsError extends Error {
  override readonly name = 'DocumentsError';
}

/** Every link of `blocks`, in the order they are written. */
export function linksOf(blocks: readonly Block[]): LinkTarget[] {
  const out: LinkTarget[] = [];
  const visit = (content: readonly Inline[]) => {
    for (const node of content) {
      if (node.type === 'link') out.push(node.target);
      if (node.type === 'link' || node.type === 'strong' || node.type === 'em') visit(node.children);
    }
  };
  for (const block of blocks) {
    if (block.type === 'heading' || block.type === 'paragraph' || block.type === 'result') visit(block.children);
    else if (block.type === 'list') block.items.forEach(visit);
    else if (block.type === 'note') block.paragraphs.forEach(visit);
    else if (block.type === 'figure') visit(block.caption);
    else if (block.type === 'table') {
      for (const row of [...block.head, ...block.body]) {
        for (const cell of row) {
          for (const node of cell.content) {
            if (node.type === 'list') node.items.forEach(visit);
            else visit([node]);
          }
        }
      }
    }
  }
  return out;
}

/** The id of every heading of `document` that has one. */
export function headingIds(document: DocumentTree): string[] {
  return document.blocks.flatMap((block) => (block.type === 'heading' && block.id !== null ? [block.id] : []));
}

/**
 * Refuses `documents` unless each passes the checks above.
 *
 * @param pages the site's pages listed for search and the sitemap.
 * @param otherPaths paths of the site's other pages a document may link
 *   to (a project's own page), each with its closing slash.
 * @throws DocumentsError naming the first check a document fails.
 */
export function checkDocuments(
  documents: readonly DocumentOnPage[],
  version: string,
  pages: readonly SitePage[],
  otherPaths: readonly string[],
): void {
  const existing = new Set([...pages.map((page) => `${page.path}/`), ...otherPaths]);
  const headings = new Map(documents.map((entry) => [`${entry.path}/`, new Set(headingIds(entry.document))]));
  for (const entry of documents) {
    try {
      checkDocument(entry.document, entry.name, version);
    } catch (error) {
      throw new DocumentsError((error as Error).message);
    }
    const title = pages.find((page) => page.path === entry.path)?.title;
    if (title !== entry.document.title) {
      throw new DocumentsError(
        `the ${entry.name} document is titled "${entry.document.title}", but the site lists its page as "${title ?? 'nothing'}"`,
      );
    }
    for (const target of linksOf(entry.document.blocks)) {
      if (target.kind !== 'page') continue;
      const where = `${target.path}${target.id === null ? '' : `#${target.id}`}`;
      if (!existing.has(target.path)) {
        throw new DocumentsError(`the ${entry.name} document links to ${where}, a page this site does not have`);
      }
      // The headings the build knows are those of the documents, so a
      // link may open another page only at its top.
      if (target.id !== null && !headings.get(target.path)?.has(target.id)) {
        throw new DocumentsError(`the ${entry.name} document links to ${where}, a heading that page does not have`);
      }
    }
  }
}
