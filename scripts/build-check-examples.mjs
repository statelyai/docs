// Pre-computes the results shown on stately.ai/check.
//
// The page never checks code live: each example in app/(home)/check/_examples
// is checked once here, and the results are committed as
// app/(home)/check/_checker/examples.generated.json.
//
// Usage: PROOF_ENDPOINT=http://localhost:3100/api/proof node scripts/build-check-examples.mjs
// The endpoint is statelyai/viz `POST /api/proof` (packages/editor) run locally
// with PROOF_ALLOWED_ORIGINS set to this script's Origin header.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const examplesDir = path.join(root, 'app/(home)/check/_examples');
const outFile = path.join(
  root,
  'app/(home)/check/_checker/examples.generated.json',
);
const endpoint =
  process.env.PROOF_ENDPOINT ?? 'http://localhost:3100/api/proof';
const origin = process.env.PROOF_ORIGIN ?? 'http://localhost:3000';

const index = JSON.parse(
  await readFile(path.join(examplesDir, 'index.json'), 'utf8'),
);
const examples = [];
for (const entry of index) {
  const source = await readFile(path.join(examplesDir, entry.file), 'utf8');
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ source }),
  });
  if (!response.ok) {
    throw new Error(
      `${entry.slug}: ${response.status} ${await response.text()}`,
    );
  }
  const { elapsedMs: _elapsed, ...result } = await response.json();
  examples.push({ ...entry, source, result });
  const broken = result.checks.filter((check) => check.outcome === 'broken');
  console.log(`${entry.slug}: ${broken.length} problem(s)`);
}
await writeFile(outFile, `${JSON.stringify(examples, null, 2)}\n`);
console.log(`Wrote ${path.relative(root, outFile)}`);
