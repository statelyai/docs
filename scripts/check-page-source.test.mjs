import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import {
  editorImportURL,
  exampleSlugInHash,
} from '../content/components/check/source.ts';

const examplesDir = new URL(
  '../content/components/check/examples/',
  import.meta.url,
);
const generated = new URL(
  '../content/components/check/examples.generated.json',
  import.meta.url,
);

async function inflate(encoded) {
  const binary = atob(encoded.replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const output = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(output).text();
}

test('the hash picks an example only when it names one', () => {
  const slugs = ['checkout', 'login'];
  assert.equal(exampleSlugInHash('#login', slugs), 'login');
  assert.equal(exampleSlugInHash('#log%69n', slugs), 'login');
  assert.equal(exampleSlugInHash('', slugs), null);
  assert.equal(exampleSlugInHash('#nope', slugs), null);
  assert.equal(exampleSlugInHash('#code=abc', slugs), null);
  assert.equal(exampleSlugInHash('#100%', slugs), null);
});

test('editor handoff carries the graph in a deflated fragment', async () => {
  const graph = { nodes: [{ id: 'm' }], edges: [] };
  const url = new URL(await editorImportURL(graph));
  assert.equal(
    url.origin + url.pathname,
    'https://editor.stately.ai/local/import',
  );
  const params = new URLSearchParams(url.hash.slice(1));
  assert.equal(params.get('format'), 'xgraph');
  assert.equal(params.get('encoding'), 'deflate');
  assert.deepEqual(JSON.parse(await inflate(params.get('machine'))), graph);
});

test('pre-computed results match the example sources', async () => {
  const index = JSON.parse(
    await readFile(new URL('index.json', examplesDir), 'utf8'),
  );
  const examples = JSON.parse(await readFile(generated, 'utf8'));
  assert.deepEqual(
    examples.map((example) => example.slug),
    index.map((entry) => entry.slug),
    'Run scripts/build-check-examples.mjs after changing the examples.',
  );
  for (const [i, entry] of index.entries()) {
    const source = await readFile(new URL(entry.file, examplesDir), 'utf8');
    assert.equal(
      examples[i].source,
      source,
      `${entry.slug} changed since its results were generated. Run scripts/build-check-examples.mjs.`,
    );
    assert.ok(examples[i].result.checks.length > 0);
  }
});
