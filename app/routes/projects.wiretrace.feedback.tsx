// SPDX-License-Identifier: MIT
import { useMemo, useSyncExternalStore } from 'react';
import { Container } from '~/components/Container';
import { Breadcrumbs } from '~/components/Breadcrumbs';
import { siteConfig } from '~/config/site.config';
import { type Installation, ideaForm, problemForm, readInstallation } from '~/lib/feedback/forms';
import { pageMeta } from '~/lib/page-meta';
import { PROSE_LINK } from '~/lib/prose-link';
import { breadcrumbSchema } from '~/lib/structured-data';

import { meta as wtMeta } from '../../content/projects/wiretrace/meta';

/**
 * WireTrace feedback: where Help > Send feedback leads. It offers a
 * problem report and an idea, through WireTrace's GitHub issue forms,
 * and email for anyone without a GitHub account. The problem report is
 * filled in with what WireTrace put in the page's address.
 */

const TITLE = 'WireTrace feedback';
const PATH = '/projects/wiretrace/feedback/';

/** The page's address never changes while it is open. */
const unchanging = () => () => undefined;

export const meta = () =>
  pageMeta({
    title: TITLE,
    description: 'Report a problem with WireTrace, suggest an idea, or write an email.',
    path: PATH,
    structuredData: [
      breadcrumbSchema([
        { name: 'Home', url: '/' },
        { name: 'Projects', url: '/projects/' },
        { name: wtMeta.title, url: `/projects/${wtMeta.slug}/` },
        { name: TITLE, url: PATH },
      ]),
    ],
  });

function Choice({ title, text, action, href }: { title: string; text: string; action: string; href: string }) {
  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-lg border border-divider bg-surface p-5 md:p-6">
      <h2 className="font-sans text-title-sm text-text">{title}</h2>
      <p className="font-sans text-ui-lg text-text-secondary">{text}</p>
      <p>
        <a href={href} target="_blank" rel="noopener noreferrer" className={PROSE_LINK}>
          {action}
        </a>
      </p>
    </section>
  );
}

export default function WireTraceFeedback() {
  // The address is read in the browser: the page is built once for every
  // installation, with none.
  const search = useSyncExternalStore(unchanging, () => window.location.search, () => '');
  const installation: Installation = useMemo(() => readInstallation(new URLSearchParams(search)), [search]);
  const email = siteConfig.author.email;

  return (
    <Container width="default">
      <section className="pt-12 md:pt-16 pb-10">
        <Breadcrumbs
          crumbs={[
            { name: 'Home', href: '/' },
            { name: 'Projects', href: '/projects/' },
            { name: wtMeta.title, href: `/projects/${wtMeta.slug}/` },
            { name: TITLE, href: PATH },
          ]}
        />
        <h1 className="font-sans font-regular text-display-sm md:text-display text-text">Feedback</h1>
        <p className="mt-6 md:mt-8 font-serif text-lead text-text-secondary max-w-narrow">
          Something not working, or something {wtMeta.title} should do?
        </p>
        {installation.version !== null && (
          <p className="mt-4 font-sans text-caption text-text-tertiary">
            The problem report is filled in for {wtMeta.title} {installation.version}.
          </p>
        )}
      </section>
      <div className="grid gap-8 pb-24 md:grid-cols-3 md:pb-32">
        <Choice
          title="Report a problem"
          text={`What happened, and what you expected. Paste the diagnostic summary from Help > Copy diagnostic summary: it says what ${wtMeta.title} recorded, never what your devices sent.`}
          action="Open the problem report on GitHub"
          href={problemForm(wtMeta.githubUrl, installation)}
        />
        <Choice
          title="Suggest an idea"
          text="The problem you want solved, and how you work today. An idea described by its problem is easier to get right."
          action="Open an idea on GitHub"
          href={ideaForm(wtMeta.githubUrl)}
        />
        <section className="flex min-w-0 flex-col gap-4 rounded-lg border border-divider bg-surface p-5 md:p-6">
          <h2 className="font-sans text-title-sm text-text">Write an email</h2>
          <p className="font-sans text-ui-lg text-text-secondary">For anything else, or if you have no GitHub account.</p>
          <p className="font-sans text-ui-lg text-text select-all">
            <a href={`mailto:${email}`} className={PROSE_LINK}>
              {email}
            </a>
          </p>
        </section>
      </div>
    </Container>
  );
}
