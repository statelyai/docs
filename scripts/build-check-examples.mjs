// Pre-computes the results shown on stately.ai/docs/check-machines.
//
// The page never checks code live (there is no account-free checking): each
// example in content/components/check/examples is checked once here, and the
// results are committed as content/components/check/examples.generated.json.
//
// Usage: VIZ_DIR=../viz node scripts/build-check-examples.mjs
// VIZ_DIR is a statelyai/viz checkout with dependencies installed. The proofs
// run offline there through `pnpm --filter @statelyai/editor prove-examples`
// (packages/editor/scripts/prove-examples.ts); no server is needed.
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const examplesDir = path.join(root, 'content/components/check/examples');
const outFile = path.join(
  root,
  'content/components/check/examples.generated.json',
);
const vizDir = path.resolve(root, process.env.VIZ_DIR ?? '../viz');

const index = JSON.parse(
  await readFile(path.join(examplesDir, 'index.json'), 'utf8'),
);
const examples = [];
for (const entry of index) {
  const source = await readFile(path.join(examplesDir, entry.file), 'utf8');
  examples.push({ ...entry, source });
}

const work = await mkdtemp(path.join(tmpdir(), 'check-examples-'));
try {
  const input = path.join(work, 'input.json');
  await writeFile(input, JSON.stringify(examples));
  execFileSync(
    'pnpm',
    [
      '--filter',
      '@statelyai/editor',
      '--fail-if-no-match',
      '--silent',
      'prove-examples',
      input,
      outFile,
    ],
    { cwd: vizDir, stdio: 'inherit' },
  );
} finally {
  await rm(work, { recursive: true, force: true });
}
console.log(`Wrote ${path.relative(root, outFile)}`);
