import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmod, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const workflow = await readFile('.github/workflows/sync-xstate-docs.yml', 'utf8');

/** The shell script of the "Find the commit to pin" step. */
const findCommit = workflow
  .match(/id: target\n[\s\S]*?run: \|\n([\s\S]*?)\n\n {6}#/u)[1]
  .replace(/^ {10}/gmu, '');

const release = 'a'.repeat(40);

/** Runs the step with a stubbed `gh`; statuses follow GitHub's compare API. */
async function target({ releaseToRef, pinnedToRelease }) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'sync-xstate-'));
  try {
    const gh = path.join(dir, 'gh');
    const output = path.join(dir, 'output');
    await writeFile(output, '');
    await writeFile(
      gh,
      `#!/bin/sh
case "$2" in
  *releases*) echo xstate@6.0.0-beta.99 ;;
  */commits/*) echo ${release} ;;
  *"compare/${release}..."*) echo ${releaseToRef} ;;
  *"...${release}") echo ${pinnedToRelease} ;;
  *) exit 1 ;;
esac
`,
    );
    await chmod(gh, 0o755);
    execFileSync('bash', ['-e', '-c', findCommit], {
      stdio: 'pipe',
      env: {
        ...process.env,
        PATH: `${dir}:${process.env.PATH}`,
        COMMIT: '',
        GITHUB_OUTPUT: output,
        RELEASE_TAG_PREFIX: 'xstate@6.',
        SOURCE: 'xstate-v6',
      },
    });
    return (await readFile(output, 'utf8')).trim();
  } finally {
    await rm(dir, { recursive: true });
  }
}

test('a new release is synced at or behind the tip of the tracked branch', async () => {
  for (const releaseToRef of ['identical', 'ahead']) {
    assert.equal(
      await target({ releaseToRef, pinnedToRelease: 'ahead' }),
      `commit=${release}`,
      releaseToRef,
    );
  }
});

test('releases off the tracked branch or already pinned are skipped', async () => {
  for (const releaseToRef of ['behind', 'diverged']) {
    assert.equal(
      await target({ releaseToRef, pinnedToRelease: 'ahead' }),
      'skip=true',
      releaseToRef,
    );
  }
  for (const pinnedToRelease of ['identical', 'behind', 'diverged']) {
    assert.equal(
      await target({ releaseToRef: 'ahead', pinnedToRelease }),
      'skip=true',
      pinnedToRelease,
    );
  }
});
