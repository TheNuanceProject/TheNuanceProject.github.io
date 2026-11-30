// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';

import { ideaForm, problemForm, readInstallation } from './forms';

const REPO = 'https://github.com/TheNuanceProject/WireTrace';

describe('the feedback forms', () => {
  it('fill the bug report with what WireTrace sent', () => {
    const installation = readInstallation(new URLSearchParams('version=2.3.0&system=linux&channel=appimage'));

    expect(problemForm(REPO, installation)).toBe(
      `${REPO}/issues/new?template=bug_report.yml&version=2.3.0&os=Linux&install=Linux+AppImage`,
    );
  });

  it('leave Windows for the person to choose, since the form asks which', () => {
    const installation = readInstallation(new URLSearchParams('version=2.3.0&system=windows&channel=exe'));

    expect(problemForm(REPO, installation)).toBe(`${REPO}/issues/new?template=bug_report.yml&version=2.3.0&install=Windows+installer`);
  });

  it.each([
    ['nothing', ''],
    ['values WireTrace never sends', 'version=2.3&system=beos&channel=%3Cscript%3E'],
    ['names every object has', 'system=toString&channel=constructor'],
  ])('take %s as nothing', (_what, query) => {
    expect(readInstallation(new URLSearchParams(query))).toEqual({ version: null, system: null, channel: null });
    expect(problemForm(REPO, readInstallation(new URLSearchParams(query)))).toBe(`${REPO}/issues/new?template=bug_report.yml`);
  });

  it('open the feature request form for an idea', () => {
    expect(ideaForm(REPO)).toBe(`${REPO}/issues/new?template=feature_request.yml`);
  });
});
