// SPDX-License-Identifier: MIT
import { type RouteConfig, index, route } from '@react-router/dev/routes';

/**
 * Route manifest.
 *
 * Every URL the app responds to is listed here. Adding a new route
 * means adding a new line. Keeping the manifest explicit (rather
 * than file-system conventions) means the routing tree is visible
 * in one place.
 */
export default [
  index('routes/home.tsx'),
  route('about', 'routes/about.tsx'),
  route('projects', 'routes/projects.tsx'),
  route('projects/wiretrace', 'routes/projects.wiretrace.tsx'),
  route('projects/wiretrace/benchmarks', 'routes/projects.wiretrace.benchmarks.tsx'),
  route('projects/wiretrace/usage', 'routes/projects.wiretrace.usage.tsx'),
  route('projects/wiretrace/guide', 'routes/projects.wiretrace.guide.tsx'),
  route('projects/wiretrace/formats', 'routes/projects.wiretrace.formats.tsx'),
  route('projects/wiretrace/feedback', 'routes/projects.wiretrace.feedback.tsx'),
  route('writing', 'routes/writing.tsx'),
  route('writing/:slug', 'routes/writing.$slug.tsx'),
  route('privacy', 'routes/privacy.tsx'),
  route('search', 'routes/search.tsx'),
  route('*', 'routes/$.tsx'),
] satisfies RouteConfig;
