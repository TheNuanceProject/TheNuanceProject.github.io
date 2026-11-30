// SPDX-License-Identifier: MIT
import { BuildDataError } from './fetch-json.server.ts';

/**
 * The folder the build reads its data from instead of the network, if
 * `BUILD_DATA_DIR` names one (see `data.server.ts` for what it holds).
 *
 * @throws BuildDataError in CI, where the data is always fetched.
 */
export function localFolder(): string | null {
  const folder = process.env.BUILD_DATA_DIR;
  if (!folder) return null;
  if (process.env.CI === 'true') {
    throw new BuildDataError('BUILD_DATA_DIR is for building without the network, never for a build in CI');
  }
  return folder;
}
