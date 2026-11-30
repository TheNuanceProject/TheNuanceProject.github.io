// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';

import { STATIC_PAGES } from '../../../scripts/pages.mjs';
import { docs } from '../../../content/projects/wiretrace/content';
import { checkDocuments, type DocumentOnPage } from './check';
import { readDocument } from './reader.server';

const PAGES = [
  { path: '/privacy', title: 'Privacy policy' },
  { path: '/projects/wiretrace/guide', title: 'Guide' },
  { path: '/projects/wiretrace/formats', title: 'Formats' },
];
const OTHER = ['/projects/wiretrace/'];

function onPage(name: string, title: string, path: string, body: string, version = '2.3.0'): DocumentOnPage {
  const html = `<article data-document="${name}" data-version="${version}">\n<h1>${title}</h1>\n<p class="lead">For version ${version}.</p>\n${body}\n</article>\n`;
  return { document: readDocument(html).document, name, path };
}

function pair(guideBody: string, formatsBody = '<h2 id="levels">Levels</h2>'): DocumentOnPage[] {
  return [
    onPage('user-guide', 'Guide', '/projects/wiretrace/guide', guideBody),
    onPage('line-formats', 'Formats', '/projects/wiretrace/formats', formatsBody),
  ];
}

const SITE = 'https://thenuanceproject.com';

describe('checkDocuments', () => {
  it('passes documents that link to pages the site has, and to headings of each other', () => {
    const documents = pair(
      `<h2 id="a">A</h2><p><a href="${SITE}/privacy/">privacy</a>, <a href="${SITE}/projects/wiretrace/formats/#levels">levels</a>, <a href="${SITE}/projects/wiretrace/">WireTrace</a>.</p>`,
    );
    expect(() => checkDocuments(documents, '2.3.0', PAGES, OTHER)).not.toThrow();
  });

  it.each([
    ['of another version', pair('<h2 id="a">A</h2>'), '2.4.0', /describes version 2\.3\.0, but the site describes 2\.4\.0/],
    ['named for another page', [{ ...onPage('line-formats', 'Guide', '/projects/wiretrace/guide', '<h2 id="a">A</h2>'), name: 'user-guide' }], '2.3.0', /the document is "line-formats", not "user-guide"/],
    ['titled unlike its page', [onPage('user-guide', 'Another', '/projects/wiretrace/guide', '<h2 id="a">A</h2>')], '2.3.0', /titled "Another", but the site lists its page as "Guide"/],
    ['linking to a page the site does not have', pair(`<h2 id="a">A</h2><p><a href="${SITE}/projects/wiretrace/tour/">tour</a></p>`), '2.3.0', /a page this site does not have/],
    ['linking to a heading the other document does not have', pair(`<h2 id="a">A</h2><p><a href="${SITE}/projects/wiretrace/formats/#gone">gone</a></p>`), '2.3.0', /a heading that page does not have/],
    ['linking to a heading of a page that is not a document', pair(`<h2 id="a">A</h2><p><a href="${SITE}/privacy/#retention">retention</a></p>`), '2.3.0', /a heading that page does not have/],
  ])('refuses a document %s', (_, documents, version, message) => {
    expect(() => checkDocuments(documents, version, PAGES, OTHER)).toThrow(message);
  });

  it("finds each of WireTrace's document pages in the site's page list", () => {
    for (const doc of Object.values(docs)) {
      expect(STATIC_PAGES.some((page) => page.path === doc.path), doc.path).toBe(true);
    }
  });
});
