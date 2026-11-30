// SPDX-License-Identifier: MIT
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { DocumentError, readChecksums } from '../docs/reader.server.ts';
import { localFolder } from './build-folder.server.ts';
import { BuildDataError, fetchBytes, utf8Text } from './fetch-json.server.ts';
import { repositoryOf } from './releases.ts';

/**
 * Files published with a release on GitHub, read while the site is built.
 *
 * A release lists the SHA-256 of each of its files in its `SHA256SUMS`.
 * A file is taken only when its bytes are the ones listed there, so a
 * file cut short or changed on the way is refused.
 *
 * Building without the network, they are read from
 * `<BUILD_DATA_DIR>/release/<owner>/<repository>/`, the file and the
 * release's `SHA256SUMS` beside it, and checked the same way.
 */

const TIMEOUT_MS = 30_000;
const CHECKSUMS = 'SHA256SUMS';
const CHECKSUMS_MAX_BYTES = 64 * 1024;

/** Where GitHub sends a download of a release's file on to: its hosts
 *  for release files, the newer and the older. */
export const RELEASE_ASSET_HOSTS = ['release-assets.githubusercontent.com', 'objects.githubusercontent.com'] as const;

/** A project and the version of it the site describes. */
export interface ReleasedProject {
  readonly githubUrl: string;
  readonly version: string;
}

/** The address of `name`, published with version `version` of `repository`. */
export function releaseFileUrl(repository: string, version: string, name: string): string {
  return `https://github.com/${repository}/releases/download/v${version}/${name}`;
}

/** The bytes of `name` from the release, or null when it holds no such file. */
async function releaseBytes(project: ReleasedProject, name: string, maxBytes: number): Promise<Uint8Array | null> {
  const repository = repositoryOf(project.githubUrl);
  const folder = localFolder();
  if (folder) {
    const path = join(folder, 'release', repository, name);
    try {
      return new Uint8Array(await readFile(path));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw new BuildDataError(`${join('release', repository, name)} could not be read from BUILD_DATA_DIR`);
    }
  }
  return fetchBytes(releaseFileUrl(repository, project.version, name), {
    maxBytes,
    timeoutMs: TIMEOUT_MS,
    missingIsNull: true,
    redirectHosts: RELEASE_ASSET_HOSTS,
  });
}

const checksums = new Map<string, Promise<Map<string, string>>>();

/** The release's `SHA256SUMS`, read once per build. */
function releaseChecksums(project: ReleasedProject): Promise<Map<string, string>> {
  const key = `${project.githubUrl}@${project.version}`;
  let pending = checksums.get(key);
  if (!pending) {
    pending = releaseBytes(project, CHECKSUMS, CHECKSUMS_MAX_BYTES).then((bytes) => {
      if (bytes === null) {
        throw new BuildDataError(`version ${project.version} of ${project.githubUrl} was published without ${CHECKSUMS}`);
      }
      try {
        return readChecksums(utf8Text(bytes, CHECKSUMS));
      } catch (error) {
        if (error instanceof DocumentError) {
          throw new BuildDataError(`the ${CHECKSUMS} of version ${project.version}: ${error.message}`);
        }
        throw error;
      }
    });
    checksums.set(key, pending);
  }
  return pending;
}

/**
 * The text of the file `name` published with the release of `project`
 * the site describes, read up to `maxBytes`.
 *
 * @throws BuildDataError when the release holds no such file, or its
 * bytes are not the ones its `SHA256SUMS` lists.
 */
export async function releaseText(project: ReleasedProject, name: string, maxBytes: number): Promise<string> {
  const [sums, bytes] = await Promise.all([
    releaseChecksums(project),
    releaseBytes(project, name, maxBytes),
  ]);
  const label = `the ${name} of version ${project.version}`;
  if (bytes === null) {
    throw new BuildDataError(`version ${project.version} of ${project.githubUrl} was published without ${name}`);
  }
  const listed = sums.get(name);
  if (listed === undefined) {
    throw new BuildDataError(`${label} is not listed in the release's ${CHECKSUMS}`);
  }
  if (createHash('sha256').update(bytes).digest('hex') !== listed) {
    throw new BuildDataError(`${label} differs from its line in the release's ${CHECKSUMS}`);
  }
  return utf8Text(bytes, label);
}
