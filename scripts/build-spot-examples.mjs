// Pre-computes the results shown on stately.ai/spot-the-change.
//
// The page never compares code live. Each example in
// app/(home)/spot-the-change/_examples has three revisions of one machine:
// before, requested (the change that was asked for) and after (the change
// that was made). This script runs statelyai/viz's converter and behavior
// search on them and commits the results as
// app/(home)/spot-the-change/_spot/examples.generated.json.
//
// Usage: VIZ_DIR=../viz node scripts/build-spot-examples.mjs
// VIZ_DIR is a statelyai/viz checkout with dependencies installed that has
// packages/editor/src/behaviorSearch.ts.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, rmSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildExample } from './spot-examples.lib.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const examplesDir = path.join(root, 'app/(home)/spot-the-change/_examples');
const outFile = path.join(
  root,
  'app/(home)/spot-the-change/_spot/examples.generated.json',
);
const vizDir = path.resolve(process.env.VIZ_DIR ?? path.join(root, '../viz'));
const editorDir = path.join(vizDir, 'packages/editor');
if (!existsSync(path.join(editorDir, 'src/behaviorSearch.ts'))) {
  throw new Error(`${editorDir}/src/behaviorSearch.ts not found. Set VIZ_DIR.`);
}

const testFile = path.join(editorDir, 'src/spot-examples.generated.test.ts');
const rawFile = path.join(os.tmpdir(), `spot-examples-${process.pid}.json`);
copyFileSync(path.join(root, 'scripts/spot-examples.viz.ts'), testFile);
try {
  execFileSync(
    'pnpm',
    ['exec', 'vitest', 'run', '--project', 'unit', testFile],
    {
      cwd: editorDir,
      stdio: 'inherit',
      env: {
        ...process.env,
        SPOT_EXAMPLES_DIR: examplesDir,
        SPOT_RAW_OUT: rawFile,
      },
    },
  );
} finally {
  rmSync(testFile, { force: true });
}

const raw = JSON.parse(await readFile(rawFile, 'utf8'));
rmSync(rawFile, { force: true });
const examples = raw.examples.map((entry) => buildExample(entry, raw.limits));
for (const example of examples) {
  if (example.verdict !== example.expected) {
    throw new Error(
      `${example.slug}: expected "${example.expected}" but the comparison says "${example.verdict}".`,
    );
  }
  console.log(`${example.slug}: ${example.verdict}`);
}
await writeFile(
  outFile,
  `${JSON.stringify({ limits: raw.limits, examples }, null, 2)}\n`,
);
console.log(`Wrote ${path.relative(root, outFile)}`);
