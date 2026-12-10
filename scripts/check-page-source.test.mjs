import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  deflate,
  editorImportURL,
  githubRawURL,
  inflate,
  readShareHash,
  shareHash,
} from '../app/(home)/check/_checker/source.ts';

test('GitHub file links become raw URLs', () => {
  assert.equal(
    githubRawURL(
      'https://github.com/statelyai/xstate/blob/main/examples/toggle/src/toggleMachine.ts',
    ),
    'https://raw.githubusercontent.com/statelyai/xstate/main/examples/toggle/src/toggleMachine.ts',
  );
  assert.equal(
    githubRawURL(' https://raw.githubusercontent.com/o/r/main/a.ts '),
    'https://raw.githubusercontent.com/o/r/main/a.ts',
  );
  assert.equal(githubRawURL('https://github.com/o/r'), null);
  assert.equal(githubRawURL('https://github.com/o/r/tree/main/src'), null);
  assert.equal(githubRawURL('http://github.com/o/r/blob/main/a.ts'), null);
  assert.equal(githubRawURL('https://example.com/o/r/blob/main/a.ts'), null);
  assert.equal(githubRawURL('not a url'), null);
});

test('share links round-trip code and GitHub links', async () => {
  const code = "import { createMachine } from 'xstate';\n// ünïcode ✓\n";
  assert.deepEqual(
    await readShareHash(await shareHash({ kind: 'code', code })),
    {
      kind: 'code',
      code,
    },
  );
  const url = 'https://github.com/o/r/blob/main/machine.ts';
  const hash = await shareHash({ kind: 'url', url });
  assert.ok(hash.startsWith('#url='));
  assert.deepEqual(await readShareHash(hash), { kind: 'url', url });
  assert.equal(await readShareHash('#url=https://example.com/x.ts'), null);
  assert.equal(await readShareHash('#code=!!!'), null);
  assert.equal(await readShareHash(''), null);
});

test('shared code is inflated up to the size limit only', async () => {
  const big = 'a'.repeat(200_000);
  assert.equal(
    await readShareHash(await shareHash({ kind: 'code', code: big })),
    null,
  );
  await assert.rejects(inflate(await deflate(big), 64_000), /too large/);
  assert.equal(await inflate(await deflate('ok'), 64_000), 'ok');
});

test('editor handoff carries the graph in a deflated fragment', async () => {
  const graph = { nodes: [{ id: 'm' }], edges: [] };
  const href = await editorImportURL(graph);
  const url = new URL(href);
  assert.equal(
    url.origin + url.pathname,
    'https://editor.stately.ai/local/import',
  );
  const params = new URLSearchParams(url.hash.slice(1));
  assert.equal(params.get('format'), 'xgraph');
  assert.equal(params.get('encoding'), 'deflate');
  assert.deepEqual(JSON.parse(await inflate(params.get('machine'))), graph);
});
