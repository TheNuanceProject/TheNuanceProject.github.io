// SPDX-License-Identifier: MIT
/**
 * The addresses of WireTrace's GitHub issue forms, filled in with what
 * WireTrace says of itself when Help > Send feedback opens the feedback
 * page: its version, system and kind of installation, in the page's
 * address. Only values WireTrace sends are taken; anything else is left
 * for the person to fill in.
 */

/** What the page's address may say, as WireTrace writes it. */
export interface Installation {
  readonly version: string | null;
  readonly system: string | null;
  readonly channel: string | null;
}

const VERSION = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/;

/** The options of the bug report form (`.github/ISSUE_TEMPLATE/bug_report.yml`
 *  in WireTrace's repository) for what WireTrace says. Windows is left
 *  out of the systems: the form asks which Windows. */
const SYSTEM_OPTIONS: Readonly<Record<string, string>> = { linux: 'Linux', macos: 'macOS' };
const INSTALL_OPTIONS: Readonly<Record<string, string>> = {
  exe: 'Windows installer',
  appimage: 'Linux AppImage',
  deb: 'Linux .deb',
  source: 'From source',
};

/** What `query` says of the installation, each value only if WireTrace
 *  could have sent it. */
export function readInstallation(query: URLSearchParams): Installation {
  const version = query.get('version');
  const system = query.get('system');
  const channel = query.get('channel');
  return {
    version: version !== null && VERSION.test(version) ? version : null,
    system: system !== null && (Object.hasOwn(SYSTEM_OPTIONS, system) || system === 'windows') ? system : null,
    channel: channel !== null && Object.hasOwn(INSTALL_OPTIONS, channel) ? channel : null,
  };
}

/** The bug report form at `repository`, filled in with `installation`. */
export function problemForm(repository: string, installation: Installation): string {
  const query = new URLSearchParams({ template: 'bug_report.yml' });
  if (installation.version !== null) query.set('version', installation.version);
  const system = installation.system === null ? undefined : SYSTEM_OPTIONS[installation.system];
  if (system !== undefined) query.set('os', system);
  const install = installation.channel === null ? undefined : INSTALL_OPTIONS[installation.channel];
  if (install !== undefined) query.set('install', install);
  return `${repository}/issues/new?${query.toString()}`;
}

/** The feature request form at `repository`. */
export function ideaForm(repository: string): string {
  return `${repository}/issues/new?${new URLSearchParams({ template: 'feature_request.yml' }).toString()}`;
}
