// SPDX-License-Identifier: MIT
/**
 * The site's pages that are not discovered from `content/`: one list,
 * read by `react-router.config.ts` (what is prerendered) and by
 * `postbuild.mjs` (the sitemap, the social cards, the search index and
 * `llms.txt`), so a page is added in one place.
 *
 * Each page:
 *   - path: with a leading slash and no trailing one
 *   - title: its name in the search index and on its social card
 *   - sitemap: its priority and change frequency, or absent to leave it
 *     out of the sitemap
 *   - search: whether the site search lists it
 *   - llms: what it is, one line: its line in `llms.txt` and its
 *     description in the search index; absent to leave it out of both
 */
export const STATIC_PAGES = [
  {
    path: '/',
    title: 'Home',
    sitemap: { priority: '1.0', changefreq: 'weekly' },
    search: true,
    llms: "the studio's front door.",
  },
  {
    path: '/projects',
    title: 'Projects',
    sitemap: { priority: '0.8', changefreq: 'weekly' },
    search: true,
    llms: 'software shipped under the studio.',
  },
  {
    path: '/projects/wiretrace/guide',
    title: 'WireTrace user guide',
    sitemap: { priority: '0.6', changefreq: 'monthly' },
    search: true,
    llms: 'the WireTrace user guide: connecting a device, the console, logs and CSV files, the plot, commands, restarts, preferences, keyboard shortcuts and where its files are kept.',
  },
  {
    path: '/projects/wiretrace/formats',
    title: 'WireTrace line format reference',
    sitemap: { priority: '0.6', changefreq: 'monthly' },
    search: true,
    llms: 'the WireTrace line format reference: how it reads the lines firmware prints (line endings, levels, plotted values, CSV columns, restarts), with examples for Arduino, ESP-IDF, Zephyr and plain C.',
  },
  {
    path: '/projects/wiretrace/benchmarks',
    title: 'WireTrace benchmarks',
    sitemap: { priority: '0.6', changefreq: 'monthly' },
    search: true,
    llms: 'WireTrace benchmarks: how many lines a second it takes in, its processor and memory use and its start, measured for each release.',
  },
  {
    path: '/projects/wiretrace/usage',
    title: 'Where WireTrace is used',
    sitemap: { priority: '0.6', changefreq: 'daily' },
    search: true,
    llms: 'WireTrace usage: installations by country and city, version and system, counted once each, from the update checks.',
  },
  {
    path: '/projects/wiretrace/feedback',
    title: 'WireTrace feedback',
    sitemap: { priority: '0.4', changefreq: 'yearly' },
    search: true,
    llms: 'WireTrace feedback: report a problem, suggest an idea, or write an email.',
  },
  {
    path: '/writing',
    title: 'Writing',
    sitemap: { priority: '0.8', changefreq: 'weekly' },
    search: true,
    llms: 'essays and notes.',
  },
  {
    path: '/about',
    title: 'About',
    sitemap: { priority: '0.7', changefreq: 'monthly' },
    search: true,
    llms: 'about the studio and Mohamad Shahin Ambalatha Kandy (Shahin Hashim).',
  },
  {
    path: '/privacy',
    title: 'Privacy',
    sitemap: { priority: '0.3', changefreq: 'yearly' },
    search: true,
  },
  { path: '/search', title: 'Search', search: false },
];
