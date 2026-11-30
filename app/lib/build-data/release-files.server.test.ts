// SPDX-License-Identifier: MIT
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const REPO = 'https://github.com/TheNuanceProject/WireTrace';
const PROJECT = { githubUrl: REPO, version: '2.3.0' };
const DOWNLOAD = `${REPO}/releases/download/v2.3.0`;
const TEXT = '<article data-document="user-guide" data-version="2.3.0"></article>\n';

function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

/** The module afresh, so no test reads a release another test cached. */
async function reader() {
  vi.resetModules();
  return import('./release-files.server');
}

function serve(files: Record<string, string>): string[] {
  const asked: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    asked.push(input);
    const name = input.startsWith(`${DOWNLOAD}/`) ? input.slice(DOWNLOAD.length + 1) : null;
    if (name !== null && name in files) return new Response(files[name]);
    return new Response('Not Found', { status: 404 });
  }));
  return asked;
}

beforeEach(() => {
  vi.stubEnv('BUILD_DATA_DIR', '');
  vi.stubEnv('CI', '');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('releaseText', () => {
  it("gives a file of the release when its bytes are the ones the release's SHA256SUMS lists", async () => {
    const asked = serve({ 'user-guide.html': TEXT, SHA256SUMS: `${sha256(TEXT)}  user-guide.html\n` });
    const { releaseText } = await reader();

    await expect(releaseText(PROJECT, 'user-guide.html', 1024)).resolves.toBe(TEXT);
    expect(asked.sort()).toEqual([`${DOWNLOAD}/SHA256SUMS`, `${DOWNLOAD}/user-guide.html`]);
  });

  it('reads the release\'s SHA256SUMS once, however many of its files are read', async () => {
    const other = 'other\n';
    const asked = serve({
      'user-guide.html': TEXT,
      'line-formats.html': other,
      SHA256SUMS: `${sha256(other)}  line-formats.html\n${sha256(TEXT)}  user-guide.html\n`,
    });
    const { releaseText } = await reader();

    await releaseText(PROJECT, 'user-guide.html', 1024);
    await releaseText(PROJECT, 'line-formats.html', 1024);
    expect(asked.filter((url) => url.endsWith('/SHA256SUMS'))).toHaveLength(1);
  });

  it.each([
    ['differs from its line', { 'user-guide.html': TEXT, SHA256SUMS: `${sha256('changed')}  user-guide.html\n` }, /differs from its line/],
    ['is not listed', { 'user-guide.html': TEXT, SHA256SUMS: `${sha256(TEXT)}  other.html\n` }, /not listed/],
    ['is not published', { SHA256SUMS: `${sha256(TEXT)}  user-guide.html\n` }, /published without user-guide\.html/],
    ['comes with no SHA256SUMS', { 'user-guide.html': TEXT }, /published without SHA256SUMS/],
  ])('refuses a file that %s', async (_, files, message) => {
    serve(files);
    const { releaseText } = await reader();

    await expect(releaseText(PROJECT, 'user-guide.html', 1024)).rejects.toThrow(message);
  });

  it('refuses a file larger than the size given', async () => {
    serve({ 'user-guide.html': TEXT, SHA256SUMS: `${sha256(TEXT)}  user-guide.html\n` });
    const { releaseText } = await reader();

    await expect(releaseText(PROJECT, 'user-guide.html', 8)).rejects.toThrow(/larger than 8 bytes/);
  });

  describe('building without the network', () => {
    let folder = '';
    afterEach(() => {
      if (folder) rmSync(folder, { recursive: true, force: true });
      folder = '';
    });

    function keep(files: Record<string, string>): void {
      folder = mkdtempSync(join(tmpdir(), 'build-data-'));
      const release = join(folder, 'release', 'TheNuanceProject', 'WireTrace');
      mkdirSync(release, { recursive: true });
      for (const [name, text] of Object.entries(files)) writeFileSync(join(release, name), text);
      vi.stubEnv('BUILD_DATA_DIR', folder);
    }

    it('reads the file and the SHA256SUMS beside it, checked the same way', async () => {
      keep({ 'user-guide.html': TEXT, SHA256SUMS: `${sha256(TEXT)}  user-guide.html\n` });
      const asked = serve({});
      const { releaseText } = await reader();

      await expect(releaseText(PROJECT, 'user-guide.html', 1024)).resolves.toBe(TEXT);
      expect(asked).toEqual([]);
    });

    it('refuses a kept file that differs from its line', async () => {
      keep({ 'user-guide.html': `${TEXT}edited`, SHA256SUMS: `${sha256(TEXT)}  user-guide.html\n` });
      const { releaseText } = await reader();

      await expect(releaseText(PROJECT, 'user-guide.html', 1024)).rejects.toThrow(/differs from its line/);
    });

    it('is refused in CI', async () => {
      keep({});
      vi.stubEnv('CI', 'true');
      const { releaseText } = await reader();

      await expect(releaseText(PROJECT, 'user-guide.html', 1024)).rejects.toThrow(/never for a build in CI/);
    });
  });
});
