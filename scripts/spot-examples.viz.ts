// Runs inside a statelyai/viz checkout (packages/editor/src) under Vitest.
// scripts/build-spot-examples.mjs copies it there, runs it and deletes it.
//
// For each example it converts the before, requested and after sources with
// the editor's XState converter, then runs the editor's behavior search
// (packages/editor/src/behaviorSearch.ts) between revisions:
// - changed: before → after (what a plain behavior diff shows)
// - requested: before → requested (what the request was meant to change)
// - unexpected: requested → after (what changed that nobody asked for)
import { it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { sourceToXGraph } from './app/api/v1/convert/conversion';
import { searchBehavior, searchLimits } from './behaviorSearch';

const dir = process.env.SPOT_EXAMPLES_DIR!;
const out = process.env.SPOT_RAW_OUT!;
const revisions = ['before', 'requested', 'after'] as const;

function compare(before: any, after: any) {
  const paths: unknown[] = [];
  let status = 'finished';
  let checked = 0;
  for (const update of searchBehavior({ before, after })) {
    checked = update.checked;
    status = update.status;
    if (update.path) paths.push(update.path);
  }
  return { status, checked, paths };
}

it('builds spot-the-change results', async () => {
  const index = JSON.parse(readFileSync(path.join(dir, 'index.json'), 'utf8'));
  const examples = [];
  for (const entry of index) {
    const sources: Record<string, string> = {};
    const graphs: Record<string, any> = {};
    for (const revision of revisions) {
      sources[revision] = readFileSync(
        path.join(dir, entry.dir, `${revision}.ts`),
        'utf8',
      );
      graphs[revision] = await sourceToXGraph({
        format: 'xstate',
        content: sources[revision],
      } as never);
    }
    // All revisions import the same `xstate` package. The converter can infer
    // a different XState version from a helper's shape, which would make
    // final states differ in runtime actions only, so compare under one.
    const profiles = revisions.map((r) => graphs[r].data.profile);
    for (const revision of revisions) {
      graphs[revision].data.profile = graphs.before.data.profile;
    }
    examples.push({
      ...entry,
      sources,
      graphs,
      inferredProfiles: profiles,
      changed: compare(graphs.before, graphs.after),
      requested: compare(graphs.before, graphs.requested),
      unexpected: compare(graphs.requested, graphs.after),
    });
  }
  writeFileSync(out, JSON.stringify({ limits: searchLimits, examples }));
}, 120_000);
